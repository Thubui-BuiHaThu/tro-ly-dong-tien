// POST /api/actions-approve
//   Header: Authorization: Bearer <access token của phiên Supabase (ẩn danh)>
//   Body:   { plan: { goal, target_amount, monthly_saving[], buy_month, start_date } | null,
//             reminders: [{ title, due_date }] }
// Chỉ chạy khi người dùng đã bấm Đồng ý. Ghi bằng chính token của người dùng, nên Row Level Security
// của Supabase đảm bảo mỗi người chỉ ghi vào dữ liệu của mình (không dùng secret key ở đây).

const MAX_REMINDERS = 60;
const NGAY = /^\d{4}-\d{2}-\d{2}$/;

type KeHoach = {
  goal: string;
  target_amount: number;
  monthly_saving: number[];
  buy_month: number;
  start_date: string;
};
type Nhac = { title: string; due_date: string };

class LoiDuLieu extends Error {}

const ngayHopLe = (s: unknown): s is string =>
  typeof s === 'string' && NGAY.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));

export function kiem_tra(body: unknown): { plan: KeHoach | null; reminders: Nhac[] } {
  const b = (body ?? {}) as Record<string, unknown>;
  let plan: KeHoach | null = null;

  if (b.plan != null) {
    const p = b.plan as Record<string, unknown>;
    const saving = p.monthly_saving;
    if (
      typeof p.goal !== 'string' || !p.goal.trim() || p.goal.length > 200 ||
      typeof p.target_amount !== 'number' || !(p.target_amount > 0) || p.target_amount > 1e12 ||
      !Array.isArray(saving) || saving.length > 60 ||
      !saving.every((x) => typeof x === 'number' && x >= 0 && x <= 1e12) ||
      !Number.isInteger(p.buy_month) || (p.buy_month as number) < 1 || (p.buy_month as number) > 60 ||
      !ngayHopLe(p.start_date)
    ) {
      throw new LoiDuLieu('Kế hoạch để dành không hợp lệ.');
    }
    plan = {
      goal: p.goal.trim(),
      target_amount: Math.round(p.target_amount),
      monthly_saving: saving.map((x: number) => Math.round(x)),
      buy_month: p.buy_month as number,
      start_date: p.start_date,
    };
  }

  const r = b.reminders;
  if (!Array.isArray(r) || r.length > MAX_REMINDERS) throw new LoiDuLieu('Danh sách nhắc không hợp lệ.');
  const reminders = r.map((x) => {
    const n = (x ?? {}) as Record<string, unknown>;
    if (typeof n.title !== 'string' || !n.title.trim() || n.title.length > 200 || !ngayHopLe(n.due_date)) {
      throw new LoiDuLieu('Có lịch nhắc không hợp lệ.');
    }
    return { title: n.title.trim(), due_date: n.due_date };
  });

  if (!plan && reminders.length === 0) throw new LoiDuLieu('Không có gì để tạo.');
  return { plan, reminders };
}

async function ghi(bang: string, token: string, rows: object[]) {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Thiếu cấu hình Supabase');
  const res = await fetch(`${url}/rest/v1/${bang}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify(rows),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: 'Bạn cần bấm "Dùng thử ngay" để có phiên trước.' }, { status: 401 });

  let input: ReturnType<typeof kiem_tra>;
  try {
    input = kiem_tra(await request.json());
  } catch (e) {
    const msg = e instanceof LoiDuLieu ? e.message : 'Dữ liệu gửi lên không đúng định dạng.';
    return Response.json({ error: msg }, { status: 400 });
  }

  try {
    let plan: Record<string, unknown> | null = null;
    if (input.plan) {
      const r = await ghi('plans', token, [input.plan]);
      if (!r.ok) return loiGhi(r.status, r.data);
      plan = (r.data as Record<string, unknown>[])[0];
    }

    let reminders: unknown[] = [];
    if (input.reminders.length) {
      const rows = input.reminders.map((n) => ({ ...n, plan_id: plan?.id ?? null }));
      const r = await ghi('reminders', token, rows);
      if (!r.ok) {
        // Không để lại kế hoạch mồ côi khi lưu lịch nhắc hỏng.
        if (plan?.id != null) await xoa_ke_hoach(token, plan.id).catch(() => {});
        return loiGhi(r.status, r.data);
      }
      reminders = r.data as unknown[];
    }
    return Response.json({ plan, reminders });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Không lưu được. Bạn thử lại nhé.' }, { status: 500 });
  }
}

async function xoa_ke_hoach(token: string, id: unknown) {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  await fetch(`${url}/rest/v1/plans?id=eq.${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
    headers: { apikey: key ?? '', Authorization: `Bearer ${token}` },
  });
}

function loiGhi(status: number, data: unknown): Response {
  console.error('Supabase write failed', status, JSON.stringify(data)?.slice(0, 300));
  if (status === 401 || status === 403) {
    return Response.json({ error: 'Phiên dùng thử đã hết hạn. Bạn tải lại trang rồi thử lại nhé.' }, { status: 401 });
  }
  return Response.json({ error: 'Không lưu được vào database. Bạn thử lại nhé.' }, { status: 502 });
}
