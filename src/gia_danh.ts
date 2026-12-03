// Giả danh ngân hàng / tổ chức: AI chỉ ghi lại "bên tự xưng gửi" (logo chính, "Ngân hàng X thông báo"),
// còn code đối chiếu với trang chính thức và những việc tổ chức thật không bao giờ làm:
// liên hệ qua số di động / Zalo cá nhân, bảo chuyển tiền vào một số tài khoản, link không phải trang chính thức.
// Logo đơn thuần không phải dấu hiệu: quảng cáo thật cũng có logo.
import { NEN_TANG, THUONG_HIEU, cac_link, link_dang_ngo, thuoc } from './link';

export type ToChuc = { ten: string; chinhThuc: string[]; tuKhoa: string[] };

/** Cách gọi (không dấu, chữ thường) của các tổ chức hay bị giả danh. Trang chính thức lấy từ link.ts. */
const CACH_GOI: Record<string, string[]> = {
  Vietcombank: ['vietcombank', 'vcb', 'ngoai thuong'],
  Techcombank: ['techcombank', 'tcb'],
  VietinBank: ['vietinbank', 'vietin bank', 'cong thuong'],
  Agribank: ['agribank', 'ngan hang nong nghiep'],
  BIDV: ['bidv', 'dau tu va phat trien viet nam'],
  'MB Bank': ['mb bank', 'mbbank', 'ngan hang quan doi'],
  VPBank: ['vpbank', 'vp bank'],
  TPBank: ['tpbank', 'tp bank', 'tien phong bank', 'ngan hang tien phong', 'tmcp tien phong'],
  Sacombank: ['sacombank'],
  HDBank: ['hdbank', 'hd bank'],
  Shinhan: ['shinhan'],
  SeABank: ['seabank'],
  MoMo: ['momo', 'vi momo'],
  ZaloPay: ['zalopay', 'zalo pay'],
  VNPAY: ['vnpay'],
  'Viettel Money': ['viettel money', 'viettelpay', 'viettel pay'],
  ShopeePay: ['shopeepay'],
  'FE Credit': ['fe credit', 'fecredit'],
  'Home Credit': ['home credit', 'homecredit'],
  'HD Saison': ['hd saison', 'hdsaison'],
  'Ngân hàng Nhà nước': ['ngan hang nha nuoc', 'nhnn'],
  'Bộ Công an': ['bo cong an', 'cong an'],
};

/** "Ngân hàng" nói chung (không nêu tên): không có trang chính thức để đối chiếu. */
const NGAN_HANG_CHUNG: ToChuc = { ten: 'ngân hàng', chinhThuc: [], tuKhoa: [] };
const GOI_CHUNG = ['ngan hang'];

export const TO_CHUC: (ToChuc & { goi: string[] })[] = Object.entries(CACH_GOI).map(([ten, goi]) => {
  const t = THUONG_HIEU.find((x) => x.ten === ten);
  return { ten, goi, chinhThuc: t?.chinhThuc ?? [], tuKhoa: t?.tuKhoa ?? [] };
});

export const bo_dau = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ');

const thoat = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const co_cum = (chu: string, cum: string) => new RegExp(`(^|[^a-z0-9])${thoat(cum)}($|[^a-z0-9])`).test(chu);

/** Tổ chức trong tên bên gửi mà AI ghi lại (ví dụ "Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)"). */
export function to_chuc_tu_ten(ten: string): ToChuc | null {
  const s = bo_dau(ten);
  if (!s.trim()) return null;
  const t = TO_CHUC.find((x) => x.goi.some((g) => co_cum(s, g)));
  if (t) return t;
  return GOI_CHUNG.some((g) => co_cum(s, g)) ? NGAN_HANG_CHUNG : null;
}

/**
 * Bên tự xưng gửi theo chữ (khi không có AI, ví dụ trợ lý chat): tên tổ chức đứng đầu tin, hoặc đi cùng
 * "thông báo", "nhân viên", "tổng đài", "cho vay", "giải ngân"... Chỉ nhắc như đối tác thanh toán
 * ("trả góp qua thẻ Sacombank") thì không tính.
 */
export function to_chuc_tu_xung(chu: string): ToChuc | null {
  const s = bo_dau(chu);
  const TRUOC = '(nhan vien|cskh|cham soc khach hang|tong dai|bo phan[a-z ]{0,20}|chuyen vien|thay mat|day la|tu|ben)';
  const SAU = '(thong bao|xin thong bao|kinh gui|tran trong|ho tro vay|cho vay|giai ngan|duyet|chuc mung|gui toi|xin chao|can bo)';
  const la_ben_gui = (g: string) => {
    const t = thoat(g);
    return (
      new RegExp(`^[^a-z0-9]{0,3}(\\[)?(ngan hang )?${t}($|[^a-z0-9])`).test(s) ||
      new RegExp(`${TRUOC} (cua |ben |tu |thuoc )?(ngan hang )?${t}($|[^a-z0-9])`).test(s) ||
      new RegExp(`(^|[^a-z0-9])${t},? ${SAU}`).test(s)
    );
  };
  const t = TO_CHUC.find((x) => x.goi.some(la_ben_gui));
  if (t) return t;
  return /(nhan vien|cskh|tong dai|ben|tu) ngan hang|ngan hang (xin )?thong bao/.test(s) ? NGAN_HANG_CHUNG : null;
}

/** Số di động Việt Nam (không phải tổng đài 1800 / 1900). */
const SO_DI_DONG = /(?<![\d])(?:\+?84|0)[35789](?:[\s.]?\d){8}(?![\d])/;

export type KetQuaGiaDanh = {
  toChuc: ToChuc | null;
  /** Dấu hiệu mạnh: giả danh tổ chức. */
  giaDanh: string[];
  /** Dấu hiệu vừa: hứa hẹn tổ chức thật không làm (nợ xấu vẫn vay, không thẩm định, duyệt 100%). */
  huaHen: string | null;
  /** Có tổ chức tự xưng nhưng không thấy gì bất thường: nhắc người dùng tự kiểm tra nguồn. */
  ghiChu: string | null;
};

const ten_trang = (t: ToChuc) => (t.chinhThuc[0] ? `trang ${t.chinhThuc[0]} hoặc app chính thức của ${t.ten}` : `app hoặc trang chính thức của ${t.ten}`);

export function kiem_tra_gia_danh(chu: string, benGuiAI = ''): KetQuaGiaDanh {
  const toChuc = to_chuc_tu_ten(benGuiAI) ?? to_chuc_tu_xung(chu);
  const s = bo_dau(chu);
  const giaDanh: string[] = [];

  // Link mượn tên một tổ chức (vietcombank-hotro.com, vietcornbank.com.vn) là giả danh, dù không thấy bên tự xưng.
  for (const l of link_dang_ngo(chu)) {
    if (l.loai !== 'gia_ten' && l.loai !== 'gan_giong') continue;
    const bi = THUONG_HIEU.find((t) => t.tuKhoa.some((k) => l.mien.replace(/-/g, '').includes(k)) || t.chinhThuc.some((d) => l.lyDo.includes(d)));
    if (bi) {
      giaDanh.push(`Tên miền ${l.mien} giả tên ${bi.ten}, không phải trang chính thức (${bi.chinhThuc[0]}).`);
      break;
    }
  }

  if (toChuc) {
    const ten = toChuc.ten === 'ngân hàng' ? 'Ngân hàng' : toChuc.ten;
    // Link không thuộc trang chính thức của tổ chức đó (Facebook không xét: tổ chức thật cũng có fanpage).
    const ngoai = cac_link(chu).filter(({ mien, link }) => {
      if (toChuc.chinhThuc.some((d) => thuoc(mien, d)) || thuoc(mien, 'gov.vn')) return false;
      if (thuoc(mien, 'zalo.me') || thuoc(mien, 'zalo.vn')) return !toChuc.tuKhoa.some((k) => bo_dau(link).includes(k));
      if (NEN_TANG.some((d) => thuoc(mien, d))) return false;
      return true;
    });
    if (ngoai.length && !giaDanh.length) {
      const zalo = ngoai.find((l) => /zalo/.test(l.mien));
      giaDanh.push(
        zalo
          ? `Nhân danh ${ten} nhưng bảo liên hệ qua Zalo cá nhân. Tổ chức thật không cho vay hay hỗ trợ qua Zalo cá nhân.`
          : `Nhân danh ${ten} nhưng dẫn tới ${ngoai[0].mien}, không phải trang chính thức${toChuc.chinhThuc[0] ? ` (${toChuc.chinhThuc[0]})` : ''}.`,
      );
    }
    // Câu code viết từ mã QR (doc_qr.ts) xét riêng: số tài khoản trong QR có thể trông như số di động.
    const khongQr = chu.replace(/Mã QR trong ảnh[^\n]*/g, ' ');
    const sKhongQr = bo_dau(khongQr);
    if (SO_DI_DONG.test(khongQr) || /(ket ban|add|nhan tin|lien he|lien lac|inbox|nhan|qua) zalo(?! ?pay)/.test(sKhongQr)) {
      giaDanh.push(`Nhân danh ${ten} nhưng liên hệ qua số di động hoặc Zalo cá nhân, không phải tổng đài chính thức.`);
    }
    if (/ma qr trong anh: chuyen khoan/.test(s)) {
      giaDanh.push(`Nhân danh ${ten} nhưng mã QR trong ảnh là lệnh chuyển tiền vào một tài khoản. Tổ chức thật không bắt quét QR chuyển tiền để được vay hay nhận tiền.`);
    } else {
      const chuyenTien = /(chuyen khoan|chuyen tien|chuyen truoc|nap tien|dong phi|nop phi|thanh toan phi)/.test(sKhongQr);
      const taiKhoan = /(\bstk\b|so tai khoan|so tk\b|chu tai khoan|chu tk\b|\bctk\b|tai khoan nhan)/.test(sKhongQr);
      if (chuyenTien && taiKhoan) {
        giaDanh.push(`Nhân danh ${ten} nhưng bảo chuyển tiền vào một số tài khoản. Tổ chức thật không bắt chuyển tiền để được vay hay nhận tiền.`);
      }
    }
    // "Quét mã QR để nhận tiền / giải ngân / xác minh…": dấu hiệu dù không giải được mã.
    if (/quet (ma )?qr[^.!?\n]{0,30}(nhan tien|giai ngan|xac minh|xac thuc|mo khoa|kich hoat|dang nhap|nhan qua|hoan tien|nhan khoan vay|cap nhat)/.test(sKhongQr)) {
      giaDanh.push(`Nhân danh ${ten} mà bảo quét mã QR để nhận tiền, giải ngân hoặc xác minh. Tổ chức thật không yêu cầu việc này qua quảng cáo hay tin nhắn.`);
    }
  }

  const huaHen =
    toChuc && /no xau (van|cung) (vay|duyet)|bao no xau|xoa no xau|khong (can )?tham dinh|duyet (ngay )?100 ?%|khong can (kiem tra )?cic|bao dau|cam ket duyet/.test(s)
      ? `Nhân danh ${toChuc.ten === 'ngân hàng' ? 'ngân hàng' : toChuc.ten} mà hứa duyệt chắc chắn hoặc không thẩm định. Ngân hàng, công ty tài chính thật luôn phải thẩm định hồ sơ.`
      : null;

  const ghiChu =
    toChuc && !giaDanh.length
      ? `Có nhắc tới ${toChuc.ten}. App không xác định được nội dung này có đúng của ${toChuc.ten} không: hãy tự mở ${ten_trang(toChuc)}, hoặc gọi số tổng đài in sau thẻ để hỏi.`
      : null;
  return { toChuc, giaDanh: [...new Set(giaDanh)], huaHen, ghiChu };
}
