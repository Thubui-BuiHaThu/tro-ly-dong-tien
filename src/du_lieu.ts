// Dữ liệu của người dùng trên Supabase: vào dùng thử, nạp dữ liệu mẫu, reset, xóa.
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

async function nap_linh() {
  const { cashflows, debts } = dong_tu_ho_so(HO_SO_LINH);
  const a = await supabase.from('cashflows').insert(cashflows);
  if (a.error) throw new Error('Không nạp được dữ liệu mẫu. Bạn thử lại nhé.');
  const b = await supabase.from('debts').insert(debts);
  if (b.error) throw new Error('Không nạp được dữ liệu mẫu. Bạn thử lại nhé.');
}

async function dem_dong(): Promise<number> {
  const [cf, db] = await Promise.all([
    supabase.from('cashflows').select('id', { count: 'exact', head: true }),
    supabase.from('debts').select('id', { count: 'exact', head: true }),
  ]);
  if (cf.error || db.error) throw new Error('Không đọc được dữ liệu. Bạn tải lại trang nhé.');
  return (cf.count ?? 0) + (db.count ?? 0);
}

// Tránh nạp hai lần khi hai lệnh chạy cùng lúc.
let dangNap: Promise<void> | null = null;

/** Tài khoản chưa có khoản nào thì nạp dữ liệu của Linh. */
export function nap_neu_trong(): Promise<void> {
  if (!dangNap) {
    dangNap = (async () => {
      if ((await dem_dong()) === 0) await nap_linh();
    })().finally(() => {
      dangNap = null;
    });
  }
  return dangNap;
}

/**
 * Màn đầu: tạo phiên ẩn danh. voiDuLieuMau = true thì nạp dữ liệu của Linh (nếu tài khoản còn trống);
 * false thì bắt đầu trống để người dùng nhập dữ liệu của chính mình.
 */
export async function dung_thu_ngay(voiDuLieuMau: boolean): Promise<void> {
  if (!(await co_phien())) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      throw new Error(
        error.status === 429
          ? 'Có quá nhiều lượt dùng thử từ mạng này. Bạn chờ một lúc rồi thử lại nhé.'
          : 'Không tạo được phiên dùng thử. Bạn kiểm tra mạng rồi thử lại nhé.',
      );
    }
  }
  if (voiDuLieuMau) await nap_neu_trong();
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

/** Nút "Nạp lại dữ liệu Linh": xóa mọi thứ của mình rồi nạp lại dữ liệu mẫu. */
export async function reset_demo(): Promise<void> {
  await xoa_het();
  await nap_linh();
}

/** Nút "Bắt đầu trống": xóa mọi khoản, kế hoạch, lời nhắc; KHÔNG nạp lại Linh. */
export async function bat_dau_trong(): Promise<void> {
  await xoa_het();
}

/**
 * Nút "Xóa dữ liệu mẫu của Linh": chỉ xóa các dòng giống hệt dữ liệu mẫu (cùng loại, tên, số tiền / số kỳ),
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
