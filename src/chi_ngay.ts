// Chi sinh hoạt tính từ chi tiêu thật theo ngày.
// - Ngày đã qua có nhập: dùng số thật. Ngày đã qua không nhập và các ngày tới: dùng mức ước tính.
// - Mức ước tính lấy theo thứ tự: mức người dùng tự khai (khoản "living" hằng tháng) → trung bình các ngày đã nhập
//   (cần ít nhất SO_NGAY_TOI_THIEU ngày) → không có thì "Cần thêm dữ liệu" (không dự báo, hỏi người dùng).
// - Hôm nay chưa hết ngày: tính số lớn hơn giữa số đã nhập và mức ước tính.
// Code ở đây không thêm gì vào dữ liệu người dùng: chỉ dựng một hồ sơ để tính, hồ sơ gốc giữ nguyên.
import { SO_THANG, thang_that } from './thang';
import { type ChiNgay, type HoSo, type Khoan, du_bao, noTrongThang } from './tinh_toan';

export const SO_NGAY_TOI_THIEU = 3;
/** Trung bình lấy các ngày đã nhập trong chừng này ngày gần nhất (tính cả hôm nay). */
export const SO_NGAY_LAY_TRUNG_BINH = 60;
export const TEN_THUC_TE = 'Chi sinh hoạt đã nhập (số thật)';
export const TEN_UOC_TINH = 'Chi sinh hoạt ước tính';

export type NguonUocTinh = 'tu_khai' | 'trung_binh';
export const NHAN_NGUON: Record<NguonUocTinh, string> = { tu_khai: 'mức bạn tự khai', trung_binh: 'trung bình các ngày đã nhập' };

const hai = (n: number) => String(n).padStart(2, '0');

/** Ngày theo giờ máy đang chạy, dạng "2026-12-03". */
export const ngay_iso = (d: Date) => `${d.getFullYear()}-${hai(d.getMonth() + 1)}-${hai(d.getDate())}`;

/** "2026-12-03" → "3/12". */
export const ngay_ngan = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${d}/${m}`;
};

export const NGAY_HOP_LE = /^\d{4}-\d{2}-\d{2}$/;

/** Ngày cách homNay `truoc` ngày (0 = hôm nay, 1 = hôm qua). */
export const ngay_truoc = (homNay: Date, truoc: number) =>
  ngay_iso(new Date(homNay.getFullYear(), homNay.getMonth(), homNay.getDate() - truoc));

/** Số ngày của tháng thứ `thang` trong dự báo (1 = tháng này). */
export const so_ngay_thang = (thang: number, homNay: Date) => new Date(homNay.getFullYear(), homNay.getMonth() + thang, 0).getDate();

const ngay_cua_thang_nay = (homNay: Date, d: number) => ngay_iso(new Date(homNay.getFullYear(), homNay.getMonth(), d));

/** Tổng mỗi ngày (gộp nếu trùng ngày). */
function bang_ngay(chiNgay: ChiNgay[] | undefined): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of chiNgay ?? []) m.set(c.ngay, (m.get(c.ngay) ?? 0) + c.soTien);
  return m;
}

/** Chi sinh hoạt tự khai của tháng `thang` (số dương), 0 nếu không khai. */
const tu_khai_thang = (hoSo: HoSo, thang: number) =>
  -hoSo.khoan
    .filter((k) => k.type === 'living' && !k.thucTe && thang >= (k.startMonth ?? 1) && thang <= (k.endMonth ?? Infinity))
    .reduce((s, k) => s + k.amount, 0);

export const co_tu_khai = (hoSo: HoSo) => hoSo.khoan.some((k) => k.type === 'living' && k.amount < 0 && !k.thucTe);

/** Trung bình các ngày đã nhập trong SO_NGAY_LAY_TRUNG_BINH ngày gần nhất; null nếu chưa đủ SO_NGAY_TOI_THIEU ngày. */
export function trung_binh_ngay(chiNgay: ChiNgay[] | undefined, homNay: Date): { moiNgay: number | null; soNgay: number } {
  const tu = ngay_truoc(homNay, SO_NGAY_LAY_TRUNG_BINH - 1);
  const den = ngay_iso(homNay);
  const cac = [...bang_ngay(chiNgay)].filter(([n]) => n >= tu && n <= den);
  if (cac.length < SO_NGAY_TOI_THIEU) return { moiNgay: null, soNgay: cac.length };
  return { moiNgay: cac.reduce((s, [, v]) => s + v, 0) / cac.length, soNgay: cac.length };
}

export type UocTinh = {
  nguon: NguonUocTinh;
  /** Mức ước tính mỗi ngày của tháng thứ `thang`. */
  moiNgay: (thang: number) => number;
};

/** Mức ước tính theo thứ tự ưu tiên; null = cần thêm dữ liệu. */
export function uoc_tinh(hoSo: HoSo, homNay: Date): UocTinh | null {
  if (co_tu_khai(hoSo)) return { nguon: 'tu_khai', moiNgay: (t) => tu_khai_thang(hoSo, t) / so_ngay_thang(t, homNay) };
  const tb = trung_binh_ngay(hoSo.chiNgay, homNay).moiNgay;
  if (tb === null) return null;
  return { nguon: 'trung_binh', moiNgay: () => tb };
}

export type ThangNay = {
  /** Tổng các ngày đã nhập thật trong tháng này (tới hôm nay). */
  thucTe: number;
  /** Phần ước tính của tháng này (ngày đã qua không nhập, phần còn lại của hôm nay, các ngày tới). */
  uocTinh: number;
  soNgayDaNhap: number;
  /** Ngày đã qua (trước hôm nay) mà không nhập. */
  soNgayQuenNhap: number;
  soNgay: number;
};

/** Chia chi sinh hoạt tháng này thành phần thật và phần ước tính, với mức ước tính `moiNgay` (đồng/ngày). */
export function tach_thang_nay(chiNgay: ChiNgay[] | undefined, homNay: Date, moiNgay: number): ThangNay {
  const bang = bang_ngay(chiNgay);
  const soNgay = so_ngay_thang(1, homNay);
  const homNaySo = homNay.getDate();
  let thucTe = 0;
  let uocTinh = 0;
  let soNgayDaNhap = 0;
  let soNgayQuenNhap = 0;
  for (let d = 1; d <= soNgay; d++) {
    const v = bang.get(ngay_cua_thang_nay(homNay, d));
    if (d < homNaySo) {
      if (v !== undefined) {
        thucTe += v;
        soNgayDaNhap++;
      } else {
        uocTinh += moiNgay;
        soNgayQuenNhap++;
      }
    } else if (d === homNaySo) {
      if (v !== undefined) {
        thucTe += v;
        soNgayDaNhap++;
      }
      // Hôm nay chưa hết: ít nhất là mức ước tính.
      uocTinh += Math.max(0, moiNgay - (v ?? 0));
    } else {
      uocTinh += moiNgay;
    }
  }
  return { thucTe: Math.round(thucTe), uocTinh: Math.round(uocTinh), soNgayDaNhap, soNgayQuenNhap, soNgay };
}

/**
 * Dựng hồ sơ để dự báo: bỏ khoản sinh hoạt tự khai, thay bằng chi sinh hoạt từng tháng (tháng này = thật + ước tính,
 * các tháng sau = ước tính). `moiNgay(thang)` là mức mỗi ngày dùng cho phần ước tính.
 */
function dung_ho_so(hoSo: HoSo, homNay: Date, moiNgay: (thang: number) => number, giuTenTuKhai: boolean): { hoSo: HoSo; thangNay: ThangNay } {
  const khac = hoSo.khoan.filter((k) => k.type !== 'living');
  const thangNay = tach_thang_nay(hoSo.chiNgay, homNay, moiNgay(1));
  const sinhHoat: Khoan[] = [];
  if (thangNay.thucTe > 0) sinhHoat.push({ type: 'living', name: TEN_THUC_TE, amount: -thangNay.thucTe, startMonth: 1, endMonth: 1, thucTe: true });
  if (thangNay.uocTinh > 0) sinhHoat.push({ type: 'living', name: TEN_UOC_TINH, amount: -thangNay.uocTinh, startMonth: 1, endMonth: 1 });
  if (giuTenTuKhai) {
    // Tháng 2 trở đi: giữ nguyên các khoản tự khai (tên, số tiền), chỉ bỏ tháng 1 vì đã tính ở trên.
    for (const k of hoSo.khoan) {
      if (k.type !== 'living' || k.thucTe || (k.endMonth ?? Infinity) < 2) continue;
      sinhHoat.push({ ...k, id: undefined, startMonth: Math.max(2, k.startMonth ?? 1) });
    }
  } else {
    for (let t = 2; t <= SO_THANG; t++) {
      const so = Math.round(moiNgay(t) * so_ngay_thang(t, homNay));
      if (so > 0) sinhHoat.push({ type: 'living', name: TEN_UOC_TINH, amount: -so, startMonth: t, endMonth: t });
    }
  }
  return { hoSo: { soDuDau: hoSo.soDuDau, khoan: [...khac, ...sinhHoat], no: hoSo.no }, thangNay };
}

export type KetQuaTinh = {
  /** Hồ sơ để dự báo và tính sức khỏe tài chính (không có chiNgay). */
  hoSo: HoSo;
  /** null: chưa có mức ước tính (không tự khai, chưa đủ 3 ngày) → "Cần thêm dữ liệu". */
  nguon: NguonUocTinh | null;
  /** Mức ước tính mỗi ngày của tháng này. */
  uocTinhNgay: number | null;
  trungBinh: { moiNgay: number | null; soNgay: number };
  thangNay: ThangNay | null;
};

/** Hồ sơ gốc (khoản, nợ, chi tiêu theo ngày) → hồ sơ để tính. Không sửa hồ sơ gốc. */
export function ho_so_tinh(goc: HoSo, homNay: Date): KetQuaTinh {
  const trungBinh = trung_binh_ngay(goc.chiNgay, homNay);
  const ut = uoc_tinh(goc, homNay);
  if (!ut) {
    // Không có mức ước tính: không dựng chi sinh hoạt, để phan_thieu báo "sinh_hoat" (Cần thêm dữ liệu).
    return { hoSo: { soDuDau: goc.soDuDau, khoan: goc.khoan.filter((k) => k.type !== 'living'), no: goc.no }, nguon: null, uocTinhNgay: null, trungBinh, thangNay: null };
  }
  const { hoSo, thangNay } = dung_ho_so(goc, homNay, ut.moiNgay, ut.nguon === 'tu_khai');
  return { hoSo, nguon: ut.nguon, uocTinhNgay: ut.moiNgay(1), trungBinh, thangNay };
}

// ---------- Thẻ "Hôm nay bạn còn tiêu được X" ----------

const xuong1000 = (x: number) => Math.max(0, Math.floor(x / 1000) * 1000);

export type CanhBaoTocDo = {
  /** Tốc độ tiêu đang dùng để dự báo (đồng/ngày). */
  tocDo: number;
  nguonTocDo: 'trung_binh' | 'uoc_tinh';
  /** Tháng đầu tiên thiếu tiền (1 = tháng này). */
  thang: number;
  /** Số thiếu cộng dồn tới cuối tháng đó. */
  thieu: number;
  /** Tháng đó có khoản trả nợ: thiếu tức là không đủ trả nợ. */
  traNo: number;
  /** Chi sinh hoạt mỗi ngày tối đa để không tháng nào thiếu; null nếu ngừng chi sinh hoạt vẫn thiếu. */
  mucGiam: number | null;
};

export type HomNay = {
  ngay: string;
  daTieuHomNay: number;
  daNhapHomNay: boolean;
  /** null khi chưa có mức ước tính (Cần thêm dữ liệu). */
  conTieuDuoc: number | null;
  /** Mức mỗi ngày từ nay tới cuối tháng (gồm hôm nay) để không thiếu, làm tròn xuống nghìn. */
  mucMoiNgay: number | null;
  canhBao: CanhBaoTocDo | null;
};

/** Số dư thấp nhất trong 12 tháng nếu phần ước tính (ngày quên nhập, phần còn lại của hôm nay, các ngày tới) tiêu `moiNgay` đồng/ngày. */
export function thap_nhat(goc: HoSo, homNay: Date, moiNgay: number): { thang: number; soDu: number } {
  const { hoSo } = dung_ho_so(goc, homNay, () => moiNgay, false);
  let kq = { thang: 0, soDu: Infinity };
  for (const t of du_bao(hoSo)) if (t.balance < kq.soDu) kq = { thang: t.month, soDu: t.balance };
  return kq;
}

/** Mức mỗi ngày lớn nhất (bội số 1.000, không quá `tran`) để không tháng nào âm; null nếu 0đ/ngày vẫn âm. */
function muc_an_toan(goc: HoSo, homNay: Date, tran: number): number | null {
  if (thap_nhat(goc, homNay, 0).soDu < 0) return null;
  let lo = 0;
  let hi = Math.floor(Math.max(0, tran) / 1000);
  while (lo < hi) {
    const giua = Math.ceil((lo + hi) / 2);
    if (thap_nhat(goc, homNay, giua * 1000).soDu >= 0) lo = giua;
    else hi = giua - 1;
  }
  return lo * 1000;
}

/**
 * "Hôm nay bạn còn tiêu được X": ngân sách sinh hoạt tháng này (thu − chi cố định − chi một lần − trả nợ của tháng này)
 * trừ phần đã tiêu các ngày trước (ngày không nhập tính theo mức ước tính), chia đều cho các ngày còn lại, và không vượt mức
 * mà cả 12 tháng không tháng nào thiếu; trừ tiếp số đã tiêu hôm nay.
 * Cảnh báo khi tiêu theo tốc độ hiện tại (trung bình các ngày đã nhập; chưa đủ 3 ngày thì mức ước tính) làm một tháng thiếu tiền.
 */
export function hom_nay(goc: HoSo, homNay: Date): HomNay {
  const ngay = ngay_iso(homNay);
  const bang = bang_ngay(goc.chiNgay);
  const daTieuHomNay = bang.get(ngay) ?? 0;
  const daNhapHomNay = bang.has(ngay);
  const ut = uoc_tinh(goc, homNay);
  if (!ut) return { ngay, daTieuHomNay, daNhapHomNay, conTieuDuoc: null, mucMoiNgay: null, canhBao: null };

  const uoc1 = ut.moiNgay(1);
  const khac = goc.khoan.filter((k) => k.type !== 'living' && 1 >= (k.startMonth ?? 1) && 1 <= (k.endMonth ?? Infinity));
  const nganSach = khac.reduce((s, k) => s + k.amount, 0) - goc.no.reduce((s, n) => s + noTrongThang(n, 1), 0);
  let daTieuTruoc = 0;
  for (let d = 1; d < homNay.getDate(); d++) daTieuTruoc += bang.get(ngay_cua_thang_nay(homNay, d)) ?? uoc1;
  const soNgayConLai = so_ngay_thang(1, homNay) - homNay.getDate() + 1;
  const mucThang = (nganSach - daTieuTruoc) / soNgayConLai;
  const anToan = muc_an_toan(goc, homNay, mucThang);
  const mucMoiNgay = xuong1000(Math.min(mucThang, anToan ?? 0));

  const tb = trung_binh_ngay(goc.chiNgay, homNay).moiNgay;
  const tocDo = tb ?? uoc1;
  const thap = thap_nhat(goc, homNay, tocDo);
  let canhBao: CanhBaoTocDo | null = null;
  if (thap.soDu < 0) {
    const thieuTai = du_bao(dung_ho_so(goc, homNay, () => tocDo, false).hoSo).find((t) => t.balance < 0);
    const thang = thieuTai?.month ?? thap.thang;
    canhBao = {
      tocDo: Math.round(tocDo),
      nguonTocDo: tb !== null ? 'trung_binh' : 'uoc_tinh',
      thang,
      thieu: Math.round(-(thieuTai?.balance ?? thap.soDu)),
      traNo: goc.no.reduce((s, n) => s + noTrongThang(n, thang), 0),
      mucGiam: muc_an_toan(goc, homNay, tocDo),
    };
  }
  return { ngay, daTieuHomNay, daNhapHomNay, conTieuDuoc: Math.max(0, mucMoiNgay - daTieuHomNay), mucMoiNgay, canhBao };
}

/** Các ngày gần đây để xem / sửa: ngày có nhập (số thật) và ngày chưa nhập (ước tính). Mới nhất trước. */
export function cac_ngay_gan_day(goc: HoSo, homNay: Date, soNgay = 14): { ngay: string; soTien: number | null; uocTinh: number | null }[] {
  const bang = bang_ngay(goc.chiNgay);
  const ut = uoc_tinh(goc, homNay);
  // Ngày thuộc tháng trước cũng hiện mức ước tính của tháng này (dự báo không có tháng trước).
  const uoc = ut ? Math.round(ut.moiNgay(1)) : null;
  return Array.from({ length: soNgay }, (_, i) => {
    const ngay = ngay_truoc(homNay, i);
    return { ngay, soTien: bang.get(ngay) ?? null, uocTinh: uoc };
  });
}

/** Thẻ xác nhận chi tiêu: ngày đó đã nhập bao nhiêu (null nếu chưa) và tổng sau khi lưu. */
export function tong_sau_khi_luu(goc: HoSo, cho: { ngay: string; soTien: number; cach: 'cong_them' | 'dat_lai' }): { truoc: number | null; sau: number } {
  const truoc = bang_ngay(goc.chiNgay).get(cho.ngay) ?? null;
  return { truoc, sau: cho.cach === 'cong_them' ? (truoc ?? 0) + cho.soTien : cho.soTien };
}

const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN').replace(/,/g, '.')}đ`;

/** Câu cảnh báo tốc độ tiêu (không có số âm; tháng ghi tháng thật). */
export function cau_canh_bao(cb: CanhBaoTocDo, homNay: Date): string {
  const tocDo = `${vnd(cb.tocDo)}/ngày (${cb.nguonTocDo === 'trung_binh' ? 'trung bình các ngày bạn đã nhập' : 'mức ước tính'})`;
  const thang = thang_that(cb.thang, homNay);
  const thieu = cb.traNo > 0 ? `thiếu ${vnd(cb.thieu)}, không đủ trả nợ ${vnd(cb.traNo)} của tháng đó` : `thiếu ${vnd(cb.thieu)}`;
  const viec =
    cb.mucGiam === null
      ? 'Kể cả không chi sinh hoạt vẫn thiếu: cần tăng thu, xin giãn kỳ trả nợ hoặc hoãn khoản mua.'
      : `Giảm chi sinh hoạt xuống ${vnd(cb.mucGiam)}/ngày thì không tháng nào thiếu.`;
  return `Tiêu theo tốc độ ${tocDo} thì ${thang} sẽ ${thieu}. ${viec}`;
}
