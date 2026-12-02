// POST /api/confirm
//   Header: Authorization: Bearer <token phiên Supabase ẩn danh>
//   Body:   { items: KhoanCho[] }   (các khoản người dùng đã kiểm tra trên thẻ và bấm Xác nhận)
// Ghi bằng token của người dùng nên Row Level Security đảm bảo mỗi người chỉ ghi vào dữ liệu của mình.
import { type KhoanCho, LoiCongCu, dong_db, kiem_tra_khoan } from '../src/tro_ly.ts';

export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: 'Chưa có phiên dùng thử. Bạn tải lại trang nhé.' }, { status: 401 });

  let items: KhoanCho[];
  try {
    const body = (await request.json()) as { items?: unknown };
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 10) {
      return Response.json({ error: 'Không có khoản nào để lưu.' }, { status: 400 });
    }
    items = body.items.map(kiem_tra_khoan);
  } catch (e) {
    const msg = e instanceof LoiCongCu ? e.message.replace(/: hãy hỏi.*$/, '.') : 'Dữ liệu gửi lên không đúng định dạng.';
    return Response.json({ error: msg }, { status: 400 });
  }

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return Response.json({ error: 'Server thiếu cấu hình Supabase.' }, { status: 500 });

  const theoBang: Record<'cashflows' | 'debts', Record<string, unknown>[]> = { cashflows: [], debts: [] };
  for (const k of items) {
    const { bang, row } = dong_db(k);
    theoBang[bang].push(row);
  }

  const daLuu: Record<string, unknown[]> = { cashflows: [], debts: [] };
  for (const bang of ['cashflows', 'debts'] as const) {
    if (theoBang[bang].length === 0) continue;
    const res = await fetch(`${url}/rest/v1/${bang}`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify(theoBang[bang]),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      console.error('Supabase write failed', bang, res.status, JSON.stringify(data)?.slice(0, 300));
      // Lưu cashflows xong mà debts hỏng thì xóa phần vừa lưu để không lưu nửa vời.
      for (const r of daLuu.cashflows as { id: number }[]) {
        await fetch(`${url}/rest/v1/cashflows?id=eq.${r.id}`, { method: 'DELETE', headers: { apikey: key, Authorization: `Bearer ${token}` } }).catch(() => {});
      }
      const hetPhien = res.status === 401 || res.status === 403;
      return Response.json(
        { error: hetPhien ? 'Phiên dùng thử đã hết hạn. Bạn tải lại trang nhé.' : 'Không lưu được vào database. Bạn thử lại nhé.' },
        { status: hetPhien ? 401 : 502 },
      );
    }
    daLuu[bang] = data as unknown[];
  }
  return Response.json({ ok: true, saved: daLuu });
}
