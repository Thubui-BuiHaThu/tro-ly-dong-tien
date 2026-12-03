// Kiểm tra câu trả lời của trợ lý chat bằng code (không tin hoàn toàn vào prompt). Code thuần, có test.
import type { KhoanCho } from './tro_ly';

/** Hai thẻ là cùng một khoản nếu cùng loại, số tiền, số tháng, tháng bắt đầu (tên AI đặt có thể khác nhau). */
export const khoa_khoan = (k: KhoanCho) => [k.loai, k.so_tien, k.so_thang ?? '', k.thang_bat_dau].join('|');

/** Bỏ các khoản trùng (với nhau hoặc với thẻ đã có trong cùng tin nhắn). */
export function loc_khoan_moi(daCo: KhoanCho[], moi: KhoanCho[]): { them: KhoanCho[]; trung: number } {
  const thay = new Set(daCo.map(khoa_khoan));
  const them: KhoanCho[] = [];
  for (const k of moi) {
    const khoa = khoa_khoan(k);
    if (thay.has(khoa)) continue;
    thay.add(khoa);
    them.push(k);
  }
  return { them, trung: moi.length - them.length };
}

/** Từ chung trong tên khoản, bỏ đi khi so tên ("Tiền điện nước hằng tháng" ≈ "Điện nước"). */
const TU_CHUNG = new Set(['tien', 'chi', 'phi', 'khoan', 'hang', 'moi', 'thang', 'mot', 'lan', 'cac', 'va', 'cho', 'tra', 'hoa', 'don', 'nam']);

const tu_trong_ten = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !TU_CHUNG.has(w));

/**
 * Hai tên khoản cùng chỉ một thứ: sau khi bỏ dấu và từ chung, một tên chứa hết từ của tên kia
 * ("Tiền điện nước" và "Điện nước mỗi tháng"). Tên khác hẳn ("Netflix" và "Phòng gym") thì không.
 */
export function ten_giong(a: string, b: string): boolean {
  const x = tu_trong_ten(a);
  const y = tu_trong_ten(b);
  if (!x.length || !y.length) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const [ngan, dai] = x.length <= y.length ? [x, new Set(y)] : [y, new Set(x)];
  return ngan.every((w) => dai.has(w));
}

/**
 * Dòng database trùng với dòng đã có (dùng ở api/confirm để chặn lưu trùng): mọi cột số khớp đúng,
 * cột tên so theo nghĩa (AI có thể đặt tên hơi khác cho cùng một khoản khi người dùng gửi lại).
 */
export function dong_trung(a: Record<string, unknown>, b: Record<string, unknown>, cot: string[]): boolean {
  const bang = (x: unknown, y: unknown) => {
    if (x == null || y == null) return x == null && y == null;
    // Supabase có thể trả số lớn dạng chuỗi.
    return x === y || (typeof x !== 'string' || typeof y !== 'string' ? Number(x) === Number(y) : false);
  };
  return cot.every((c) => (c === 'name' && typeof a[c] === 'string' && typeof b[c] === 'string' ? ten_giong(a[c], b[c]) : bang(a[c], b[c])));
}
export const COT_SO_SANH = {
  cashflows: ['type', 'name', 'amount', 'start_month', 'end_month'],
  debts: ['name', 'monthly_payment', 'months_left'],
} as const;

/** Câu nói đã lưu / đã ghi nhận (AI không bao giờ tự lưu; chỉ người dùng bấm Xác nhận mới lưu). */
const NOI_DA_LUU =
  /(^|[\s,.(])(?<!chưa )(?<!không )(?<!sẽ )(đã|vừa)\s+(lưu|ghi nhận|ghi lại|ghi|thêm|cập nhật|nhập)|(lưu|ghi nhận|ghi lại)\s+(rồi|xong|thành công)/i;
export const CAU_XAC_NHAN = 'Bạn bấm Xác nhận để lưu nhé.';

export const noi_da_luu = (chu: string) => NOI_DA_LUU.test(chu);

/**
 * Bỏ các vế câu nói "đã lưu / đã ghi nhận". Có thẻ chờ xác nhận thì bảo đảm câu trả lời có "bấm Xác nhận để lưu".
 */
export function sua_cau_da_luu(reply: string, coTheCho: boolean): string {
  const ve = reply.split(/(?<=[.!?;,])\s+/);
  let con = ve.filter((v) => !noi_da_luu(v)).join(' ').trim();
  con = con.replace(/[,;]\s*$/, '.');
  if (coTheCho && !/bấm\s+xác nhận để lưu/i.test(con)) con = `${con ? `${con} ` : ''}${CAU_XAC_NHAN}`;
  return con || reply;
}

/** Câu trả lời nói có thẻ chờ xác nhận (dùng để bắt trường hợp AI nói có thẻ mà chưa gọi luu_khoan). */
const NOI_CO_THE = /thẻ (bên dưới|ở dưới|phía dưới)|bấm\s+xác nhận/i;
export const noi_co_the = (chu: string) => NOI_CO_THE.test(chu);

/** Không có thẻ nào mà câu trả lời lại bảo kiểm tra thẻ / bấm Xác nhận: bỏ các vế đó. */
export function bo_cau_the_ao(reply: string): string {
  const con = reply
    .split(/(?<=[.!?;,])\s+/)
    .filter((v) => !noi_co_the(v))
    .join(' ')
    .trim()
    .replace(/[,;]\s*$/, '.');
  return con || 'Mình chưa tạo được thẻ cho khoản này. Bạn nói lại tên khoản và số tiền giúp mình nhé.';
}

/** Câu hỏi có nên mua / mua được không mà có nhắc lãi, phí hoặc "0%": cần cả soi_uu_dai và mo_phong_mua. */
export function can_ca_hai_cong_cu(message: string): boolean {
  const s = message.toLowerCase();
  const hoiMua = /(được không|có nên|nên mua|nên không|mua .*không|thì sao|ổn không|có sao không)/.test(s);
  const laiPhi = /lãi|phí|0\s?%/.test(s);
  return hoiMua && laiPhi;
}

export const NHAN_KET_LUAN_CHAT = ['Vừa sức', 'Căng', 'Vượt sức'] as const;

/** Câu trả lời luôn mở đầu bằng nhãn kết luận của công cụ; nhãn khác ở đầu câu thì thay bằng nhãn đúng. */
export function mo_dau_nhan(reply: string, nhan: string): string {
  let s = reply.trim();
  const dau = new RegExp(`^(${NHAN_KET_LUAN_CHAT.join('|')})\\s*[:.,!–-]?\\s*`, 'i');
  const m = s.match(dau);
  if (m && m[1].toLowerCase() === nhan.toLowerCase()) return `${nhan}${s.slice(m[1].length)}`;
  if (m) s = s.slice(m[0].length);
  return `${nhan}. ${s.charAt(0).toUpperCase()}${s.slice(1)}`;
}
