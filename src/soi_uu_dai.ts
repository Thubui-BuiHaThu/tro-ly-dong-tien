// Soi ưu đãi: phần code thuần sau khi AI đã đọc quảng cáo và người dùng đã xác nhận số.
// AI chỉ đọc; mọi con số (kỳ trả, lãi thật, số dư, kết luận) đều tính ở đây.
import { kiem_tra_gia_danh } from './gia_danh';
import { link_dang_ngo } from './link';
import {
  type HoSo,
  type KetQuaMua,
  type ThangTamTrang,
  NGUONG_AN_TOAN,
  SO_THANG_DU_BAO,
  du_bao,
  lai_that,
  mo_phong_mua,
  tam_trang,
  tien_moi_ky_du_no,
  tien_moi_ky_goc,
} from './tinh_toan';

export type CachTinhLai = 'none' | 'flat' | 'reducing';

/** Các số đọc được từ quảng cáo, người dùng sửa được trên thẻ xác nhận. */
export type UuDai = {
  product: string;
  price: number;
  months: number;
  /** Lãi theo tháng, dạng phân số (3% → 0.03). */
  interestRate: number;
  interestBasis: CachTinhLai;
  monthlyFee: number;
  /** Phí phải đóng trước (phí hồ sơ, phí giải ngân…), trừ vào số tiền thực nhận. */
  upfrontFee: number;
  /** Lời hứa trong quảng cáo, ví dụ "lãi 0%", "duyệt 5 phút". */
  promises: string[];
};

export type LoaiDauHieu = 'upfront_fee' | 'asks_password_otp' | 'impersonation' | 'too_good_promise' | 'strange_link' | 'other';
export const CAC_LOAI_DAU_HIEU: LoaiDauHieu[] = ['upfront_fee', 'asks_password_otp', 'impersonation', 'too_good_promise', 'strange_link', 'other'];

export type DauHieu = { kind: LoaiDauHieu; detail: string };

export const NHAN_DAU_HIEU: Record<LoaiDauHieu, string> = {
  upfront_fee: 'Đòi đóng phí trước khi giải ngân',
  asks_password_otp: 'Hỏi mật khẩu hoặc mã OTP',
  impersonation: 'Giả danh ngân hàng hoặc tổ chức',
  too_good_promise: 'Hứa duyệt chắc chắn, không thẩm định',
  strange_link: 'Có đường link lạ',
  other: 'Dấu hiệu khác',
};

/** Các kỳ trả mỗi tháng, đã gồm phí hằng tháng. */
export function cac_ky_tra(u: UuDai): number[] {
  const goc =
    u.interestBasis === 'flat'
      ? tien_moi_ky_goc(u.price, u.months, u.interestRate)
      : u.interestBasis === 'reducing'
        ? tien_moi_ky_du_no(u.price, u.months, u.interestRate)
        : u.price / u.months;
  return Array.from({ length: u.months }, () => goc + u.monthlyFee);
}

/**
 * Số đọc từ quảng cáo trước khi người dùng xác nhận: lãi và phí có thể CHƯA RÕ (null) khi quảng cáo không ghi.
 * Không bao giờ coi lãi hay phí không được nêu là 0.
 */
export type UuDaiNhap = Omit<UuDai, 'interestRate' | 'monthlyFee' | 'upfrontFee'> & {
  interestRate: number | null;
  monthlyFee: number | null;
  upfrontFee: number | null;
};

export const CHUA_RO_LAI = 'Chưa rõ lãi suất, quảng cáo không ghi';

/** Đã đủ số (lãi và phí đều đã biết) để tính. */
export const du_so = (u: UuDaiNhap): u is UuDai => u.interestRate !== null && u.monthlyFee !== null && u.upfrontFee !== null;

/** Quảng cáo ghi rõ lãi 0% ("lãi 0%", "lãi suất 0%", "trả góp 0%", "không lãi", "miễn lãi"). */
export function ghi_ro_lai_0(chu: string): boolean {
  return /lai(?: suat)?\s*(?:chi\s*|la\s*|uu dai\s*)?0(?:[.,]0+)?\s*(?:%|phan tram)|0\s*%\s*lai|tra gop\s*0\s*%|khong (?:tinh )?lai|mien lai|0 dong lai|interest[- ]free/.test(bo_dau(chu));
}

/** Người dùng có nói số kỳ này không ("6 tháng", "12 kỳ", "1 năm", "x12"): để AI không tự đoán số kỳ. */
export function co_noi_so_ky(chu: string, soKy: number): boolean {
  const s = bo_dau(chu);
  const theoThang = new RegExp(String.raw`(^|[^\d.,])${soKy}\s*(thang|ky|thg|th\b|t\b)|\bx\s*${soKy}\b`);
  if (theoThang.test(s)) return true;
  if (soKy % 12 === 0) return new RegExp(String.raw`(^|[^\d.,])${soKy / 12}\s*nam\b`).test(s) || (soKy === 12 && /\bmot nam\b/.test(s));
  return false;
}

/** Lãi tháng (trên gốc ban đầu) suy từ số tiền trả mỗi tháng quảng cáo ghi; không âm. */
export const lai_tu_tien_thang = (gia: number, soKy: number, moiThang: number, phiThang: number) =>
  Math.max(0, (moiThang - phiThang - gia / soKy) / gia);

export function kiem_tra_uu_dai(u: UuDai | UuDaiNhap): string | null {
  if (u.interestRate === null) return `${CHUA_RO_LAI}. Bạn nhập lãi mỗi tháng hoặc số tiền trả mỗi tháng (hỏi bên bán / bên cho vay nếu chưa biết).`;
  if (u.monthlyFee === null || u.upfrontFee === null) return 'Quảng cáo có nhắc phí nhưng không ghi số tiền. Bạn nhập số phí (hỏi bên bán / bên cho vay nếu chưa biết).';
  if (!(u.price > 0)) return 'Giá mua phải lớn hơn 0.';
  if (!Number.isInteger(u.months) || u.months < 1 || u.months > 60) return 'Số kỳ phải từ 1 đến 60 tháng.';
  if (!(u.interestRate >= 0 && u.interestRate < 1)) return 'Lãi tháng phải từ 0% đến dưới 100%.';
  if (!(u.monthlyFee >= 0) || !(u.upfrontFee >= 0)) return 'Phí không được âm.';
  if (u.upfrontFee >= u.price) return 'Phí trả trước không thể lớn hơn giá.';
  return null;
}

// ---------- Số tiền có trong chữ gốc ----------

const DON_VI: Record<string, number> = {
  tr: 1_000_000, trieu: 1_000_000, cu: 1_000_000,
  k: 1_000, nghin: 1_000, ngan: 1_000,
};

/**
 * Mọi số tiền viết trong chữ: "6tr", "1tr5", "1,5 triệu", "80k", "2 củ", "1.080.000đ".
 * Dùng để kiểm tra một con số AI trả về có thật trong quảng cáo hay không.
 */
export function cac_so_tien(chu: string): number[] {
  const s = bo_dau(chu);
  const ra: number[] = [];
  const re = /(\d+(?:[.,]\d+)*)\s*(trieu|tr|cu|nghin|ngan|k)?(\d{1,3})?(?![\d])/g;
  for (const m of s.matchAll(re)) {
    const [, so, donVi, duoi] = m;
    let gia: number;
    if (donVi) {
      const thap = Number(so.replace(',', '.'));
      // "1tr5" = 1,5 triệu; "1tr08" = 1,08 triệu
      const le = duoi ? Number(`0.${duoi}`) : 0;
      gia = Math.round((thap + le) * DON_VI[donVi]);
    } else if (/^\d{1,3}([.,]\d{3})+$/.test(so)) {
      gia = Number(so.replace(/[.,]/g, ''));
    } else {
      gia = Number(so.replace(',', '.'));
    }
    if (Number.isFinite(gia)) ra.push(gia);
  }
  return ra;
}

/** Số AI nói là "quảng cáo ghi" chỉ được tin khi nó có trong chữ gốc. */
export function co_trong_chu(chu: string, so: number): boolean {
  return so > 0 && cac_so_tien(chu).some((x) => Math.abs(x - so) < 1);
}

// ---------- Dấu hiệu rủi ro do code tìm trong chữ ----------

const bo_dau = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

/**
 * Tìm 3 dấu hiệu trong plan: đòi phí trước khi giải ngân, hỏi mật khẩu hoặc OTP, link lạ (tên miền đáng ngờ, xem link.ts).
 * Chỉ là gợi ý; AI cũng trả dấu hiệu riêng và hai nguồn được gộp lại.
 */
export function soi_dau_hieu(chu: string, benGuiAI = ''): DauHieu[] {
  const s = bo_dau(chu);
  const ra: DauHieu[] = [];

  if (/\b(otp|mat khau|password|ma pin|ma xac (nhan|thuc))\b/.test(s)) {
    ra.push({ kind: 'asks_password_otp', detail: 'Tin nhắn nhắc tới mật khẩu, OTP hoặc mã xác nhận.' });
  }

  // Link chỉ là dấu hiệu khi tên miền đáng ngờ (rút gọn, giả tên, viết gần giống, đuôi hay bị lạm dụng, IP);
  // link Facebook, Shopee, Zalo… của chính quảng cáo không tính.
  const link = link_dang_ngo(chu);
  if (link.length) ra.push({ kind: 'strange_link', detail: link.slice(0, 2).map((l) => l.lyDo).join(' ') });

  const coVay = /giai ngan|khoan vay|vay\b|vay tien/.test(s);
  const phiTruoc =
    /(phi|dong|nop|chuyen khoan|chuyen)[^.!?\n]{0,60}(truoc|de giai ngan|moi giai ngan|kich hoat)/.test(s) ||
    /(truoc khi|de) giai ngan[^.!?\n]{0,40}(phi|dong|nop|chuyen)/.test(s) ||
    // "Hồ sơ đã duyệt. Vui lòng chuyển khoản phí bảo hiểm…": báo duyệt rồi bảo đóng phí cũng là đòi phí trước.
    /(duoc duyet|da duyet|cho giai ngan)[^\n]{0,80}(chuyen khoan|chuyen tien|dong|nop)[^.!?\n]{0,30}phi/.test(s);
  if (coVay && phiTruoc) {
    ra.push({ kind: 'upfront_fee', detail: 'Yêu cầu đóng tiền trước rồi mới giải ngân.' });
  } else if (coVay && /ma qr trong anh: chuyen khoan/.test(s)) {
    // Quảng cáo cho vay mà mã QR (code đọc, doc_qr.ts) là lệnh chuyển tiền: người đi vay bị bảo chuyển tiền trước.
    ra.push({ kind: 'upfront_fee', detail: 'Quảng cáo cho vay mà mã QR lại là lệnh chuyển tiền đi: đây là đòi tiền trước.' });
  }

  // Giả danh: so bên tự xưng gửi (AI ghi lại từ logo / chữ, hoặc code đoán từ chữ) với trang chính thức (gia_danh.ts).
  const gd = kiem_tra_gia_danh(chu, benGuiAI);
  if (gd.giaDanh.length) ra.push({ kind: 'impersonation', detail: gd.giaDanh.slice(0, 2).join(' ') });
  if (gd.huaHen) ra.push({ kind: 'too_good_promise', detail: gd.huaHen });
  return ra;
}

/**
 * Nội dung có nói tới vay tiền / giải ngân / duyệt hồ sơ / nhận tiền không.
 * "Đòi phí trước khi giải ngân" chỉ có nghĩa khi có khoản vay; phí cửa hàng thu khi ký trả góp mua hàng thì không tính.
 */
export function co_ngu_canh_vay(chu: string): boolean {
  return /giai ngan|khoan vay|\bvay\b|duyet (ho so|khoan|vay)|duoc duyet|nhan tien|kich hoat/.test(bo_dau(chu).toLowerCase());
}

export function gop_dau_hieu(...nguon: DauHieu[][]): DauHieu[] {
  const daCo = new Set<LoaiDauHieu>();
  const ra: DauHieu[] = [];
  for (const d of nguon.flat()) {
    if (d.kind !== 'other' && daCo.has(d.kind)) continue;
    daCo.add(d.kind);
    ra.push(d);
  }
  return ra;
}

// ---------- Phân tích trên dòng tiền của người dùng ----------

export type PhanTich = {
  cacKy: number[];
  moiThang: number;
  tongTra: number;
  /** Tổng số tiền phải trả thêm so với giá (lãi + phí). */
  tonThem: number;
  laiThang: number;
  laiNam: number;
  ketQua: KetQuaMua;
  tamTrang: ThangTamTrang[];
  /** Cách khác do code tìm: tháng sớm nhất mua bằng tiền mặt mà không bị âm. */
  choMua: KetQuaMua | null;
};

export function phan_tich(hoSo: HoSo, u: UuDai): PhanTich {
  const cacKy = cac_ky_tra(u);
  const tongTra = cacKy.reduce((s, p) => s + p, 0) + u.upfrontFee;
  const { laiThang, laiNam } = lai_that(u.price - u.upfrontFee, cacKy);
  const ketQua = mo_phong_mua(hoSo, u.price, { cach: 'tra_gop_theo_ky', cacKy, traTruoc: u.upfrontFee });

  // Tâm trạng tính trên hồ sơ đã có khoản trả góp.
  const coTraGop: HoSo = {
    ...hoSo,
    no: [
      ...hoSo.no,
      ...cacKy.map((p, i) => ({ name: `Trả góp kỳ ${i + 1}`, monthlyPayment: p, monthsLeft: 1, startMonth: i + 1 })),
    ],
  };

  return {
    cacKy,
    moiThang: cacKy[0],
    tongTra,
    tonThem: tongTra - u.price,
    laiThang,
    laiNam,
    ketQua,
    tamTrang: tam_trang(coTraGop),
    choMua: thang_cho_mua(hoSo, u.price),
  };
}

/** Tháng sớm nhất (trong 12 tháng dự báo) mua tiền mặt "Vừa sức"; không có thì tháng "Căng" sớm nhất an toàn từ tháng mua; cuối cùng là tháng có biên dày nhất. */
export function thang_cho_mua(hoSo: HoSo, gia: number): KetQuaMua | null {
  const cacThang = Array.from({ length: SO_THANG_DU_BAO }, (_, i) => mo_phong_mua(hoSo, gia, { cach: 'cho_mua', thangMua: i + 1 }));
  const vuaSuc = cacThang.find((k) => k.verdict === 'buy');
  if (vuaSuc) return vuaSuc;
  // Không tháng nào Vừa sức (thường vì trường hợp xấu đã thiếu từ trước, không do món này): chọn tháng SỚM NHẤT mà từ tháng mua
  // trở đi trường hợp thường còn ít nhất 1 triệu và trường hợp xấu không âm.
  const anToanTuThangMua = cacThang.find(
    (k) => k.verdict === 'consider' && k.balances.slice(k.thangMua - 1).every((b) => b >= NGUONG_AN_TOAN) && k.balancesXau.slice(k.thangMua - 1).every((b) => b >= 0),
  );
  if (anToanTuThangMua) return anToanTuThangMua;
  // Không tháng nào Vừa sức: chọn tháng Căng có số dư thấp nhất (từ tháng mua) cao nhất, tức biên dự phòng dày nhất.
  const thapNhat = (k: KetQuaMua) => Math.min(...k.balances.slice(k.thangMua - 1));
  const cang = cacThang.filter((k) => k.verdict === 'consider');
  return cang.length ? cang.reduce((tot, k) => (thapNhat(k) > thapNhat(tot) ? k : tot)) : null;
}

// ---------- Hành động đề xuất (người dùng bấm Đồng ý mới lưu) ----------

export type KeHoach = {
  goal: string;
  target_amount: number;
  monthly_saving: number[];
  buy_month: number;
  start_date: string;
};

export type Nhac = { title: string; due_date: string };

export type HanhDong = {
  type: 'saving_plan' | 'installment';
  plan: KeHoach | null;
  reminders: Nhac[];
};

const iso = (y: number, m0: number, d: number) => {
  const thang = new Date(Date.UTC(y, m0, 1));
  const cuoi = new Date(Date.UTC(thang.getUTCFullYear(), thang.getUTCMonth() + 1, 0)).getUTCDate();
  const ngay = new Date(Date.UTC(thang.getUTCFullYear(), thang.getUTCMonth(), Math.min(d, cuoi)));
  return ngay.toISOString().slice(0, 10);
};

/** Ngày trong tháng thứ `thang` (T1 = tháng của homNay). ngay = 31 nghĩa là cuối tháng. */
export function ngay_cua_thang(homNay: Date, thang: number, ngay: number): string {
  return iso(homNay.getFullYear(), homNay.getMonth() + thang - 1, ngay);
}

const vnd = (n: number) => Math.round(n).toLocaleString('vi-VN') + ' ₫';

/**
 * Để dành theo phần dư mỗi tháng (thu − chi − trả nợ), dồn đến khi đủ giá vào tháng mua.
 * Số dư đầu kỳ được tính vào tháng 1.
 */
export function lich_de_danh(hoSo: HoSo, gia: number, thangMua: number): number[] {
  const bang = du_bao(hoSo);
  let conThieu = gia;
  const ra: number[] = [];
  for (let i = 0; i < thangMua; i++) {
    const du = bang[i].income - bang[i].outflow + (i === 0 ? hoSo.soDuDau : 0);
    const deDanh = Math.max(0, Math.min(du, conThieu));
    ra.push(deDanh);
    conThieu -= deDanh;
  }
  return ra;
}

/**
 * Đề xuất: nếu trả góp "Chưa nên" và có tháng mua tiền mặt ổn hơn thì lập kế hoạch để dành;
 * ngược lại tạo lịch nhắc các kỳ trả góp. Nhắc hạn nợ hiện có chỉ tạo khi biết ngày trả.
 */
export function de_xuat_hanh_dong(
  hoSo: HoSo,
  u: UuDai,
  pt: PhanTich,
  homNay: Date,
  ngayTraNo: number | null,
): HanhDong {
  const ten = u.product || 'món đồ';
  const nhacNo = nhac_no(hoSo, homNay, ngayTraNo);

  if (pt.ketQua.verdict === 'not_yet' && pt.choMua) {
    const kh = ke_hoach_de_danh(hoSo, ten, u.price, pt.choMua.thangMua, homNay);
    return { ...kh, reminders: [...kh.reminders, ...nhacNo].sort((a, b) => a.due_date.localeCompare(b.due_date)) };
  }

  const nhacTraGop = ngayTraNo
    ? pt.cacKy.map((p, i) => ({
        title: `Trả góp ${ten} kỳ ${i + 1}/${pt.cacKy.length}: ${vnd(p)}`,
        due_date: ngay_cua_thang(homNay, i + 1, ngayTraNo),
      }))
    : [];
  return {
    type: 'installment',
    plan: null,
    reminders: [...nhacTraGop, ...nhacNo].sort((a, b) => a.due_date.localeCompare(b.due_date)),
  };
}

/** Nhắc từng kỳ trả của các khoản nợ hiện có; cần biết ngày trả trong tháng. */
export function nhac_no(hoSo: HoSo, homNay: Date, ngayTraNo: number | null): Nhac[] {
  if (!ngayTraNo) return [];
  const ra: Nhac[] = [];
  for (const n of hoSo.no) {
    const tu = n.startMonth ?? 1;
    for (let k = 0; k < n.monthsLeft; k++) {
      ra.push({ title: `Trả ${n.name}: ${vnd(n.monthlyPayment)}`, due_date: ngay_cua_thang(homNay, tu + k, n.dueDay ?? ngayTraNo) });
    }
  }
  return ra;
}

/** Kế hoạch để dành rồi mua bằng tiền mặt cuối tháng thangMua, kèm nhắc để dành và nhắc mua. */
export function ke_hoach_de_danh(hoSo: HoSo, ten: string, gia: number, thangMua: number, homNay: Date): HanhDong {
  const deDanh = lich_de_danh(hoSo, gia, thangMua);
  const nhacDeDanh = deDanh
    .map((so, i) => ({ so, thang: i + 1 }))
    .filter((x) => x.so > 0)
    .map((x) => ({ title: `Để dành ${vnd(x.so)} cho ${ten}`, due_date: ngay_cua_thang(homNay, x.thang, 31) }));
  return {
    type: 'saving_plan',
    plan: {
      goal: `Mua ${ten} bằng tiền mặt`,
      target_amount: Math.round(gia),
      monthly_saving: deDanh.map(Math.round),
      buy_month: thangMua,
      start_date: ngay_cua_thang(homNay, 1, 1),
    },
    reminders: [
      ...nhacDeDanh,
      { title: `Mua ${ten} bằng tiền mặt: ${vnd(gia)}`, due_date: ngay_cua_thang(homNay, thangMua, 31) },
    ],
  };
}
