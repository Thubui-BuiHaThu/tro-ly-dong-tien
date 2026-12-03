// Phần tính toán của MeMe FinGuard: TypeScript thuần, không phụ thuộc React hay Expo.
// Quy tắc lấy từ plan.pdf (mục "Quy tắc tính" và "Tâm trạng tài chính"); các ngưỡng là giả định của đội.
// Tháng đánh số từ 1 (tháng 1 của dự báo = tháng này); hiển thị bằng tháng thật qua src/thang.ts.
import { SO_THANG, thang_that } from './thang';

export { GHI_CHU_DU_BAO_XA } from './thang';

export type LoaiKhoan = 'income' | 'fixed' | 'living' | 'one_off';

/** Một dòng thu/chi. amount có dấu: dương là tiền vào, âm là tiền ra (giống bảng trong plan). */
export type Khoan = {
  /** id dòng trong database (có khi đọc từ Supabase), dùng để sửa / xóa. */
  id?: number;
  type: LoaiKhoan;
  name: string;
  amount: number;
  /** Tháng bắt đầu, mặc định 1. */
  startMonth?: number;
  /** Tháng kết thúc (tính cả tháng đó), mặc định không có hạn. */
  endMonth?: number;
  /** Chi sinh hoạt người dùng đã nhập thật theo ngày (không cộng biên an toàn 15% ở trường hợp xấu). */
  thucTe?: boolean;
};

/** Tổng chi sinh hoạt người dùng tự nhập cho một ngày. ngay dạng "2026-12-03" (giờ máy người dùng). */
export type ChiNgay = { ngay: string; soTien: number };

/** Một khoản nợ trả theo tháng. monthlyPayment là số dương. */
export type No = {
  /** id dòng trong database (có khi đọc từ Supabase), dùng để sửa / xóa. */
  id?: number;
  name: string;
  monthlyPayment: number;
  monthsLeft: number;
  /** Tháng trả kỳ đầu, mặc định 1. */
  startMonth?: number;
  /** Ngày đến hạn trong tháng, nếu người dùng đã nhập. */
  dueDay?: number;
};

export type HoSo = {
  soDuDau: number;
  khoan: Khoan[];
  no: No[];
  /** Chi tiêu thật theo ngày (chỉ có ở hồ sơ gốc đọc từ Supabase; hồ sơ để dự báo đã đổi thành khoản sinh hoạt từng tháng). */
  chiNgay?: ChiNgay[];
};

/** Dự báo 12 tháng (trước đây 6). */
export const SO_THANG_DU_BAO = SO_THANG;

const coHieuLuc = (thang: number, tu = 1, den = Infinity) => thang >= tu && thang <= den;

export function noTrongThang(n: No, thang: number): number {
  const tu = n.startMonth ?? 1;
  return coHieuLuc(thang, tu, tu + n.monthsLeft - 1) ? n.monthlyPayment : 0;
}

function tongTheoLoai(hoSo: HoSo, thang: number, loai: LoaiKhoan): number {
  let tong = 0;
  for (const k of hoSo.khoan) {
    if (k.type === loai && coHieuLuc(thang, k.startMonth, k.endMonth)) tong += k.amount;
  }
  return tong;
}

function tongNo(hoSo: HoSo, thang: number): number {
  return hoSo.no.reduce((s, n) => s + noTrongThang(n, thang), 0);
}

// ---------- du_bao: số dư 12 tháng ----------

export type ThangDuBao = {
  month: number;
  /** Tổng tiền vào trong tháng. */
  income: number;
  /** Tổng tiền ra trong tháng (chi + trả nợ), số dương. */
  outflow: number;
  /** Số dư cuối tháng. */
  balance: number;
};

// ---------- Dữ liệu tối thiểu và biên an toàn ----------

export type PhanThieu = 'thu_nhap' | 'sinh_hoat';
export const NHAN_PHAN_THIEU: Record<PhanThieu, string> = {
  thu_nhap: 'thu nhập hằng tháng',
  sinh_hoat: 'mức chi sinh hoạt ước tính (hoặc chi tiêu của ít nhất 3 ngày)',
};

/**
 * Phần còn thiếu để dự báo và tính sức khỏe tài chính: cần thu nhập và chi sinh hoạt. Gọi với hồ sơ ĐỂ TÍNH (ho_so_tinh):
 * ở đó chi sinh hoạt chỉ có khi đã có mức ước tính (tự khai, hoặc trung bình từ 3 ngày đã nhập).
 */
export function phan_thieu(hoSo: HoSo): PhanThieu[] {
  const ra: PhanThieu[] = [];
  if (!hoSo.khoan.some((k) => k.type === 'income' && k.amount > 0)) ra.push('thu_nhap');
  if (!hoSo.khoan.some((k) => k.type === 'living' && k.amount < 0)) ra.push('sinh_hoat');
  return ra;
}

/** Biên an toàn: trường hợp xấu cộng thêm 15% vào chi sinh hoạt. Đây là giả định của đội. */
export const BIEN_AN_TOAN = 0.15;
export const GHI_CHU_BIEN_AN_TOAN = 'Trường hợp xấu cộng thêm 15% vào chi sinh hoạt làm biên an toàn (giả định của đội).';
export const GHI_CHU_THAM_KHAO = 'Thông tin tham khảo, không phải tư vấn tài chính.';

/** Hồ sơ trường hợp xấu: chi sinh hoạt ƯỚC TÍNH tăng thêm BIEN_AN_TOAN (số đã chi thật thì giữ nguyên). */
export function ho_so_xau(hoSo: HoSo): HoSo {
  return {
    ...hoSo,
    khoan: hoSo.khoan.map((k) => (k.type === 'living' && !k.thucTe ? { ...k, amount: k.amount * (1 + BIEN_AN_TOAN) } : k)),
  };
}

export function du_bao(hoSo: HoSo, soThang = SO_THANG_DU_BAO): ThangDuBao[] {
  const ketQua: ThangDuBao[] = [];
  let soDu = hoSo.soDuDau;
  for (let thang = 1; thang <= soThang; thang++) {
    let vao = 0;
    let ra = 0;
    for (const k of hoSo.khoan) {
      if (!coHieuLuc(thang, k.startMonth, k.endMonth)) continue;
      if (k.amount >= 0) vao += k.amount;
      else ra -= k.amount;
    }
    ra += tongNo(hoSo, thang);
    soDu += vao - ra;
    ketQua.push({ month: thang, income: vao, outflow: ra, balance: soDu });
  }
  return ketQua;
}

/**
 * Số dư âm hiển thị "Thiếu X (cộng dồn Y)": X là phần thiếu của riêng tháng đó (chi vượt thu = số dư giảm),
 * Y là tổng thiếu tới cuối tháng. Không âm thì null. `truoc` là số dư cuối tháng trước (tháng đầu: số dư đầu kỳ).
 */
export function thieu_cong_don(soDu: number, truoc: number): { thieuThang: number; congDon: number } | null {
  if (soDu >= 0) return null;
  // Phần thiếu mới của tháng này (tháng trước còn dương thì chỉ tính phần xuống dưới 0).
  return { thieuThang: Math.min(Math.max(0, truoc - soDu), -soDu), congDon: -soDu };
}

// ---------- tam_trang: chỉ số và 4 mức ----------

export type MucTamTrang = 'comfortable' | 'ok' | 'tight' | 'alert';

export const TAM_TRANG: Record<MucTamTrang, { emoji: string; nhan: string; tu: number }> = {
  comfortable: { emoji: '☀️', nhan: 'Thoải mái', tu: 1.3 },
  ok: { emoji: '🌤', nhan: 'Ổn', tu: 1.1 },
  tight: { emoji: '🌧', nhan: 'Căng', tu: 0.9 },
  alert: { emoji: '⛈️', nhan: 'Báo động', tu: -Infinity },
};

// Sai số dấu phẩy động: 3,85 ÷ 3,5 cho 1,0999999… nhưng phải được tính là 1,1.
const EPS = 1e-9;

export function xep_muc(chiSo: number): MucTamTrang {
  if (chiSo >= 1.3 - EPS) return 'comfortable';
  if (chiSo >= 1.1 - EPS) return 'ok';
  if (chiSo >= 0.9 - EPS) return 'tight';
  return 'alert';
}

export type ThangTamTrang = {
  month: number;
  /** Mức sống phù hợp mỗi ngày = (thu − chi cố định − trả nợ) ÷ 30. */
  mucPhuHopNgay: number;
  /** Mức sinh hoạt đang định tiêu mỗi ngày = sinh hoạt ÷ 30. */
  mucDinhTieuNgay: number;
  /** Chỉ số = mức phù hợp ÷ mức định tiêu. null khi chưa có chi sinh hoạt (mẫu số bằng 0): "chưa đủ dữ liệu". */
  chiSo: number | null;
  /** Số tiền thiếu mỗi tháng khi thu không đủ trả chi cố định và nợ (mức phù hợp mỗi ngày âm); 0 nếu không thiếu. */
  thieuThang: number;
  muc: MucTamTrang;
};

/**
 * Tâm trạng tài chính từng tháng. Khoản one_off (mua một lần) không tính vào chỉ số,
 * vì chỉ số đo mức sống đều đặn hằng tháng; trả góp thì tính vì là nợ hằng tháng.
 */
export function tam_trang(hoSo: HoSo, soThang = SO_THANG_DU_BAO): ThangTamTrang[] {
  const ketQua: ThangTamTrang[] = [];
  for (let thang = 1; thang <= soThang; thang++) {
    const thu = tongTheoLoai(hoSo, thang, 'income');
    const chiCoDinh = -tongTheoLoai(hoSo, thang, 'fixed');
    const sinhHoat = -tongTheoLoai(hoSo, thang, 'living');
    const traNo = tongNo(hoSo, thang);
    const mucPhuHopNgay = (thu - chiCoDinh - traNo) / 30;
    const mucDinhTieuNgay = sinhHoat / 30;
    // Không chia cho 0: chưa có chi sinh hoạt thì chỉ số là null; mức xếp theo dấu của mức phù hợp.
    const chiSo = mucDinhTieuNgay > 0 ? mucPhuHopNgay / mucDinhTieuNgay : null;
    const muc = chiSo !== null ? xep_muc(chiSo) : mucPhuHopNgay >= 0 ? 'comfortable' : 'alert';
    const thieuThang = Math.max(0, chiCoDinh + traNo - thu);
    ketQua.push({ month: thang, mucPhuHopNgay, mucDinhTieuNgay, chiSo, thieuThang, muc });
  }
  return ketQua;
}

// ---------- mo_phong_mua: mua ngay, trả góp, chờ mua ----------

export type PhuongAnMua =
  /** Trả hết bằng tiền mặt ở tháng 1. */
  | { cach: 'mua_ngay' }
  /** Lãi trên gốc ban đầu: mỗi kỳ = giá ÷ số kỳ + giá × lãi tháng. */
  | { cach: 'tra_gop_goc'; soKy: number; laiThang: number; thangBatDau?: number }
  /** Lãi trên dư nợ giảm dần, trả đều: mỗi kỳ = giá × r ÷ (1 − (1 + r)^−n). */
  | { cach: 'tra_gop_du_no'; soKy: number; laiThang: number; thangBatDau?: number }
  /** Để dành rồi trả bằng tiền mặt cuối tháng thangMua. */
  | { cach: 'cho_mua'; thangMua: number }
  /** Trả góp theo đúng các kỳ đã biết (vd. đọc từ quảng cáo, đã gồm phí), có thể kèm khoản trả trước. */
  | { cach: 'tra_gop_theo_ky'; cacKy: number[]; traTruoc?: number; thangBatDau?: number };

export type KetLuan = 'buy' | 'consider' | 'not_yet';

export const NHAN_KET_LUAN: Record<KetLuan, string> = {
  buy: 'Vừa sức',
  consider: 'Căng',
  not_yet: 'Vượt sức',
};

export type KetQuaMua = {
  phuongAn: PhuongAnMua;
  thangMua: number;
  /** Số tiền trả mỗi kỳ (trả góp) hoặc trả một lần (tiền mặt). */
  moiKy: number;
  soKy: number;
  tongLai: number;
  /** Số dư cuối tháng, trường hợp thường. */
  balances: number[];
  /** Số dư cuối tháng, trường hợp xấu (chi sinh hoạt +15%). */
  balancesXau: number[];
  /** Tâm trạng từng tháng sau khi mua. */
  moods: MucTamTrang[];
  verdict: KetLuan;
};

export const NGUONG_AN_TOAN = 1_000_000;

export function tien_moi_ky_goc(gia: number, soKy: number, laiThang: number): number {
  return gia / soKy + gia * laiThang;
}

export function tien_moi_ky_du_no(gia: number, soKy: number, laiThang: number): number {
  if (laiThang === 0) return gia / soKy;
  return (gia * laiThang) / (1 - Math.pow(1 + laiThang, -soKy));
}

/**
 * Kết luận:
 * - Vượt sức: trường hợp thường có tháng số dư âm.
 * - Vừa sức (tốt nhất): từ tháng mua trở đi luôn còn ít nhất 1 triệu VÀ trường hợp xấu (chi sinh hoạt +15%) không tháng nào âm.
 * - Căng: các trường hợp còn lại.
 */
export function ket_luan(balances: number[], thangMua: number, balancesXau: number[] = balances): KetLuan {
  if (balances.some((b) => b < 0)) return 'not_yet';
  const tuThangMua = balances.slice(thangMua - 1);
  return tuThangMua.every((b) => b >= NGUONG_AN_TOAN) && balancesXau.every((b) => b >= 0) ? 'buy' : 'consider';
}

const tienNgan = (x: number) => `${Math.round(x).toLocaleString('vi-VN').replace(/,/g, '.')}đ`;

/**
 * Lý do của kết luận, do code viết (AI chỉ nhắc lại): tháng thiếu tiền, tháng còn dưới 1 triệu từ tháng mua,
 * hoặc trường hợp xấu (chi sinh hoạt +15%) bị thiếu. Không bao giờ viết số tiền âm.
 */
export function ly_do_ket_luan(balances: number[], thangMua: number, balancesXau: number[] = balances, homNay: Date = new Date()): string {
  const T = (i: number) => thang_that(i + 1, homNay);
  const am = balances.flatMap((b, i) => (b < 0 ? [`${T(i)} (thiếu ${tienNgan(-b)})`] : []));
  if (am.length) return `Tiền không đủ ở ${am.join(', ')}.`;
  const mong = balances.flatMap((b, i) => (i + 1 >= thangMua && b < NGUONG_AN_TOAN ? [`${T(i)} (còn ${tienNgan(b)})`] : []));
  if (mong.length) return `Không thiếu, nhưng cuối ${mong.join(', ')} còn dưới ${tienNgan(NGUONG_AN_TOAN)} để dự phòng.`;
  const xau = balancesXau.flatMap((b, i) => (b < 0 ? [`${T(i)} (thiếu ${tienNgan(-b)})`] : []));
  if (xau.length) return `Trường hợp thường vẫn đủ, nhưng nếu chi sinh hoạt tăng 15% thì thiếu ở ${xau.join(', ')}.`;
  return `Từ tháng mua trở đi, cuối tháng nào cũng còn ít nhất ${tienNgan(NGUONG_AN_TOAN)}, kể cả khi chi sinh hoạt tăng 15%.`;
}

export function mo_phong_mua(
  hoSo: HoSo,
  gia: number,
  phuongAn: PhuongAnMua,
  soThang = SO_THANG_DU_BAO,
): KetQuaMua {
  let them: { khoan?: Khoan; no?: No[] };
  let thangMua: number;
  let moiKy: number;
  let soKy = 1;
  let tongLai = 0;

  switch (phuongAn.cach) {
    case 'mua_ngay':
    case 'cho_mua': {
      thangMua = phuongAn.cach === 'mua_ngay' ? 1 : phuongAn.thangMua;
      moiKy = gia;
      them = {
        khoan: { type: 'one_off', name: 'Mua tiền mặt', amount: -gia, startMonth: thangMua, endMonth: thangMua },
      };
      break;
    }
    case 'tra_gop_goc':
    case 'tra_gop_du_no': {
      thangMua = phuongAn.thangBatDau ?? 1;
      soKy = phuongAn.soKy;
      moiKy =
        phuongAn.cach === 'tra_gop_goc'
          ? tien_moi_ky_goc(gia, soKy, phuongAn.laiThang)
          : tien_moi_ky_du_no(gia, soKy, phuongAn.laiThang);
      tongLai = moiKy * soKy - gia;
      them = { no: [{ name: 'Trả góp', monthlyPayment: moiKy, monthsLeft: soKy, startMonth: thangMua }] };
      break;
    }
    case 'tra_gop_theo_ky': {
      thangMua = phuongAn.thangBatDau ?? 1;
      const batDau = thangMua;
      const traTruoc = phuongAn.traTruoc ?? 0;
      soKy = phuongAn.cacKy.length;
      moiKy = soKy > 0 ? phuongAn.cacKy[0] : 0;
      tongLai = phuongAn.cacKy.reduce((s, p) => s + p, 0) + traTruoc - gia;
      them = {
        // Mỗi kỳ là một khoản nợ 1 tháng, nên các kỳ không cần bằng nhau.
        no: phuongAn.cacKy.map((p, i) => ({
          name: `Trả góp kỳ ${i + 1}`,
          monthlyPayment: p,
          monthsLeft: 1,
          startMonth: batDau + i,
        })),
        khoan:
          traTruoc > 0
            ? { type: 'one_off', name: 'Trả trước', amount: -traTruoc, startMonth: batDau, endMonth: batDau }
            : undefined,
      };
      break;
    }
  }

  const hoSoMoi: HoSo = {
    soDuDau: hoSo.soDuDau,
    khoan: them.khoan ? [...hoSo.khoan, them.khoan] : hoSo.khoan,
    no: them.no ? [...hoSo.no, ...them.no] : hoSo.no,
  };
  const balances = du_bao(hoSoMoi, soThang).map((t) => t.balance);
  const balancesXau = du_bao(ho_so_xau(hoSoMoi), soThang).map((t) => t.balance);
  const moods = tam_trang(hoSoMoi, soThang).map((t) => t.muc);
  return { phuongAn, thangMua, moiKy, soKy, tongLai, balances, balancesXau, moods, verdict: ket_luan(balances, thangMua, balancesXau) };
}

// ---------- lai_that: lãi thật của ưu đãi ----------

/** Giá trị hiện tại của các kỳ trả (kỳ k trả cuối tháng k) với lãi tháng r. */
function giaTriHienTai(cacKy: number[], r: number): number {
  return cacKy.reduce((s, p, i) => s + p / Math.pow(1 + r, i + 1), 0);
}

/**
 * Tìm lãi tháng r sao cho giá = Σ kỳ trả_k ÷ (1 + r)^k bằng chia đôi, rồi lãi năm = r × 12.
 * Giá trị hiện tại giảm dần theo r nên chỉ có một nghiệm trong khoảng tìm.
 */
export function lai_that(gia: number, cacKy: number[]): { laiThang: number; laiNam: number } {
  if (gia <= 0 || cacKy.length === 0) throw new Error('Cần giá mua dương và ít nhất một kỳ trả');
  const f = (r: number) => giaTriHienTai(cacKy, r) - gia;

  let thap = -0.99;
  let cao = 1;
  while (f(cao) > 0) {
    cao *= 2;
    if (cao > 1e6) throw new Error('Không tìm được lãi: tổng trả quá lớn so với giá');
  }
  if (f(thap) < 0) throw new Error('Không tìm được lãi: tổng trả quá nhỏ so với giá');

  for (let i = 0; i < 200 && cao - thap > 1e-12; i++) {
    const giua = (thap + cao) / 2;
    if (f(giua) > 0) thap = giua;
    else cao = giua;
  }
  const laiThang = (thap + cao) / 2;
  return { laiThang, laiNam: laiThang * 12 };
}
