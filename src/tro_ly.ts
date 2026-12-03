// Trợ lý chat: các công cụ AI được gọi (theo plan-moi, không có doi_ke_hoach) và code chạy chúng.
// AI chỉ chọn công cụ và điền tham số; mọi con số đều do code ở đây tính.
// Công cụ "cần duyệt" (luu_khoan, tao_ke_hoach, tao_nhac_no) KHÔNG lưu gì: chỉ trả đề xuất để app hiện thẻ.
import { formatCacSoDu, formatSoDu } from './format';
import { GHI_CHU_CHI_PHI_VAY, hai_nhan } from './ops';
import { ngay_iso, ngay_truoc } from './chi_ngay';
import { thang_that } from './thang';
import { CHI_NGAY_TOI_DA } from './thay_doi';
import {
  type HanhDong,
  type UuDai,
  CHUA_RO_LAI,
  co_noi_so_ky,
  ghi_ro_lai_0,
  ke_hoach_de_danh,
  kiem_tra_uu_dai,
  nhac_no,
  phan_tich,
  soi_dau_hieu,
  thang_cho_mua,
} from './soi_uu_dai';
import {
  GHI_CHU_DU_BAO_XA,
  type HoSo,
  type KetQuaMua,
  type Khoan,
  type No,
  type PhuongAnMua,
  NHAN_KET_LUAN,
  SO_THANG_DU_BAO,
  TAM_TRANG,
  du_bao,
  mo_phong_mua,
  GHI_CHU_BIEN_AN_TOAN,
  NHAN_PHAN_THIEU,
  ly_do_ket_luan,
  phan_thieu,
  tam_trang,
} from './tinh_toan';

// ---------- Khoản chờ người dùng xác nhận ----------

export type LoaiKhoanCho = 'income' | 'fixed' | 'living' | 'one_off' | 'debt';

export type KhoanCho = {
  loai: LoaiKhoanCho;
  ten: string;
  /** Số dương: thu thì là tiền vào, còn lại là tiền ra mỗi tháng (one_off: một lần). */
  so_tien: number;
  /** Số tháng (nợ: số kỳ còn lại, bắt buộc). null = không có hạn. */
  so_thang: number | null;
  thang_bat_dau: number;
  ngay_den_han: number | null;
};

export const NHAN_LOAI: Record<LoaiKhoanCho, string> = {
  income: 'Thu nhập',
  fixed: 'Chi cố định',
  living: 'Sinh hoạt',
  one_off: 'Chi một lần',
  debt: 'Nợ trả góp',
};

export class LoiCongCu extends Error {}

/** Chi tiêu một ngày chờ người dùng xác nhận (chat "hôm nay tiêu 120k"). */
export type ChiNgayCho = {
  ngay: string;
  soTien: number;
  /** cong_them: cộng vào số đã nhập của ngày đó; dat_lai: thay tổng của ngày đó bằng số này. */
  cach: 'cong_them' | 'dat_lai';
  ghiChu?: string;
};

/** Ngày từ "d/m" hoặc "d/m/yyyy" trong khoảng 60 ngày tới hôm nay; năm mặc định là năm của hôm nay (tương lai thì lùi một năm). */
export function doc_ngay_chat(chu: string, homNay: Date): string | null {
  const m = chu.trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (!m) return null;
  const [d, t] = [Number(m[1]), Number(m[2])];
  let nam = m[3] ? Number(m[3]) : homNay.getFullYear();
  let ngay = new Date(nam, t - 1, d);
  if (ngay.getDate() !== d || ngay.getMonth() !== t - 1) return null;
  const homNay0 = new Date(homNay.getFullYear(), homNay.getMonth(), homNay.getDate());
  if (!m[3] && ngay > homNay0) {
    nam -= 1;
    ngay = new Date(nam, t - 1, d);
  }
  const cach = (homNay0.getTime() - ngay.getTime()) / 86_400_000;
  return cach >= 0 && cach < 60 ? ngay_iso(ngay) : null;
}

const soDuong = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x > 0;
const soNguyen = (x: unknown, min: number, max: number) => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;

/** Kiểm tra một khoản AI trích ra; thiếu số tiền hoặc số kỳ của nợ thì báo để AI hỏi lại. */
export function kiem_tra_khoan(raw: unknown): KhoanCho {
  const k = (raw ?? {}) as Record<string, unknown>;
  const loai = k.loai as LoaiKhoanCho;
  if (!(loai in NHAN_LOAI)) throw new LoiCongCu('loai không hợp lệ');
  const ten = typeof k.ten === 'string' ? k.ten.trim().slice(0, 80) : '';
  if (!ten) throw new LoiCongCu('Thiếu tên khoản: hãy hỏi người dùng đây là khoản gì.');
  if (!soDuong(k.so_tien) || (k.so_tien as number) > 1e11) {
    throw new LoiCongCu(`Thiếu hoặc sai số tiền của "${ten}": hãy hỏi người dùng, không đoán.`);
  }
  const soThang = k.so_thang == null || k.so_thang === 0 ? null : k.so_thang;
  if (soThang !== null && !soNguyen(soThang, 1, 120)) throw new LoiCongCu(`Số tháng của "${ten}" không hợp lệ.`);
  if (loai === 'debt' && soThang === null) {
    throw new LoiCongCu(
      `Thiếu so_thang (số kỳ còn lại) của khoản nợ "${ten}". Nếu người dùng ĐÃ nói số kỳ (ví dụ "còn 10 kỳ", "trong 6 tháng") thì gọi lại luu_khoan với so_thang đó; nếu chưa nói thì hỏi người dùng, không đoán.`,
    );
  }
  const batDau = k.thang_bat_dau == null ? 1 : k.thang_bat_dau;
  if (!soNguyen(batDau, 1, 24)) throw new LoiCongCu('thang_bat_dau phải từ 1 đến 24.');
  const ngay = k.ngay_den_han == null || k.ngay_den_han === 0 ? null : k.ngay_den_han;
  if (ngay !== null && !soNguyen(ngay, 1, 31)) throw new LoiCongCu('ngay_den_han phải từ 1 đến 31.');
  return {
    loai,
    ten,
    so_tien: Math.round(k.so_tien as number),
    so_thang: soThang as number | null,
    thang_bat_dau: batDau as number,
    ngay_den_han: ngay as number | null,
  };
}

/** Đổi khoản đã xác nhận ra dòng trong bảng cashflows hoặc debts. */
export function dong_db(k: KhoanCho): { bang: 'cashflows' | 'debts'; row: Record<string, unknown> } {
  if (k.loai === 'debt') {
    return {
      bang: 'debts',
      row: { name: k.ten, monthly_payment: k.so_tien, months_left: k.so_thang, due_day: k.ngay_den_han },
    };
  }
  const het = k.loai === 'one_off' ? k.thang_bat_dau : k.so_thang ? k.thang_bat_dau + k.so_thang - 1 : null;
  return {
    bang: 'cashflows',
    row: {
      type: k.loai,
      name: k.ten,
      amount: k.loai === 'income' ? k.so_tien : -k.so_tien,
      start_month: k.thang_bat_dau,
      end_month: het,
    },
  };
}

/** Ghép dữ liệu mẫu với các dòng người dùng đã lưu trong database. */
export function ho_so_tu_db(
  goc: HoSo,
  cashflows: { id?: number; type: string; name: string; amount: number; start_month: number; end_month: number | null }[],
  debts: { id?: number; name: string; monthly_payment: number; months_left: number; due_day: number | null }[],
  soDuDau: number = goc.soDuDau,
): HoSo {
  return {
    soDuDau,
    khoan: [
      ...goc.khoan,
      ...cashflows.map(
        (c): Khoan => ({
          ...(c.id !== undefined ? { id: Number(c.id) } : {}),
          type: c.type as Khoan['type'],
          name: c.name,
          amount: Number(c.amount),
          startMonth: c.start_month,
          endMonth: c.end_month ?? undefined,
        }),
      ),
    ],
    no: [
      ...goc.no,
      ...debts.map(
        (d): No => ({
          ...(d.id !== undefined ? { id: Number(d.id) } : {}),
          name: d.name,
          monthlyPayment: Number(d.monthly_payment),
          monthsLeft: d.months_left,
          dueDay: d.due_day ?? undefined,
        }),
      ),
    ],
  };
}

/** Hồ sơ gửi từ app lên server: kiểm tra kiểu và giới hạn trước khi tính. */
export function kiem_tra_ho_so(raw: unknown): HoSo {
  const h = (raw ?? {}) as Record<string, unknown>;
  const khoan = h.khoan;
  const no = h.no;
  if (typeof h.soDuDau !== 'number' || !Number.isFinite(h.soDuDau) || !Array.isArray(khoan) || !Array.isArray(no)) {
    throw new LoiCongCu('Hồ sơ dòng tiền không hợp lệ');
  }
  if (khoan.length > 100 || no.length > 50) throw new LoiCongCu('Hồ sơ quá nhiều khoản');
  const so = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 1e11;
  const thang = (x: unknown) => x === undefined || x === null || soNguyen(x, 1, 120);
  for (const k of khoan as Record<string, unknown>[]) {
    if (!['income', 'fixed', 'living', 'one_off'].includes(k?.type as string) || typeof k.name !== 'string' || !so(k.amount) || !thang(k.startMonth) || !thang(k.endMonth)) {
      throw new LoiCongCu('Hồ sơ có khoản không hợp lệ');
    }
  }
  for (const n of no as Record<string, unknown>[]) {
    if (typeof n?.name !== 'string' || !so(n.monthlyPayment) || !soNguyen(n.monthsLeft, 1, 120) || !thang(n.startMonth)) {
      throw new LoiCongCu('Hồ sơ có khoản nợ không hợp lệ');
    }
  }
  return {
    soDuDau: h.soDuDau,
    khoan: (khoan as Khoan[]).map((k) => ({
      type: k.type,
      name: String(k.name).slice(0, 80),
      amount: k.amount,
      startMonth: k.startMonth ?? undefined,
      endMonth: k.endMonth ?? undefined,
      // Chi sinh hoạt đã nhập thật: trường hợp xấu không cộng 15%.
      ...(k.thucTe === true ? { thucTe: true } : {}),
    })),
    no: (no as No[]).map((n) => ({ name: String(n.name).slice(0, 80), monthlyPayment: n.monthlyPayment, monthsLeft: n.monthsLeft, startMonth: n.startMonth ?? undefined, dueDay: n.dueDay ?? undefined })),
  };
}

// ---------- Khai báo công cụ cho Gemini ----------

const SO = { type: 'number' };
const SO_NGUYEN = { type: 'integer' };

export const CONG_CU = [
  {
    type: 'function',
    name: 'du_bao',
    description: 'Tính số dư cuối tháng của người dùng trong 12 tháng tới (tháng đầu là tháng này; kết quả ghi tháng thật như "12/2026"), kèm thu và chi từng tháng.',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  {
    type: 'function',
    name: 'tam_trang',
    description: 'Tính mức sống phù hợp mỗi ngày, chỉ số và sức khỏe tài chính (Thoải mái / Ổn / Căng / Báo động) từng tháng.',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  {
    type: 'function',
    name: 'mo_phong_mua',
    description:
      'CHỈ dùng khi người dùng HỎI có nên mua / mua được không (món chưa mua). Khoản trả góp người dùng ĐANG trả thì dùng luu_khoan, không dùng công cụ này. ' +
      'Mô phỏng một cách mua trên dòng tiền 12 tháng, trả về số dư từng tháng, tháng âm, sức khỏe tài chính và kết luận Vừa sức / Căng / Vượt sức. ' +
      'cach: mua_ngay (tiền mặt tháng 1), tra_gop (trả góp), cho_mua (để dành rồi mua tiền mặt cuối thang_mua). ' +
      'Trả góp có lãi: cach_tinh_lai = goc_ban_dau hoặc du_no_giam_dan CHỈ KHI người dùng đã nói rõ; chưa nói thì để chua_ro.',
    parameters: {
      type: 'object',
      properties: {
        ten: { type: 'string', description: 'Tên món đồ' },
        gia: { ...SO, description: 'Giá, đồng' },
        cach: { type: 'string', enum: ['mua_ngay', 'tra_gop', 'cho_mua'] },
        cach_tinh_lai: {
          type: 'string',
          enum: ['goc_ban_dau', 'du_no_giam_dan', 'chua_ro'],
          description: 'Cách tính lãi người dùng đã nói; chưa nói thì chua_ro',
        },
        so_ky: { ...SO_NGUYEN, description: 'Số kỳ trả góp (tháng); bắt buộc khi trả góp' },
        lai_thang_phan_tram: { ...SO, description: 'Lãi mỗi tháng, đơn vị %; bắt buộc khi trả góp (0 nếu lãi 0%)' },
        thang_mua: { ...SO_NGUYEN, description: 'Tháng mua khi cach = cho_mua (1–12; 1 = tháng này, tính theo tháng thật người dùng nói)' },
      },
      required: ['gia', 'cach'],
    },
  },
  {
    type: 'function',
    name: 'soi_uu_dai',
    description:
      'Soi một ưu đãi trả góp hoặc khoản vay người dùng kể lại: tính lãi thật theo năm, tiền tốn thêm, kết luận trên dòng tiền, ' +
      'và tìm dấu hiệu lừa đảo trong nội dung (đòi phí trước khi giải ngân, hỏi OTP/mật khẩu, link lạ).',
    parameters: {
      type: 'object',
      properties: {
        ten: { type: 'string' },
        gia: { ...SO, description: 'Giá hoặc số tiền vay, đồng' },
        so_ky: SO_NGUYEN,
        lai_thang_phan_tram: { ...SO, description: 'Lãi mỗi tháng, %; 0 CHỈ khi nội dung ghi rõ "lãi 0%". Không ghi lãi thì KHÔNG gọi công cụ, hỏi người dùng lãi suất hoặc số tiền trả mỗi tháng.' },
        cach_tinh_lai: { type: 'string', enum: ['none', 'flat', 'reducing', 'unknown'] },
        phi_thang: { ...SO, description: 'Phí cố định mỗi tháng, đồng; 0 nếu không có' },
        phi_truoc: { ...SO, description: 'Phí đóng trước, đồng; 0 nếu không có' },
        noi_dung: { type: 'string', description: 'Nguyên văn nội dung quảng cáo/tin nhắn người dùng gửi' },
      },
      required: ['gia', 'so_ky', 'lai_thang_phan_tram', 'cach_tinh_lai', 'phi_thang', 'phi_truoc', 'noi_dung'],
    },
  },
  {
    type: 'function',
    name: 'luu_khoan',
    description:
      'Đề xuất lưu các khoản thu, chi, nợ vừa trích từ lời người dùng. KHÔNG lưu ngay: app hiện thẻ để người dùng kiểm tra và bấm xác nhận. ' +
      'loai: income (thu nhập hằng tháng), fixed (chi cố định hằng tháng như tiền trọ, gym), living (sinh hoạt hằng tháng), ' +
      'one_off (chi một lần), debt (trả góp / trả sau, so_tien là tiền trả mỗi tháng, so_thang là số kỳ còn lại - bắt buộc). ' +
      'Người dùng kể một khoản đã mua và đang trả góp ("mua X trả góp 1tr2 mỗi tháng, còn 10 kỳ") là debt: gọi công cụ này, không mô phỏng mua.',
    parameters: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              loai: { type: 'string', enum: ['income', 'fixed', 'living', 'one_off', 'debt'] },
              ten: { type: 'string' },
              so_tien: { ...SO, description: 'Số tiền dương, đồng' },
              so_thang: { ...SO_NGUYEN, description: 'Số tháng; nợ thì là số kỳ còn lại' },
              thang_bat_dau: { ...SO_NGUYEN, description: 'Tháng bắt đầu, 1 = tháng này' },
              ngay_den_han: { ...SO_NGUYEN, description: 'Ngày trả trong tháng nếu người dùng nói' },
            },
            required: ['loai', 'ten', 'so_tien'],
          },
        },
      },
      required: ['items'],
    },
  },
  {
    type: 'function',
    name: 'luu_chi_ngay',
    description:
      'Đề xuất ghi số tiền người dùng ĐÃ TIÊU cho sinh hoạt trong MỘT NGÀY ("hôm nay tiêu 120k", "hôm qua ăn uống hết 200k"). ' +
      'KHÔNG lưu ngay: app hiện thẻ, người dùng bấm Xác nhận mới lưu. Không dùng luu_khoan cho chi tiêu theo ngày. ' +
      'Không có ngày cụ thể thì là hôm nay (ngay_truoc = 0). Người dùng nói sửa / "tổng cả ngày là" thì cach = dat_lai; còn lại cong_them.',
    parameters: {
      type: 'object',
      properties: {
        so_tien: { ...SO, description: 'Số tiền đã tiêu, đồng, số dương' },
        ngay_truoc: { ...SO_NGUYEN, description: '0 = hôm nay, 1 = hôm qua, 2 = hôm kia (tối đa 59)' },
        ngay: { type: 'string', description: 'Ngày cụ thể dạng "d/m" nếu người dùng nói rõ ngày (ví dụ "1/12"); có thì bỏ ngay_truoc' },
        cach: { type: 'string', enum: ['cong_them', 'dat_lai'] },
        ghi_chu: { type: 'string', description: 'Tiêu vào việc gì, nếu người dùng nói' },
      },
      required: ['so_tien'],
    },
  },
  {
    type: 'function',
    name: 'tao_ke_hoach',
    description: 'Đề xuất kế hoạch để dành để mua một món bằng tiền mặt vào tháng sớm nhất an toàn. Người dùng bấm Đồng ý mới tạo.',
    parameters: {
      type: 'object',
      properties: { ten: { type: 'string' }, gia: SO },
      required: ['ten', 'gia'],
    },
  },
  {
    type: 'function',
    name: 'tao_nhac_no',
    description: 'Đề xuất lịch nhắc hạn trả các khoản nợ hiện có. Cần ngày trả trong tháng; chưa biết thì hỏi người dùng. Người dùng bấm Đồng ý mới tạo.',
    parameters: {
      type: 'object',
      properties: { ngay_tra: { ...SO_NGUYEN, description: 'Ngày trả nợ trong tháng, 1–31' } },
      required: ['ngay_tra'],
    },
  },
] as const;

// ---------- Chạy công cụ ----------

export type KetQuaCongCu = {
  /** Kết quả gửi lại cho AI (chỉ các con số code tính). */
  result: Record<string, unknown>;
  pendingItems?: KhoanCho[];
  pendingDays?: ChiNgayCho[];
  proposedAction?: HanhDong & { tieuDe: string };
  simulation?: { verdict: string; balances: number[]; balancesXau: number[]; moods: string[] };
};

const tron = (x: number) => Math.round(x);

/**
 * Liệt kê sẵn tháng thiếu tiền và tháng căng/báo động (tháng thật, ví dụ "12/2026") để AI không phải tự đọc dãy số,
 * kèm số dư từng tháng đã định dạng ("Thiếu X (cộng dồn Y)" thay cho số âm).
 */
export function cac_thang_xau(balances: number[], moods: (keyof typeof TAM_TRANG)[], soDuDau = 0, homNay: Date = new Date()) {
  const hienThi = formatCacSoDu(balances, soDuDau);
  return {
    negativeMonths: balances.flatMap((b, i) => (b < 0 ? [thang_that(i + 1, homNay)] : [])),
    tightOrAlertMonths: moods.flatMap((m, i) => (m === 'tight' || m === 'alert' ? [thang_that(i + 1, homNay)] : [])),
    balancesByMonth: balances.map((_, i) => ({ month: thang_that(i + 1, homNay), balanceEnd: hienThi[i] })),
  };
}

/** Phương án chờ mua: tháng thật để AI nói đúng. */
const cho_mua_ket_qua = (cho: KetQuaMua | null, homNay: Date) =>
  cho ? { buyAtEndOfMonth: cho.thangMua, buyAtEndOfMonthLabel: thang_that(cho.thangMua, homNay), verdict: NHAN_KET_LUAN[cho.verdict] } : null;
const nhanMuc = (m: keyof typeof TAM_TRANG) => TAM_TRANG[m].nhan;

const LOI_SO_KY = 'Người dùng chưa nói số kỳ trả góp (số tháng): hãy hỏi người dùng trả trong mấy tháng, không đoán, không tự chọn số kỳ.';

function phuong_an(a: Record<string, unknown>, loiNguoiDung?: string): PhuongAnMua {
  const cach = a.cach;
  if (cach === 'mua_ngay') return { cach: 'mua_ngay' };
  if (cach === 'cho_mua') {
    if (!soNguyen(a.thang_mua, 1, SO_THANG_DU_BAO)) throw new LoiCongCu(`Chờ mua cần thang_mua từ 1 đến ${SO_THANG_DU_BAO}.`);
    return { cach: 'cho_mua', thangMua: a.thang_mua as number };
  }
  if (cach === 'tra_gop') {
    if (!soNguyen(a.so_ky, 1, 60)) throw new LoiCongCu('Thiếu số kỳ trả góp: hãy hỏi người dùng, không đoán.');
    if (loiNguoiDung !== undefined && !co_noi_so_ky(loiNguoiDung, a.so_ky as number)) throw new LoiCongCu(LOI_SO_KY);
    if (typeof a.lai_thang_phan_tram !== 'number' || !(a.lai_thang_phan_tram >= 0) || a.lai_thang_phan_tram >= 100) {
      throw new LoiCongCu('Thiếu lãi suất: hãy hỏi người dùng lãi mỗi tháng bao nhiêu, không đoán.');
    }
    const laiThang = a.lai_thang_phan_tram / 100;
    // Lãi 0% thì hai cách tính như nhau; có lãi thì phải biết người dùng nói cách nào.
    if (laiThang === 0 || a.cach_tinh_lai === 'goc_ban_dau') return { cach: 'tra_gop_goc', soKy: a.so_ky as number, laiThang };
    if (a.cach_tinh_lai === 'du_no_giam_dan') return { cach: 'tra_gop_du_no', soKy: a.so_ky as number, laiThang };
    throw new LoiCongCu('Chưa rõ lãi tính trên gốc ban đầu hay trên dư nợ giảm dần: hãy hỏi người dùng, không đoán.');
  }
  throw new LoiCongCu('cach không hợp lệ');
}

/** Lỗi công cụ khi hồ sơ thiếu thu nhập hoặc chi sinh hoạt: AI phải hỏi đúng phần còn thiếu, không đoán. */
function can_du_lieu(hoSo: HoSo): void {
  const thieu = phan_thieu(hoSo);
  if (thieu.length) {
    throw new LoiCongCu(
      `Hồ sơ chưa có ${thieu.map((t) => NHAN_PHAN_THIEU[t]).join(' và ')}, nên chưa dự báo hay kết luận được. ` +
        'Hãy hỏi người dùng đúng phần còn thiếu (một câu), không đoán số.',
    );
  }
}

/**
 * loiNguoiDung: các tin người dùng đã gửi (tin này + lịch sử). Có thì số kỳ AI đưa vào phải có trong lời người dùng.
 * Không truyền (test, gọi nội bộ) thì bỏ qua kiểm tra này.
 */
export function chay_cong_cu(ten: string, args: unknown, hoSo: HoSo, homNay: Date, loiNguoiDung?: string): KetQuaCongCu {
  const a = (args ?? {}) as Record<string, unknown>;
  if (['du_bao', 'tam_trang', 'mo_phong_mua', 'tao_ke_hoach'].includes(ten)) can_du_lieu(hoSo);
  switch (ten) {
    case 'du_bao':
      return {
        result: {
          months: du_bao(hoSo).map((t, i, ds) => ({
            month: thang_that(t.month, homNay),
            income: tron(t.income),
            outflow: tron(t.outflow),
            balanceEnd: formatSoDu(t.balance, i === 0 ? hoSo.soDuDau : ds[i - 1].balance),
          })),
          startingBalance: tron(hoSo.soDuDau),
          note: GHI_CHU_DU_BAO_XA,
        },
      };

    case 'tam_trang':
      return {
        result: {
          months: tam_trang(hoSo).map((t) => ({
            month: thang_that(t.month, homNay),
            dailyBudget: t.thieuThang > 0 ? null : Math.round(t.mucPhuHopNgay / 1000) * 1000,
            index: t.chiSo === null ? null : Math.round(t.chiSo * 100) / 100,
            shortfallPerMonth: t.thieuThang > 0 ? tron(t.thieuThang) : null,
            mood: nhanMuc(t.muc),
          })),
        },
      };

    case 'mo_phong_mua': {
      if (!soDuong(a.gia)) throw new LoiCongCu('Thiếu giá món đồ: hãy hỏi người dùng, không đoán.');
      const gia = a.gia as number;
      const kq = mo_phong_mua(hoSo, gia, phuong_an(a, loiNguoiDung));
      const cho = thang_cho_mua(hoSo, gia);
      return {
        result: {
          verdict: NHAN_KET_LUAN[kq.verdict],
          verdictReason: ly_do_ket_luan(kq.balances, kq.thangMua, kq.balancesXau, homNay),
          paymentEachMonth: tron(kq.moiKy),
          months: kq.soKy,
          totalExtraCost: tron(kq.tongLai),
          balancesEnd: kq.balances.map(tron),
          balancesEndWorstCase: kq.balancesXau.map(tron),
          worstCaseNote: GHI_CHU_BIEN_AN_TOAN,
          ...cac_thang_xau(kq.balances, kq.moods, hoSo.soDuDau, homNay),
          moods: kq.moods.map(nhanMuc),
          waitAndPayCash: cho_mua_ket_qua(cho, homNay),
          note: GHI_CHU_DU_BAO_XA,
        },
        simulation: { verdict: NHAN_KET_LUAN[kq.verdict], balances: kq.balances.map(tron), balancesXau: kq.balancesXau.map(tron), moods: kq.moods.map(nhanMuc) },
      };
    }

    case 'soi_uu_dai': {
      const cachTinh = a.cach_tinh_lai;
      const lai = typeof a.lai_thang_phan_tram === 'number' ? a.lai_thang_phan_tram / 100 : NaN;
      if (lai > 0 && (cachTinh === 'unknown' || cachTinh === 'none')) {
        throw new LoiCongCu('Chưa rõ lãi tính trên gốc ban đầu hay dư nợ giảm dần: hãy hỏi người dùng, không đoán.');
      }
      const u: UuDai = {
        product: typeof a.ten === 'string' ? a.ten.slice(0, 80) : '',
        price: a.gia as number,
        months: a.so_ky as number,
        interestRate: lai,
        interestBasis: lai === 0 ? 'none' : (cachTinh as UuDai['interestBasis']),
        monthlyFee: typeof a.phi_thang === 'number' ? a.phi_thang : NaN,
        upfrontFee: typeof a.phi_truoc === 'number' ? a.phi_truoc : NaN,
        promises: [],
      };
      if (loiNguoiDung !== undefined && typeof a.so_ky === 'number' && !co_noi_so_ky(`${loiNguoiDung} ${a.noi_dung ?? ''}`, a.so_ky)) {
        throw new LoiCongCu(LOI_SO_KY);
      }
      // Lãi 0% chỉ khi người dùng / quảng cáo ghi rõ; không ghi lãi thì chưa rõ, không coi là 0.
      if (lai === 0 && !ghi_ro_lai_0(`${a.noi_dung ?? ''} ${a.ten ?? ''}`)) {
        throw new LoiCongCu(`${CHUA_RO_LAI}: không được coi là 0%. Hãy hỏi người dùng lãi suất hoặc số tiền phải trả mỗi tháng.`);
      }
      const loi = kiem_tra_uu_dai(u);
      if (loi) throw new LoiCongCu(`${loi} Hãy hỏi người dùng phần còn thiếu, không đoán.`);
      const pt = phan_tich(hoSo, u);
      const dauHieu = soi_dau_hieu(typeof a.noi_dung === 'string' ? a.noi_dung : '');
      const nhan = hai_nhan(dauHieu.map((d) => d.kind), pt.laiNam);
      const chiPhi = {
        paymentEachMonth: tron(pt.moiThang),
        totalPaid: tron(pt.tongTra),
        extraCost: tron(pt.tonThem),
        realYearlyRatePercent: Math.round(pt.laiNam * 100),
        redFlags: dauHieu.map((d) => d.detail),
        licenseReminder: nhan.luaDao.loiNhac,
        // Hai nhãn riêng; lãi cao không có nghĩa là lừa đảo.
        scamRisk: nhan.luaDao.nhan,
        borrowingCost: nhan.chiPhi?.nhan ?? null,
        borrowingCostThresholds: GHI_CHU_CHI_PHI_VAY,
      };
      // Chưa có thu nhập / chi sinh hoạt: vẫn trả lãi thật và dấu hiệu lừa đảo, không kết luận theo dòng tiền.
      const thieu = phan_thieu(hoSo);
      if (thieu.length) {
        return {
          result: {
            ...chiPhi,
            verdict: null,
            missingForVerdict: thieu.map((t) => NHAN_PHAN_THIEU[t]),
            note: 'Chưa kết luận Vừa sức / Căng / Vượt sức vì hồ sơ thiếu dữ liệu: nêu lãi thật và dấu hiệu, rồi hỏi người dùng phần còn thiếu.',
          },
        };
      }
      return {
        result: {
          verdict: NHAN_KET_LUAN[pt.ketQua.verdict],
          verdictReason: ly_do_ket_luan(pt.ketQua.balances, pt.ketQua.thangMua, pt.ketQua.balancesXau, homNay),
          balancesEnd: pt.ketQua.balances.map(tron),
          balancesEndWorstCase: pt.ketQua.balancesXau.map(tron),
          worstCaseNote: GHI_CHU_BIEN_AN_TOAN,
          ...cac_thang_xau(pt.ketQua.balances, pt.tamTrang.map((t) => t.muc), hoSo.soDuDau, homNay),
          moods: pt.tamTrang.map((t) => nhanMuc(t.muc)),
          waitAndPayCash: cho_mua_ket_qua(pt.choMua, homNay),
          note: GHI_CHU_DU_BAO_XA,
          ...chiPhi,
        },
        simulation: { verdict: NHAN_KET_LUAN[pt.ketQua.verdict], balances: pt.ketQua.balances.map(tron), balancesXau: pt.ketQua.balancesXau.map(tron), moods: pt.tamTrang.map((t) => nhanMuc(t.muc)) },
      };
    }

    case 'luu_khoan': {
      if (!Array.isArray(a.items) || a.items.length === 0) throw new LoiCongCu('Không có khoản nào để lưu.');
      if (a.items.length > 10) throw new LoiCongCu('Mỗi lần tối đa 10 khoản.');
      const items = a.items.map(kiem_tra_khoan);
      return {
        result: { status: 'cho_nguoi_dung_xac_nhan', note: 'Chưa lưu. App đã hiện thẻ để người dùng kiểm tra và bấm xác nhận.', items },
        pendingItems: items,
      };
    }

    case 'luu_chi_ngay': {
      if (!soDuong(a.so_tien)) throw new LoiCongCu('Thiếu số tiền đã tiêu: hãy hỏi người dùng.');
      const soTien = Math.round(a.so_tien as number);
      if (soTien > CHI_NGAY_TOI_DA) throw new LoiCongCu('Số tiền quá lớn cho một ngày: hãy hỏi lại người dùng.');
      let ngay: string | null;
      if (typeof a.ngay === 'string' && a.ngay.trim()) {
        ngay = doc_ngay_chat(a.ngay, homNay);
        if (!ngay) throw new LoiCongCu('Ngày không hợp lệ hoặc quá 60 ngày trước hay ở tương lai: hãy hỏi lại người dùng ngày nào.');
      } else {
        const truoc = a.ngay_truoc ?? 0;
        if (!soNguyen(truoc, 0, 59)) throw new LoiCongCu('ngay_truoc phải từ 0 (hôm nay) đến 59.');
        ngay = ngay_truoc(homNay, truoc as number);
      }
      const cach = a.cach === 'dat_lai' ? 'dat_lai' : 'cong_them';
      const ghiChu = typeof a.ghi_chu === 'string' && a.ghi_chu.trim() ? a.ghi_chu.trim().slice(0, 60) : undefined;
      const [y, m, d] = ngay.split('-').map(Number);
      return {
        result: {
          status: 'cho_nguoi_dung_xac_nhan',
          note: 'Chưa lưu. App đã hiện thẻ để người dùng kiểm tra và bấm Xác nhận.',
          day: `${d}/${m}/${y}`,
          amount: `${soTien.toLocaleString('vi-VN').replace(/,/g, '.')}đ`,
          mode: cach === 'dat_lai' ? 'đặt lại tổng của ngày' : 'cộng thêm vào ngày',
        },
        pendingDays: [{ ngay, soTien, cach, ...(ghiChu ? { ghiChu } : {}) }],
      };
    }

    case 'tao_ke_hoach': {
      if (!soDuong(a.gia)) throw new LoiCongCu('Thiếu giá món đồ: hãy hỏi người dùng.');
      const tenMon = typeof a.ten === 'string' && a.ten.trim() ? a.ten.trim().slice(0, 60) : 'món đồ';
      const cho = thang_cho_mua(hoSo, a.gia as number);
      if (!cho) {
        return { result: { status: 'khong_kip', note: 'Trong 12 tháng tới chưa có tháng nào mua tiền mặt mà không bị âm.' } };
      }
      const hd = ke_hoach_de_danh(hoSo, tenMon, a.gia as number, cho.thangMua, homNay);
      return {
        result: {
          status: 'cho_nguoi_dung_dong_y',
          buyAtEndOfMonth: cho.thangMua,
          verdict: NHAN_KET_LUAN[cho.verdict],
          monthlySaving: hd.plan?.monthly_saving,
          reminders: hd.reminders.length,
        },
        proposedAction: { ...hd, tieuDe: `Kế hoạch để dành mua ${tenMon}` },
      };
    }

    case 'tao_nhac_no': {
      if (!soNguyen(a.ngay_tra, 1, 31)) throw new LoiCongCu('Thiếu ngày trả nợ trong tháng: hãy hỏi người dùng.');
      const reminders = nhac_no(hoSo, homNay, a.ngay_tra as number);
      if (reminders.length === 0) return { result: { status: 'khong_co_no', note: 'Người dùng chưa có khoản nợ nào.' } };
      return {
        result: { status: 'cho_nguoi_dung_dong_y', reminders: reminders.length },
        proposedAction: { type: 'installment', plan: null, reminders, tieuDe: 'Lịch nhắc hạn trả nợ' },
      };
    }
  }
  throw new LoiCongCu(`Không có công cụ ${ten}`);
}

export const HO_SO_TRONG: HoSo = { soDuDau: 0, khoan: [], no: [] };

/** Đổi hồ sơ (ví dụ dữ liệu mẫu của Linh) ra các dòng để nạp vào bảng cashflows và debts. */
export function dong_tu_ho_so(hoSo: HoSo) {
  return {
    cashflows: hoSo.khoan.map((k) => ({
      type: k.type,
      name: k.name,
      amount: k.amount,
      start_month: k.startMonth ?? 1,
      end_month: k.endMonth ?? null,
    })),
    debts: hoSo.no.map((n) => ({
      name: n.name,
      monthly_payment: n.monthlyPayment,
      months_left: n.monthsLeft,
      due_day: n.dueDay ?? null,
    })),
  };
}
