// Kiểm tra đường link trong quảng cáo / tin nhắn. Một link chỉ là dấu hiệu "link lạ" khi tên miền đáng ngờ:
// link rút gọn, giả tên ngân hàng / ví / thương hiệu, viết gần giống tên thật, đuôi tên miền hay bị lạm dụng,
// địa chỉ IP, hoặc ký tự lạ (punycode). Link của nền tảng lớn (facebook.com, shopee.vn, zalo.me…) và trang chính thức
// không phải dấu hiệu, kể cả khi quảng cáo nằm trên đó.

/** Nền tảng lớn: quảng cáo thường đăng ở đây, link của chính quảng cáo không đáng ngờ (tính cả tên miền con). */
export const NEN_TANG = [
  'facebook.com', 'fb.com', 'fb.me', 'fb.watch', 'messenger.com', 'm.me', 'instagram.com',
  'shopee.vn', 'shp.ee', 'lazada.vn', 'tiki.vn', 'sendo.vn', 'tiktok.com', 'zalo.me', 'zalo.vn',
  'youtube.com', 'youtu.be', 'google.com', 'apps.apple.com',
];

/** Tên dễ bị giả và trang chính thức của từng tên. */
export const THUONG_HIEU: { ten: string; tuKhoa: string[]; chinhThuc: string[] }[] = [
  { ten: 'Vietcombank', tuKhoa: ['vietcombank'], chinhThuc: ['vietcombank.com.vn'] },
  { ten: 'Techcombank', tuKhoa: ['techcombank'], chinhThuc: ['techcombank.com.vn', 'techcombank.com'] },
  { ten: 'VietinBank', tuKhoa: ['vietinbank'], chinhThuc: ['vietinbank.vn'] },
  { ten: 'Agribank', tuKhoa: ['agribank'], chinhThuc: ['agribank.com.vn'] },
  { ten: 'BIDV', tuKhoa: ['bidv'], chinhThuc: ['bidv.com.vn'] },
  { ten: 'MB Bank', tuKhoa: ['mbbank'], chinhThuc: ['mbbank.com.vn'] },
  { ten: 'VPBank', tuKhoa: ['vpbank'], chinhThuc: ['vpbank.com.vn'] },
  { ten: 'TPBank', tuKhoa: ['tpbank'], chinhThuc: ['tpb.vn', 'tpbank.vn'] },
  { ten: 'Sacombank', tuKhoa: ['sacombank'], chinhThuc: ['sacombank.com.vn'] },
  { ten: 'HDBank', tuKhoa: ['hdbank'], chinhThuc: ['hdbank.com.vn'] },
  { ten: 'Shinhan', tuKhoa: ['shinhan'], chinhThuc: ['shinhan.com.vn'] },
  { ten: 'SeABank', tuKhoa: ['seabank'], chinhThuc: ['seabank.com.vn'] },
  { ten: 'MoMo', tuKhoa: ['momo'], chinhThuc: ['momo.vn'] },
  { ten: 'ZaloPay', tuKhoa: ['zalopay'], chinhThuc: ['zalopay.vn'] },
  { ten: 'VNPAY', tuKhoa: ['vnpay'], chinhThuc: ['vnpay.vn'] },
  { ten: 'Viettel Money', tuKhoa: ['viettelpay', 'viettelmoney'], chinhThuc: ['viettelmoney.vn'] },
  { ten: 'ShopeePay', tuKhoa: ['shopeepay'], chinhThuc: ['shopeepay.vn'] },
  { ten: 'FE Credit', tuKhoa: ['fecredit'], chinhThuc: ['fecredit.com.vn'] },
  { ten: 'Home Credit', tuKhoa: ['homecredit'], chinhThuc: ['homecredit.vn'] },
  { ten: 'HD Saison', tuKhoa: ['hdsaison'], chinhThuc: ['hdsaison.com.vn'] },
  { ten: 'Facebook', tuKhoa: ['facebook'], chinhThuc: ['facebook.com', 'fb.com', 'fb.me'] },
  { ten: 'Shopee', tuKhoa: ['shopee'], chinhThuc: ['shopee.vn'] },
  { ten: 'Lazada', tuKhoa: ['lazada'], chinhThuc: ['lazada.vn'] },
  { ten: 'TikTok', tuKhoa: ['tiktok'], chinhThuc: ['tiktok.com'] },
  { ten: 'Zalo', tuKhoa: ['zalo'], chinhThuc: ['zalo.me', 'zalo.vn'] },
  { ten: 'Tiki', tuKhoa: ['tiki'], chinhThuc: ['tiki.vn'] },
  { ten: 'Ngân hàng Nhà nước', tuKhoa: ['nganhangnhanuoc', 'sbv'], chinhThuc: ['sbv.gov.vn'] },
  { ten: 'Bộ Công an', tuKhoa: ['bocongan', 'congan'], chinhThuc: ['bocongan.gov.vn'] },
];

/** Dịch vụ rút gọn link: không biết trước link sẽ mở trang nào. */
const RUT_GON = ['bit.ly', 'tinyurl.com', 't.ly', 'shorturl.at', 'cutt.ly', 'rb.gy', 'is.gd', 'v.gd', 's.id', 'tiny.cc', 'rebrand.ly', 'goo.gl', 't.co', 'ow.ly', 'bom.to', 'shorten.asia', 'short.gy'];

/** Đuôi tên miền hay bị lạm dụng cho trang lừa đảo (giá rẻ, đăng ký dễ). */
const DUOI_XAU = [
  'xyz', 'top', 'club', 'online', 'site', 'icu', 'vip', 'info', 'link', 'click', 'cc', 'pw', 'fun', 'website', 'space', 'sbs', 'cfd',
  'cyou', 'bond', 'win', 'bet', 'loan', 'money', 'cash', 'live', 'shop', 'store', 'work', 'life', 'today', 'buzz', 'rest', 'monster',
  'quest', 'tk', 'ml', 'ga', 'cf', 'gq',
];

/** Đuôi hợp lệ để nhận ra tên miền viết không có http(s):// (tránh nhầm "Tp.HCM", "v.v"). */
const DUOI_BIET = new Set([...DUOI_XAU, 'vn', 'com', 'net', 'org', 'biz', 'me', 'io', 'co', 'app', 'asia', 'ly', 'to', 'ws', 'pro', 'id', 'gy', 'gd', 'ee', 'be', 'at', 'tv', 'ru', 'cn']);
const HAU_TO_HAI_CAP = ['com.vn', 'net.vn', 'org.vn', 'edu.vn', 'gov.vn', 'co.uk', 'com.au'];

export const thuoc = (mien: string, goc: string) => mien === goc || mien.endsWith(`.${goc}`);

export type LoaiLink = 'rut_gon' | 'gia_ten' | 'gan_giong' | 'duoi_xau' | 'ip' | 'ky_tu_la';
export type LinkDangNgo = { link: string; mien: string; loai: LoaiLink; lyDo: string };

/** Các link trong đoạn chữ: { link nguyên văn, tên miền chữ thường không www }. */
export function cac_link(chu: string): { link: string; mien: string }[] {
  const ra: { link: string; mien: string }[] = [];
  const daCo = new Set<string>();
  const sach = chu.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, ' ');
  const re = /(https?:\/\/)?((?:www\.)?(?:[a-z0-9¡-￿](?:[a-z0-9¡-￿-]*[a-z0-9¡-￿])?\.)+(?:[a-z]{2,24}|xn--[a-z0-9-]+)|\d{1,3}(?:\.\d{1,3}){3})((?:[/:?#][^\s"'<>)\]]*)?)/gi;
  for (const m of sach.matchAll(re)) {
    const coGiaoThuc = Boolean(m[1]);
    const mien = m[2].toLowerCase().replace(/^www\./, '');
    const duoi = mien.split('.').at(-1) ?? '';
    const laIp = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(mien);
    // Không có http(s):// thì chỉ nhận đuôi quen biết, để "Tp.HCM" hay "3.5" không bị coi là link.
    if (!coGiaoThuc && !laIp && !DUOI_BIET.has(duoi) && !duoi.startsWith('xn--')) continue;
    if (laIp && !coGiaoThuc) continue;
    const link = m[0].replace(/[.,;:!?]+$/, '');
    if (daCo.has(link)) continue;
    daCo.add(link);
    ra.push({ link, mien });
  }
  return ra;
}

/** Phần tên chính của tên miền (bỏ đuôi), ví dụ "vietcombank" của "ib.vietcombank.com.vn". */
function ten_chinh(mien: string): string {
  const hauTo = HAU_TO_HAI_CAP.find((h) => mien.endsWith(`.${h}`));
  const nhan = mien.slice(0, hauTo ? -(hauTo.length + 1) : mien.lastIndexOf('.')).split('.');
  return nhan.at(-1) ?? '';
}

/** Chữ số và cặp chữ hay dùng để giả chữ cái: faceb00k → facebook, vietcornbank → vietcombank. */
const chuan_hoa = (s: string) => s.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/-/g, '');

function khoang_cach(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let truoc = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tam = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, truoc + (a[i - 1] === b[j - 1] ? 0 : 1));
      truoc = tam;
    }
  }
  return d[b.length];
}

/** Một tên miền có đáng ngờ không; null nếu không. */
export function danh_gia_mien(mien: string, link = mien): LinkDangNgo | null {
  const ra = (loai: LoaiLink, lyDo: string): LinkDangNgo => ({ link, mien, loai, lyDo });
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(mien)) return ra('ip', `Link ${link} mở thẳng một địa chỉ IP thay vì tên miền của công ty.`);
  if (NEN_TANG.some((d) => thuoc(mien, d))) return null;
  if (THUONG_HIEU.some((t) => t.chinhThuc.some((d) => thuoc(mien, d))) || thuoc(mien, 'gov.vn')) return null;
  if (mien.includes('xn--') || /[^\x00-\x7f]/.test(mien)) return ra('ky_tu_la', `Tên miền ${mien} dùng ký tự lạ trông giống chữ thường, hay gặp ở trang giả.`);
  if (RUT_GON.some((d) => thuoc(mien, d))) return ra('rut_gon', `${link} là link rút gọn, không biết trước sẽ mở ra trang nào.`);

  const khongGach = mien.replace(/-/g, '');
  const gia = THUONG_HIEU.find((t) => t.tuKhoa.some((k) => khongGach.includes(k)));
  if (gia) return ra('gia_ten', `Tên miền ${mien} mượn tên ${gia.ten} nhưng không phải trang chính thức (${gia.chinhThuc[0]}).`);

  const ten = ten_chinh(mien);
  const chuan = chuan_hoa(ten);
  for (const t of THUONG_HIEU) {
    for (const k of t.tuKhoa) {
      if (k.length < 5) continue;
      const kc = khoang_cach(chuan, k);
      if (chuan === k || (kc > 0 && kc <= (k.length >= 8 ? 2 : 1))) {
        return ra('gan_giong', `Tên miền ${mien} viết gần giống ${t.chinhThuc[0]}, dễ là trang giả.`);
      }
    }
  }
  const duoi = mien.split('.').at(-1) ?? '';
  if (DUOI_XAU.includes(duoi)) return ra('duoi_xau', `Tên miền ${mien} dùng đuôi .${duoi}, loại đuôi hay bị dùng cho trang lừa đảo.`);
  return null;
}

/** Các link đáng ngờ trong đoạn chữ (link nền tảng lớn và tên miền bình thường không tính). */
export function link_dang_ngo(chu: string): LinkDangNgo[] {
  return cac_link(chu).flatMap(({ link, mien }) => {
    const d = danh_gia_mien(mien, link);
    return d ? [d] : [];
  });
}
