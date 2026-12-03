// Dữ liệu của người dùng trên Supabase: vào dùng thử (bắt đầu trống), luồng khởi đầu, reset, xóa.
// Mọi lệnh đọc/ghi dùng phiên ẩn danh của trình duyệt; Row Level Security (user_id = auth.uid()) chặn dữ liệu người khác.
import { HO_SO_LINH } from './linh';
import { supabase } from './supabase';
import type { ThayDoi } from './thay_doi';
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

/** Số dư đầu kỳ (tiền đang có) lưu trong metadata của phiên ẩn danh; chưa nhập thì 0. */
export async function doc_so_du(): Promise<{ soDuDau: number; daNhap: boolean }> {
  const { data } = await supabase.auth.getUser();
  const v = data.user?.user_metadata?.so_du_dau;
  return typeof v === 'number' && Number.isFinite(v) ? { soDuDau: v, daNhap: true } : { soDuDau: 0, daNhap: false };
}

export async function luu_so_du(soDuDau: number): Promise<void> {
  const { error } = await supabase.auth.updateUser({ data: { so_du_dau: Math.round(soDuDau) } });
  if (error) throw new Error('Chưa lưu được số dư. Bạn thử lại nhé.');
}

/** Lưu một thay đổi (đã áp dụng ngay trên màn hình bằng ap_dung). RLS bảo đảm chỉ sửa dòng của chính người dùng. */
export async function luu_thay_doi(td: ThayDoi): Promise<void> {
  const loi = (error: unknown) => {
    if (error) throw new Error('Chưa lưu được thay đổi. Bạn thử lại nhé.');
  };
  switch (td.loai) {
    case 'them_khoan': {
      const k = td.khoan;
      const { error } = await supabase
        .from('cashflows')
        .insert({ type: k.type, name: k.name, amount: k.amount, start_month: k.startMonth ?? 1, end_month: k.endMonth ?? null });
      return loi(error);
    }
    case 'sua_khoan': {
      const { error } = await supabase
        .from('cashflows')
        .update({ ...(td.amount !== undefined ? { amount: td.amount } : {}), ...(td.name !== undefined ? { name: td.name } : {}) })
        .eq('id', td.id);
      return loi(error);
    }
    case 'xoa_khoan': {
      const { error } = await supabase.from('cashflows').delete().eq('id', td.id);
      return loi(error);
    }
    case 'them_no': {
      const n = td.no;
      const { error } = await supabase
        .from('debts')
        .insert({ name: n.name, monthly_payment: n.monthlyPayment, months_left: n.monthsLeft, due_day: n.dueDay ?? null });
      return loi(error);
    }
    case 'sua_no': {
      const { error } = await supabase
        .from('debts')
        .update({
          ...(td.monthlyPayment !== undefined ? { monthly_payment: td.monthlyPayment } : {}),
          ...(td.monthsLeft !== undefined ? { months_left: td.monthsLeft } : {}),
          ...(td.name !== undefined ? { name: td.name } : {}),
        })
        .eq('id', td.id);
      return loi(error);
    }
    case 'xoa_no': {
      const { error } = await supabase.from('debts').delete().eq('id', td.id);
      return loi(error);
    }
    case 'so_du':
      return luu_so_du(td.soDuDau);
    case 'chi_ngay': {
      const { error } =
        td.soTien === null
          ? await supabase.from('daily_spending').delete().eq('day', td.ngay)
          : await supabase.from('daily_spending').upsert({ day: td.ngay, amount: td.soTien, updated_at: new Date().toISOString() }, { onConflict: 'user_id,day' });
      if (error) {
        console.error('daily_spending', error.code, error.message);
        throw new Error(bang_chua_tao(error) ? 'Server chưa có bảng chi tiêu theo ngày. Báo đội phát triển chạy migration nhé.' : 'Chưa lưu được chi tiêu. Bạn thử lại nhé.');
      }
      return;
    }
  }
}

export type KhoiDau = {
  /** Số tiền đang có; null = "Không có / chưa muốn nhập" (tính từ 0đ); undefined = không hỏi bước này, giữ nguyên. */
  soDu?: number | null;
  /** Thu nhập mỗi tháng (đồng); null = bỏ qua. */
  thuNhap: number | null;
  /** Chi sinh hoạt mỗi tháng (đồng); null = bỏ qua. */
  sinhHoat: number | null;
  /** Khoảng người dùng chọn (nếu chọn theo khoảng), để ghi vào tên khoản: "Chi sinh hoạt (tạm tính, khoảng Trên 8 triệu)". */
  khoangSinhHoat?: string | null;
  no: { ten: string; moiThang: number; soKy: number }[];
};

/** Lưu các câu trả lời của luồng khởi đầu 3 bước (người dùng đã bấm chọn, tức là đã xác nhận). */
export async function luu_khoi_dau(k: KhoiDau): Promise<void> {
  // "Không có / chưa muốn nhập" vẫn lưu 0 để app biết người dùng đã trả lời bước này.
  if (k.soDu !== undefined) await luu_so_du(k.soDu ?? 0);
  const cashflows = [
    ...(k.thuNhap ? [{ type: 'income', name: 'Thu nhập', amount: k.thuNhap, start_month: 1, end_month: null }] : []),
    ...(k.sinhHoat
      ? [{ type: 'living', name: k.khoangSinhHoat ? `Chi sinh hoạt (tạm tính, khoảng ${k.khoangSinhHoat})` : 'Chi sinh hoạt', amount: -k.sinhHoat, start_month: 1, end_month: null }]
      : []),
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

/** Bảng daily_spending chưa được tạo trên Supabase (chưa chạy migration). */
const bang_chua_tao = (e: { code?: string } | null) => e?.code === '42P01' || e?.code === 'PGRST205';

export async function doc_ho_so(): Promise<{ hoSo: HoSo; soKhoan: number; coBangChiNgay: boolean }> {
  const [cf, db, cn] = await Promise.all([
    supabase.from('cashflows').select('id,type,name,amount,start_month,end_month').order('id'),
    supabase.from('debts').select('id,name,monthly_payment,months_left,due_day').order('id'),
    // Đủ cho trung bình 60 ngày và danh sách 14 ngày gần nhất.
    supabase.from('daily_spending').select('day,amount').order('day', { ascending: false }).limit(120),
  ]);
  const { soDuDau } = await doc_so_du();
  if (cf.error || db.error) throw new Error('Không đọc được dữ liệu. Bạn tải lại trang nhé.');
  // Thiếu bảng chi tiêu theo ngày thì vẫn chạy với dữ liệu còn lại.
  if (cn.error && !bang_chua_tao(cn.error)) throw new Error('Không đọc được chi tiêu theo ngày. Bạn tải lại trang nhé.');
  const hoSo = ho_so_tu_db(HO_SO_TRONG, cf.data ?? [], db.data ?? [], soDuDau);
  return {
    hoSo: { ...hoSo, chiNgay: (cn.data ?? []).map((r) => ({ ngay: String(r.day), soTien: Number(r.amount) })).reverse() },
    soKhoan: (cf.data?.length ?? 0) + (db.data?.length ?? 0),
    coBangChiNgay: !cn.error,
  };
}

async function xoa_het(): Promise<void> {
  // reminders trước plans. Lọc theo id chỉ vì supabase-js bắt buộc có điều kiện; RLS vẫn giới hạn đúng người dùng.
  for (const bang of ['reminders', 'plans', 'cashflows', 'debts', 'daily_spending']) {
    const { error } = await supabase.from(bang).delete().gte('id', 0);
    if (error && !(bang === 'daily_spending' && bang_chua_tao(error))) throw new Error('Chưa xóa được. Bạn thử lại nhé.');
  }
}

/** Nút "Reset": chỉ xóa dữ liệu của người dùng (khoản, chi tiêu theo ngày, kế hoạch, lời nhắc); không nạp dữ liệu mẫu nào. */
export async function reset_du_lieu(): Promise<void> {
  await xoa_het();
  // Số dư đầu kỳ cũng là dữ liệu của người dùng: xóa về "chưa nhập".
  const { error } = await supabase.auth.updateUser({ data: { so_du_dau: null } });
  if (error) throw new Error('Chưa xóa được số dư. Bạn thử lại nhé.');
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
