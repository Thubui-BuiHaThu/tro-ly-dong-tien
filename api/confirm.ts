// POST /api/confirm
//   Header: Authorization: Bearer <token phiên Supabase ẩn danh>
//   Body:   { items: KhoanCho[] }   (các khoản người dùng đã kiểm tra trên thẻ và bấm Xác nhận)
// Ghi bằng token của người dùng nên Row Level Security đảm bảo mỗi người chỉ ghi vào dữ liệu của mình.
import { COT_SO_SANH, dong_trung, loc_khoan_moi } from '../src/kiem_chat';
import { type KhoanCho, LoiCongCu, dong_db, kiem_tra_khoan } from '../src/tro_ly';

export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: 'Chưa có phiên dùng thử. Bạn tải lại trang nhé.' }, { status: 401 });

  let items: KhoanCho[];
  try {
    const body = (await request.json()) as { items?: unknown };
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 10) {
      return Response.json({ error: 'Không có khoản nào để lưu.' }, { status: 400 });
    }
    // Bỏ khoản trùng nhau trong cùng một lần gửi.
    items = loc_khoan_moi([], body.items.map(kiem_tra_khoan)).them;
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

  // Chặn lưu trùng: bỏ dòng giống hệt dòng người dùng đã có (bấm Xác nhận hai lần, hoặc cùng khoản được đề xuất lại).
  let boQua = 0;
  for (const bang of ['cashflows', 'debts'] as const) {
    if (theoBang[bang].length === 0) continue;
    const cot = COT_SO_SANH[bang];
    const res = await fetch(`${url}/rest/v1/${bang}?select=${cot.join(',')}`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const hetPhien = res.status === 401 || res.status === 403;
      return Response.json(
        { error: hetPhien ? 'Phiên dùng thử đã hết hạn. Bạn tải lại trang nhé.' : 'Không đọc được dữ liệu để kiểm tra trùng. Bạn thử lại nhé.' },
        { status: hetPhien ? 401 : 502 },
      );
    }
    const daCo = ((await res.json().catch(() => [])) ?? []) as Record<string, unknown>[];
    const truoc = theoBang[bang].length;
    theoBang[bang] = theoBang[bang].filter((r) => !daCo.some((d) => dong_trung(r, d, [...cot])));
    boQua += truoc - theoBang[bang].length;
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
  return Response.json({ ok: true, saved: daLuu, skippedDuplicates: boQua });
}
