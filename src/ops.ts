// Góc nhìn đội chống gian lận: ẩn thông tin cá nhân, phân loại mẫu lừa đảo, tổng hợp số liệu cho trang /ops.
// Mọi con số đều do code ở đây tính; AI chỉ viết lại bằng lời.
import type { LoaiDauHieu } from './soi_uu_dai';

// ---------- Ẩn thông tin cá nhân ----------

// Họ phổ biến (có dấu, không dấu, viết hoa). Bỏ các họ dễ trùng địa danh/từ thường như Hà, Mai, Văn, Cao, Thái.
const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Đinh', 'Trương', 'Đoàn', 'Trịnh', 'Lương', 'Quách', 'Kiều', 'Tô'];
const bo_dau = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const CAC_HO = [...new Set(HO.flatMap((h) => [h, h.toUpperCase(), bo_dau(h), bo_dau(h).toUpperCase()]))];
const TU_HOA = String.raw`\p{Lu}[\p{Ll}\p{M}]*|\p{Lu}[\p{Lu}\p{M}]+`;
const RE_HO_TEN = new RegExp(String.raw`(?<![\p{L}\p{M}])(?:${CAC_HO.join('|')})(?:\s+(?:${TU_HOA})){1,3}(?![\p{L}\p{M}])`, 'gu');
// Từ xưng hô viết thường hoặc hoa chữ đầu; tên phía sau phải viết hoa (không dùng cờ i để "bạn đã duyệt" không bị coi là tên).
const XUNG_HO = ['anh', 'chị', 'em', 'ông', 'bà', 'cô', 'chú', 'bạn', 'nhân viên', 'tư vấn viên', 'chủ tài khoản', 'chủ tk', 'chủ TK', 'ctk', 'CTK', 'người nhận', 'tên'];
const CAC_XUNG_HO = [...new Set(XUNG_HO.flatMap((x) => [x, x[0].toUpperCase() + x.slice(1)]))];
const RE_XUNG_HO = new RegExp(
  String.raw`(?<![\p{L}\p{M}])((?:${CAC_XUNG_HO.join('|')})(?::\s*|\s+))((?:${TU_HOA})(?:\s+(?:${TU_HOA})){0,3})(?![\p{L}\p{M}])`,
  'gu',
);

// Tên miền: chỉ nhận đuôi thật để không nhầm "Tp.HCM", "v.v".
const DUOI = 'com\\.vn|net\\.vn|org\\.vn|gov\\.vn|edu\\.vn|vn|com|net|org|info|biz|xyz|top|club|online|site|icu|vip|link|click|me|io|co|app|shop|store|live|cc|asia|ly|to|ws|pw|fun|website|space|tech|sbs|cfd|cyou|bond|store|pro|today|work|life|win|bet|loan|money|cash';
const RE_LINK = new RegExp(String.raw`\b(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:${DUOI}))\b(?:[\/?#][^\s]*)?`, 'gi');

/** Các tên miền xuất hiện trong đoạn chữ (chữ thường, bỏ www, không trùng). */
export function ten_mien(chu: string): string[] {
  const ra = new Set<string>();
  for (const m of chu.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, ' ').matchAll(RE_LINK)) ra.add(m[1].toLowerCase());
  return [...ra];
}

/**
 * Xóa số điện thoại, số tài khoản, email, tên người; link chỉ giữ tên miền.
 * Giữ số tiền (có đơn vị hoặc dấu chấm phân cách) vì đó là phần đội vận hành cần đọc.
 */
export function an_danh(chu: string): string {
  let s = chu.replace(/\r/g, '');
  s = s.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]');
  s = s.replace(RE_LINK, (_m, mien: string) => mien.toLowerCase());
  // Số tài khoản có từ khóa đi trước.
  s = s.replace(/((?:stk|số tài khoản|so tai khoan|số tk|tk|tài khoản|tai khoan|account)\s*(?:số|so)?\s*[:.]?\s*)\d(?:[\s.-]?\d){5,18}/giu, '$1[STK]');
  // Số điện thoại Việt Nam: 0xxxxxxxxx hoặc +84xxxxxxxxx (cho phép dấu cách, chấm, gạch).
  s = s.replace(/(?:\+\s?84|(?<![\d.,])0)(?:[\s.-]?\d){9,10}(?![\d])/g, '[SĐT]');
  // Dãy số dài khác (số tài khoản, CCCD…) không kèm đơn vị tiền.
  s = s.replace(/(?<![\d.,])\d(?:[\s-]?\d){7,18}(?![\d.,])(?!\s*(?:đ|d\b|vnd|vnđ|đồng|dong|k\b|tr|triệu|trieu|nghìn|ngàn|%))/giu, '[số đã ẩn]');
  s = s.replace(RE_XUNG_HO, (_m, xung: string) => `${xung}[tên]`);
  s = s.replace(RE_HO_TEN, '[tên]');
  return s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- Phân loại ----------

export type KieuLuaDao = 'lua_otp' | 'phi_truoc' | 'link_gia' | 'lai_an' | 'khac';
export const NHAN_KIEU: Record<KieuLuaDao, string> = {
  lua_otp: 'Lừa lấy OTP, mật khẩu',
  phi_truoc: 'Đòi phí trước khi giải ngân',
  link_gia: 'Giả danh, link giả mạo',
  lai_an: 'Lãi thật cao, ẩn trong phí',
  khac: 'Khác',
};

export type DauHieuOps = LoaiDauHieu | 'high_rate';
export const NHAN_DAU_HIEU_OPS: Record<DauHieuOps, string> = {
  upfront_fee: 'Đòi phí trước',
  asks_password_otp: 'Hỏi OTP/mật khẩu',
  impersonation: 'Giả danh ngân hàng/tổ chức',
  too_good_promise: 'Hứa duyệt chắc chắn',
  strange_link: 'Link lạ',
  other: 'Dấu hiệu khác',
  high_rate: 'Lãi thật trên 20%/năm',
};

export type Kenh = 'sms' | 'zalo' | 'web' | 'san' | 'khac';
export const NHAN_KENH: Record<Kenh, string> = { sms: 'SMS', zalo: 'Zalo', web: 'Web', san: 'Sàn TMĐT', khac: 'Khác' };

export type MucRuiRo = 'cao' | 'trung_binh' | 'thap';
export const NHAN_RUI_RO: Record<MucRuiRo, string> = { cao: 'Cao', trung_binh: 'Trung bình', thap: 'Thấp' };

/** Lãi năm (phần thập phân) trên 20% thì tính là dấu hiệu "lãi cao". */
export const NGUONG_LAI_CAO = 0.2;

/** Dấu hiệu khớp (bỏ trùng) cộng thêm "lãi cao" nếu lãi năm vượt ngưỡng. */
export function cac_dau_hieu(kinds: LoaiDauHieu[], laiNam: number | null): DauHieuOps[] {
  const ra = new Set<DauHieuOps>(kinds);
  if (laiNam != null && laiNam > NGUONG_LAI_CAO) ra.add('high_rate');
  return [...ra];
}

/** Kiểu lừa đảo, điểm và mức rủi ro: quy tắc cố định để đội vận hành đối chiếu được. */
export function phan_loai(signals: DauHieuOps[], laiNam: number | null): { kieu: KieuLuaDao; diem: number; muc: MucRuiRo } {
  const co = (k: DauHieuOps) => signals.includes(k);
  const kieu: KieuLuaDao = co('asks_password_otp')
    ? 'lua_otp'
    : co('upfront_fee')
      ? 'phi_truoc'
      : co('impersonation') || co('strange_link')
        ? 'link_gia'
        : co('high_rate')
          ? 'lai_an'
          : 'khac';
  let diem = 0;
  if (co('asks_password_otp')) diem += 3;
  if (co('upfront_fee')) diem += 3;
  // Giả danh ngân hàng / tổ chức (code đối chiếu với trang chính thức, xem gia_danh.ts) là dấu hiệu mạnh như đòi phí trước.
  if (co('impersonation')) diem += 3;
  // Hứa duyệt chắc chắn, không thẩm định khi nhân danh ngân hàng: dấu hiệu vừa.
  if (co('too_good_promise')) diem += 2;
  // Link lạ là dấu hiệu yếu (1 điểm): chỉ một dấu hiệu yếu thì nguy cơ Thấp.
  if (co('strange_link')) diem += 1;
  if (co('other')) diem += 1;
  if (laiNam != null) diem += laiNam > 1 ? 3 : laiNam > 0.5 ? 2 : laiNam > NGUONG_LAI_CAO ? 1 : 0;
  const muc: MucRuiRo = diem >= 5 ? 'cao' : diem >= 2 ? 'trung_binh' : 'thap';
  return { kieu, diem, muc };
}

// ---------- Hai nhãn riêng: Nguy cơ lừa đảo và Chi phí vay ----------

export type MucChiPhiVay = 'thap' | 'trung_binh' | 'cao';
export const NHAN_CHI_PHI_VAY: Record<MucChiPhiVay, string> = { thap: 'Thấp', trung_binh: 'Trung bình', cao: 'Cao' };
export const GHI_CHU_CHI_PHI_VAY = 'Chi phí vay theo lãi năm thật, ngưỡng do đội MeMe FinGuard đặt: dưới 10% Thấp, 10–20% Trung bình, trên 20% Cao.';

/**
 * Chi phí vay từ lãi năm thật (phần thập phân). Xếp theo số % đã làm tròn mà người dùng nhìn thấy,
 * để "20%" luôn là Trung bình. null khi chưa tính được lãi.
 */
export function muc_chi_phi_vay(laiNam: number | null | undefined): MucChiPhiVay | null {
  if (laiNam == null || !Number.isFinite(laiNam)) return null;
  const pt = Math.round(laiNam * 100);
  return pt < 10 ? 'thap' : pt <= 20 ? 'trung_binh' : 'cao';
}

const DAU_HIEU_YEU: DauHieuOps[] = ['strange_link', 'other', 'high_rate'];
export const LOI_NHAC_GIAY_PHEP =
  'Chỉ có một dấu hiệu yếu. Trước khi vay, kiểm tra bên cho vay có giấy phép hoạt động (ngân hàng, công ty tài chính được Ngân hàng Nhà nước cấp phép) không.';

/** Hai nhãn cho kết quả soi ưu đãi. Nguy cơ lừa đảo giữ nguyên cách chấm của phan_loai. */
export function hai_nhan(kinds: LoaiDauHieu[], laiNam: number | null) {
  const lai = laiNam != null && Number.isFinite(laiNam) ? laiNam : null;
  const signals = cac_dau_hieu(kinds, lai);
  const { kieu, diem, muc } = phan_loai(signals, lai);
  const chiPhi = muc_chi_phi_vay(lai);
  // Chỉ có dấu hiệu yếu (link lạ, dấu hiệu khác, lãi cao) mà nguy cơ Thấp: nhắc kiểm tra giấy phép bên cho vay.
  const chiDauHieuYeu = signals.length > 0 && signals.every((s) => DAU_HIEU_YEU.includes(s));
  return {
    luaDao: { muc, nhan: NHAN_RUI_RO[muc], diem, kieu, signals, loiNhac: muc === 'thap' && chiDauHieuYeu ? LOI_NHAC_GIAY_PHEP : null },
    chiPhi: chiPhi ? { muc: chiPhi, nhan: NHAN_CHI_PHI_VAY[chiPhi], phanTram: Math.round((lai as number) * 100) } : null,
  };
}

/** Đoán kênh từ nội dung; người dùng sửa lại được trước khi chia sẻ. */
export function doan_kenh(chu: string): Kenh {
  const s = bo_dau(chu).toLowerCase();
  if (/\bzalo\b/.test(s)) return 'zalo';
  if (/\b(shopee|lazada|tiki|sendo|tiktok shop|san thuong mai|gian hang)\b/.test(s)) return 'san';
  if (/\b(sms|tin nhan|brandname)\b/.test(s)) return 'sms';
  if (ten_mien(chu).length > 0) return 'web';
  return 'khac';
}

// ---------- Báo cáo ----------

export type BaoCaoMoi = {
  scam_type: KieuLuaDao;
  signals: DauHieuOps[];
  risk_level: MucRuiRo;
  risk_score: number;
  est_yearly_rate: number | null;
  channel: Kenh;
  redacted_text: string;
  domains: string[];
};

export const MAX_CHU_BAO_CAO = 2000;
const KENH = Object.keys(NHAN_KENH) as Kenh[];
const DAU_HIEU = Object.keys(NHAN_DAU_HIEU_OPS) as DauHieuOps[];

/**
 * Dựng báo cáo từ dữ liệu thô (dùng cả ở app để xem trước, và ở server để làm lại cho chắc).
 * Không có user_id, không có ảnh.
 */
export function tao_bao_cao(raw: { text: unknown; signals: unknown; est_yearly_rate: unknown; channel: unknown }): BaoCaoMoi {
  const chu = an_danh(typeof raw.text === 'string' ? raw.text.slice(0, 4 * MAX_CHU_BAO_CAO) : '').slice(0, MAX_CHU_BAO_CAO);
  if (chu.length < 10) throw new Error('Nội dung quá ngắn để chia sẻ.');
  const lai =
    typeof raw.est_yearly_rate === 'number' && Number.isFinite(raw.est_yearly_rate) && raw.est_yearly_rate >= 0 && raw.est_yearly_rate < 100
      ? Math.round(raw.est_yearly_rate * 10000) / 10000
      : null;
  const kinds = (Array.isArray(raw.signals) ? raw.signals : []).filter(
    (s): s is LoaiDauHieu => DAU_HIEU.includes(s as DauHieuOps) && s !== 'high_rate',
  );
  const signals = cac_dau_hieu(kinds, lai);
  const { kieu, diem, muc } = phan_loai(signals, lai);
  const channel = KENH.includes(raw.channel as Kenh) ? (raw.channel as Kenh) : 'khac';
  return { scam_type: kieu, signals, risk_level: muc, risk_score: diem, est_yearly_rate: lai, channel, redacted_text: chu, domains: ten_mien(chu).slice(0, 10) };
}

export type DongBaoCao = BaoCaoMoi & { created_at: string; is_demo: boolean };

// ---------- Tổng hợp cho trang /ops ----------

const NGAY = 86_400_000;

export type TongHop = {
  capNhat: string;
  tuanNay: number;
  tuanTruoc: number;
  soMinhHoa: number;
  soThat: number;
  theoKieu: { kieu: KieuLuaDao; nhan: string; tuanNay: number; tuanTruoc: number; chenh: number }[];
  tangNhanh: { kieu: KieuLuaDao; nhan: string; tuanNay: number; tuanTruoc: number; chenh: number } | null;
  theoKenh: { kenh: Kenh; nhan: string; tuanNay: number }[];
  mauTieuBieu: {
    ngay: string;
    kieu: string;
    rui_ro: string;
    diem: number;
    lai_nam_phan_tram: number | null;
    /** Nhãn Chi phí vay theo lãi năm thật (null nếu không tính được lãi). */
    chi_phi_vay: string | null;
    kenh: string;
    dau_hieu: string[];
    noi_dung: string;
    minh_hoa: boolean;
  }[];
  tenMien: { mien: string; tuanNay: number; tuanTruoc: number }[];
  /** Người dùng rơi vào mức Báo động sau khi soi ưu đãi (số thật, đếm ẩn danh). null nếu chưa đọc được. */
  baoDong?: DemBaoDong | null;
};

/** Số báo cáo 7 ngày qua so với 7 ngày trước, theo kiểu, kênh, tên miền; mẫu tiêu biểu xếp theo rủi ro. */
export function tong_hop(rows: DongBaoCao[], now: Date, soMau = 10): TongHop {
  const t = now.getTime();
  const tuan = (r: DongBaoCao) => {
    const tuoi = t - new Date(r.created_at).getTime();
    return tuoi < 0 ? -1 : tuoi < 7 * NGAY ? 0 : tuoi < 14 * NGAY ? 1 : -1;
  };
  const nay = rows.filter((r) => tuan(r) === 0);
  const truoc = rows.filter((r) => tuan(r) === 1);

  const theoKieu = (Object.keys(NHAN_KIEU) as KieuLuaDao[])
    .map((kieu) => {
      const a = nay.filter((r) => r.scam_type === kieu).length;
      const b = truoc.filter((r) => r.scam_type === kieu).length;
      return { kieu, nhan: NHAN_KIEU[kieu], tuanNay: a, tuanTruoc: b, chenh: a - b };
    })
    .filter((x) => x.tuanNay + x.tuanTruoc > 0)
    .sort((x, y) => y.chenh - x.chenh || y.tuanNay - x.tuanNay);
  const tangNhanh = theoKieu[0] && theoKieu[0].chenh > 0 ? theoKieu[0] : null;

  const theoKenh = KENH.map((kenh) => ({ kenh, nhan: NHAN_KENH[kenh], tuanNay: nay.filter((r) => r.channel === kenh).length }))
    .filter((x) => x.tuanNay > 0)
    .sort((a, b) => b.tuanNay - a.tuanNay);

  const mauTieuBieu = [...nay]
    .sort((a, b) => b.risk_score - a.risk_score || b.created_at.localeCompare(a.created_at))
    .slice(0, soMau)
    .map((r) => ({
      ngay: r.created_at,
      kieu: NHAN_KIEU[r.scam_type] ?? r.scam_type,
      rui_ro: NHAN_RUI_RO[r.risk_level] ?? r.risk_level,
      diem: r.risk_score,
      lai_nam_phan_tram: r.est_yearly_rate == null ? null : Math.round(Number(r.est_yearly_rate) * 100),
      chi_phi_vay: (() => {
        const m = muc_chi_phi_vay(r.est_yearly_rate == null ? null : Number(r.est_yearly_rate));
        return m ? NHAN_CHI_PHI_VAY[m] : null;
      })(),
      kenh: NHAN_KENH[r.channel] ?? r.channel,
      dau_hieu: r.signals.map((s) => NHAN_DAU_HIEU_OPS[s] ?? s),
      noi_dung: r.redacted_text,
      minh_hoa: r.is_demo,
    }));

  const dem = (ds: DongBaoCao[]) => {
    const m = new Map<string, number>();
    for (const r of ds) for (const d of new Set(r.domains)) m.set(d, (m.get(d) ?? 0) + 1);
    return m;
  };
  const mNay = dem(nay);
  const mTruoc = dem(truoc);
  const tenMien = [...mNay.entries()]
    .map(([mien, n]) => ({ mien, tuanNay: n, tuanTruoc: mTruoc.get(mien) ?? 0 }))
    .sort((a, b) => b.tuanNay - a.tuanNay || a.mien.localeCompare(b.mien))
    .slice(0, 8);

  const trong14 = [...nay, ...truoc];
  return {
    capNhat: now.toISOString(),
    tuanNay: nay.length,
    tuanTruoc: truoc.length,
    soMinhHoa: trong14.filter((r) => r.is_demo).length,
    soThat: trong14.filter((r) => !r.is_demo).length,
    theoKieu,
    tangNhanh,
    theoKenh,
    mauTieuBieu,
    tenMien,
  };
}

/** Số liệu gửi cho AI viết bản tin (không có nội dung tin nhắn). */
export function so_lieu_ban_tin(th: TongHop) {
  return {
    windowDays: 7,
    reportsLast7Days: th.tuanNay,
    reportsPrevious7Days: th.tuanTruoc,
    change: th.tuanNay - th.tuanTruoc,
    fastestGrowingType: th.tangNhanh,
    byType: th.theoKieu.map(({ nhan, tuanNay, tuanTruoc, chenh }) => ({ type: nhan, last7: tuanNay, prev7: tuanTruoc, change: chenh })),
    byChannelLast7: th.theoKenh.map(({ nhan, tuanNay }) => ({ channel: nhan, count: tuanNay })),
    topDomains: th.tenMien.slice(0, 5).map(({ mien, tuanNay, tuanTruoc }) => ({ domain: mien, last7: tuanNay, prev7: tuanTruoc })),
    highRiskSamplesLast7: th.mauTieuBieu.filter((m) => m.rui_ro === 'Cao').length,
    usersHitFinancialHealthAlertAfterOfferCheckLast7: th.baoDong?.nguoi7 ?? null,
    demoReports: th.soMinhHoa,
    realReports: th.soThat,
  };
}

/** Số nào AI viết ra mà không có trong số liệu thì trả về (để từ chối bản tin bịa số). */
export function so_la(chu: string, soLieu: unknown): string[] {
  const coSan = new Set((JSON.stringify(soLieu).match(/\d+(?:\.\d+)?/g) ?? []).map((x) => String(Number(x))));
  for (let i = 1; i <= 5; i++) coSan.add(String(i)); // số thứ tự dòng
  // Bỏ chữ số nằm trong tên miền (vd vaynhanh-24h.xyz) vì tên miền đã có trong số liệu.
  const khongMien = chu.replace(RE_LINK, ' ');
  return (khongMien.match(/\d+(?:[.,]\d+)?/g) ?? []).map((x) => String(Number(x.replace(',', '.')))).filter((x) => !coSan.has(x));
}

// ---------- Dữ liệu minh họa ----------

/** Câu tiếng Việt dài mà không có dấu nào (AI đôi khi viết "Bao cao tang"). */
export function thieu_dau(cau: string): boolean {
  const chu = cau.replace(RE_LINK, ' ').replace(/[^\p{L}]/gu, '');
  return chu.length >= 20 && bo_dau(chu) === chu;
}

type Mau = { kieu: KieuLuaDao; kenh: Kenh[]; chu: string; kinds: LoaiDauHieu[]; lai?: [number, number] };

// Nhân vật, số điện thoại, số tài khoản và tên miền đều bịa; code ẩn thông tin như báo cáo thật.
const MAU: Mau[] = [
  { kieu: 'phi_truoc', kenh: ['sms', 'zalo'], kinds: ['upfront_fee'], chu: 'Chúc mừng hồ sơ vay 30tr của bạn đã được duyệt. Vui lòng chuyển phí bảo hiểm khoản vay 1.500.000đ trước để giải ngân vào STK 1903 5567 8899 chủ TK NGUYEN VAN TUAN. Liên hệ 0912 345 678.' },
  { kieu: 'phi_truoc', kenh: ['zalo', 'web'], kinds: ['upfront_fee', 'strange_link'], chu: 'Vay nhanh 50 triệu không thẩm định, giải ngân 15 phút. Đóng phí kích hoạt hồ sơ 990k trước khi giải ngân. Đăng ký tại vaynhanh-24h.xyz, gặp chị Trần Thu Hà tư vấn.' },
  { kieu: 'phi_truoc', kenh: ['sms'], kinds: ['upfront_fee', 'strange_link'], chu: 'Khoản vay 20.000.000đ đang chờ giải ngân. Hồ sơ sai thông tin, cần nộp phí sửa hồ sơ 2tr để giải ngân. Xem tại giaingan-ngay.top/hoso?id=8812.' },
  { kieu: 'lua_otp', kenh: ['sms', 'zalo'], kinds: ['asks_password_otp', 'strange_link'], chu: 'Tài khoản của bạn sắp bị khóa do chưa cập nhật sinh trắc học. Truy cập xacminh-taikhoan.online và nhập mã OTP vừa gửi để giữ tài khoản. Hotline +84 987 654 321.' },
  { kieu: 'lua_otp', kenh: ['zalo'], kinds: ['asks_password_otp'], chu: 'Em là nhân viên Lê Minh Khoa bên hỗ trợ trả góp, chị đọc giúp em mã OTP ngân hàng vừa gửi để em hủy khoản phí bảo hiểm 300k/tháng cho chị nhé.' },
  { kieu: 'link_gia', kenh: ['sms', 'web'], kinds: ['strange_link'], chu: 'Đơn hàng của bạn được hoàn tiền 1.250.000đ. Bấm hoantien-donhang.site để nhận trong 24h.' },
  { kieu: 'link_gia', kenh: ['san', 'web'], kinds: ['strange_link'], chu: 'Shop tri ân khách hàng, tặng voucher 500k mua trả góp 0%. Nhận quà tại nhanqua-trian.club trước 23h hôm nay.' },
  { kieu: 'lai_an', kenh: ['web', 'san'], kinds: [], lai: [0.25, 0.6], chu: 'Điện thoại 8tr trả góp 0% lãi, chỉ cần trả trước 0đ. Phí quản lý hồ sơ 150k/tháng trong 12 tháng. Đăng ký tại tragop-0dong.shop.' },
  { kieu: 'lai_an', kenh: ['sms', 'zalo'], kinds: [], lai: [0.6, 1.4], chu: 'Vay tiêu dùng 10 triệu, góp 1.250.000đ/tháng trong 12 tháng, không cần chứng minh thu nhập. Liên hệ anh Phạm Quốc Bảo 0909 111 222.' },
];

// Kế hoạch số lượng theo kiểu: [7 ngày trước, 7 ngày qua]. Tổng 40; "đòi phí trước" tăng nhanh nhất.
const SO_LUONG: Record<Exclude<KieuLuaDao, 'khac'>, [number, number]> = {
  phi_truoc: [4, 11],
  lua_otp: [5, 6],
  link_gia: [4, 3],
  lai_an: [3, 4],
};

/** PRNG có hạt giống để dữ liệu minh họa ổn định giữa các lần reset. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Khoảng 40 báo cáo giả lập trải đều 14 ngày tính tới `now`, đã ẩn thông tin như báo cáo thật. */
export function du_lieu_minh_hoa(now: Date, seed = 2026): DongBaoCao[] {
  const rnd = mulberry32(seed);
  const chon = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  const ra: DongBaoCao[] = [];
  for (const [kieu, [truoc, nay]] of Object.entries(SO_LUONG) as [KieuLuaDao, [number, number]][]) {
    const mau = MAU.filter((m) => m.kieu === kieu);
    for (const [tuan, so] of [
      [1, truoc],
      [0, nay],
    ] as const) {
      for (let i = 0; i < so; i++) {
        const m = mau[(i + tuan) % mau.length];
        // Trải đều trong tuần, tránh đúng mốc 7 ngày.
        const tuoi = (tuan * 7 + ((i + 0.5) / so) * 7 * 0.98 + rnd() * 0.01) * NGAY;
        const lai = m.lai ? Math.round((m.lai[0] + rnd() * (m.lai[1] - m.lai[0])) * 100) / 100 : null;
        const bc = tao_bao_cao({ text: m.chu, signals: m.kinds, est_yearly_rate: lai, channel: chon(m.kenh) });
        ra.push({ ...bc, created_at: new Date(now.getTime() - tuoi).toISOString(), is_demo: true });
      }
    }
  }
  return ra.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

// ---------- Quyền admin và giới hạn bản tin ----------

/** So mã admin không dừng sớm ở ký tự sai đầu tiên. Thiếu mã trong biến môi trường thì không ai là admin. */
export function dung_ma_admin(nhap: unknown, ma: string | undefined): boolean {
  if (!ma || ma.length < 8 || typeof nhap !== 'string') return false;
  let khac = nhap.length ^ ma.length;
  for (let i = 0; i < ma.length; i++) khac |= (nhap.charCodeAt(i) || 0) ^ ma.charCodeAt(i);
  return khac === 0;
}

export const PHUT_GIUA_BAN_TIN = 10;

/** Còn bao nhiêu giây nữa mới được tạo bản tin mới (0 = được tạo ngay). */
export function giay_cho_ban_tin(taoLuc: string | null, now: Date, phut = PHUT_GIUA_BAN_TIN): number {
  if (!taoLuc) return 0;
  const con = new Date(taoLuc).getTime() + phut * 60_000 - now.getTime();
  return con > 0 ? Math.ceil(con / 1000) : 0;
}

export type BanTin = { lines: string[]; taoLuc: string; moi: boolean; taoMoiSauGiay: number };

// ---------- Người dùng rơi vào mức Báo động sau khi soi ưu đãi ----------

export type DemBaoDong = { nguoi7: number; luot7: number; nguoiTruoc: number };

/** Số người khác nhau (theo mã băm) và số lượt soi rơi vào Báo động: 7 ngày qua và 7 ngày trước đó. */
export function dem_bao_dong(rows: { created_at: string; nguoi: string }[], now: Date): DemBaoDong {
  const t = now.getTime();
  const nay = rows.filter((r) => t - new Date(r.created_at).getTime() < 7 * NGAY && t >= new Date(r.created_at).getTime());
  const truoc = rows.filter((r) => {
    const tuoi = t - new Date(r.created_at).getTime();
    return tuoi >= 7 * NGAY && tuoi < 14 * NGAY;
  });
  return { nguoi7: new Set(nay.map((r) => r.nguoi)).size, luot7: nay.length, nguoiTruoc: new Set(truoc.map((r) => r.nguoi)).size };
}
