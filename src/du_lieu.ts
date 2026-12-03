// Dữ liệu của người dùng trên Supabase: vào dùng thử (bắt đầu trống), luồng khởi đầu, reset, xóa.
// Mọi lệnh đọc/ghi dùng phiên ẩn danh của trình duyệt; Row Level Security (user_id = auth.uid()) chặn dữ liệu người khác.
import { HO_SO_LINH } from './linh';
import { supabase } from './supabase';
import type { HoSo } from './tinh_toan';
import { HO_SO_TRONG, dong_tu_ho_so, ho_so_tu_db } from './tro_ly';

const API = process.env.EXPO_PUBLIC_API_URL ?? '';

export async function co_phien(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return !!data.session;
}

/** Màn đầu: tạo phiên ẩn danh, bắt đầu trống (không nạp dữ liệu mẫu nào). */
export async function dung_thu_ngay(): Promise<void> {
  if (await co_phien()) return;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    throw new Error(
      error.status === 429
        ? 'Có quá nhiều lượt dùng thử từ mạng này. Bạn chờ một lúc rồi thử lại nhé.'
        : 'Không tạo được phiên dùng thử. Bạn kiểm tra mạng rồi thử lại nhé.',
    );
  }
}

export type KhoiDau = {
  /** Thu nhập mỗi tháng (đồng); null = bỏ qua. */
  thuNhap: number | null;
  /** Chi sinh hoạt mỗi tháng (đồng); null = bỏ qua. */
  sinhHoat: number | null;
  no: { ten: string; moiThang: number; soKy: number }[];
};

/** Lưu các câu trả lời của luồng khởi đầu 3 bước (người dùng đã bấm chọn, tức là đã xác nhận). */
export async function luu_khoi_dau(k: KhoiDau): Promise<void> {
  const cashflows = [
    ...(k.thuNhap ? [{ type: 'income', name: 'Thu nhập', amount: k.thuNhap, start_month: 1, end_month: null }] : []),
    ...(k.sinhHoat ? [{ type: 'living', name: 'Chi sinh hoạt', amount: -k.sinhHoat, start_month: 1, end_month: null }] : []),
  ];
  if (cashflows.length) {
    const { error } = await supabase.from('cashflows').insert(cashflows);
    if (error) throw new Error('Chưa lưu được. Bạn thử lại nhé.');
  }
  if (k.no.length) {
    const { error } = await supabase
      .from('debts')
      .insert(k.no.map((n) => ({ name: n.ten, monthly_payment: n.moiThang, months_left: n.soKy, due_day: null })));
    if (error) throw new Error('Chưa lưu được khoản nợ. Bạn thử lại nhé.');
  }
}

export async function doc_ho_so(): Promise<{ hoSo: HoSo; soKhoan: number }> {
  const [cf, db] = await Promise.all([
    supabase.from('cashflows').select('type,name,amount,start_month,end_month').order('id'),
    supabase.from('debts').select('name,monthly_payment,months_left,due_day').order('id'),
  ]);
  if (cf.error || db.error) throw new Error('Không đọc được dữ liệu. Bạn tải lại trang nhé.');
  return {
    hoSo: ho_so_tu_db(HO_SO_TRONG, cf.data ?? [], db.data ?? []),
    soKhoan: (cf.data?.length ?? 0) + (db.data?.length ?? 0),
  };
}

async function xoa_het(): Promise<void> {
  // reminders trước plans. Lọc theo id chỉ vì supabase-js bắt buộc có điều kiện; RLS vẫn giới hạn đúng người dùng.
  for (const bang of ['reminders', 'plans', 'cashflows', 'debts']) {
    const { error } = await supabase.from(bang).delete().gte('id', 0);
    if (error) throw new Error('Chưa xóa được. Bạn thử lại nhé.');
  }
}

/** Nút "Reset": chỉ xóa dữ liệu của người dùng (khoản, kế hoạch, lời nhắc); không nạp dữ liệu mẫu nào. */
export async function reset_du_lieu(): Promise<void> {
  await xoa_het();
}

/**
 * Nút "Xóa dữ liệu mẫu cũ (Linh)" cho phiên tạo trước khi bỏ dữ liệu mẫu: chỉ xóa các dòng giống hệt dữ liệu mẫu (cùng loại, tên, số tiền / số kỳ),
 * giữ nguyên khoản người dùng tự thêm. Trả về số dòng đã xóa.
 */
export async function xoa_du_lieu_mau(): Promise<number> {
  const { cashflows, debts } = dong_tu_ho_so(HO_SO_LINH);
  let daXoa = 0;
  for (const c of cashflows) {
    const { data, error } = await supabase.from('cashflows').delete().match({ type: c.type, name: c.name, amount: c.amount }).select('id');
    if (error) throw new Error('Chưa xóa được dữ liệu mẫu. Bạn thử lại nhé.');
    daXoa += data?.length ?? 0;
  }
  for (const d of debts) {
    const { data, error } = await supabase.from('debts').delete().match({ name: d.name, monthly_payment: d.monthly_payment }).select('id');
    if (error) throw new Error('Chưa xóa được dữ liệu mẫu. Bạn thử lại nhé.');
    daXoa += data?.length ?? 0;
  }
  return daXoa;
}

/** Nút "Xóa dữ liệu của tôi": xóa tài khoản ẩn danh (dữ liệu xóa theo) rồi đăng xuất. */
export async function xoa_du_lieu_cua_toi(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (data.session) {
    let res: Response;
    try {
      res = await fetch(`${API}/api/xoa-du-lieu`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
    } catch {
      throw new Error('Không kết nối được server. Bạn kiểm tra mạng rồi thử lại nhé.');
    }
    // 401: phiên đã hết hạn hoặc tài khoản đã bị xóa, vẫn đăng xuất trên máy.
    if (!res.ok && res.status !== 401) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? 'Chưa xóa được dữ liệu. Bạn thử lại nhé.');
    }
  }
  await supabase.auth.signOut({ scope: 'local' });
}
