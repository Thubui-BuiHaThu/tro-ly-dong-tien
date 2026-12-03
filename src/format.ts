import { thieu_cong_don } from './tinh_toan';

// Định dạng số. Không bao giờ hiện Infinity, NaN hay "-0": số không hữu hạn hiện "chưa đủ dữ liệu".
export const CHUA_DU_DU_LIEU = 'chưa đủ dữ liệu';

/** Làm tròn và bỏ "-0" (Math.round(-0,3) cho -0). */
const tron = (n: number) => {
  const r = Math.round(n);
  return r === 0 ? 0 : r;
};

export function formatVND(n: number): string {
  return Number.isFinite(n) ? formatSoTien(n) + ' ₫' : CHUA_DU_DU_LIEU;
}

/** Số tiền không kèm ký hiệu, dùng trong ô bảng đã ghi đơn vị ở tiêu đề. */
export function formatSoTien(n: number): string {
  return Number.isFinite(n) ? tron(n).toLocaleString('vi-VN') : CHUA_DU_DU_LIEU;
}

/** Số thập phân kiểu Việt Nam: 1.14 → "1,14". null / không hữu hạn → "chưa đủ dữ liệu". */
export function formatSo(n: number | null | undefined, soLe = 2): string {
  if (n == null || !Number.isFinite(n)) return CHUA_DU_DU_LIEU;
  const s = n.toFixed(soLe);
  return (Number(s) === 0 ? (0).toFixed(soLe) : s).replace('.', ',');
}

/** Khoảng số dư "thường – xấu" (đơn vị nghìn/đồng theo formatSoTien). Hai số bằng nhau thì chỉ hiện một. */
export function formatKhoang(thuong: number, xau: number): string {
  const a = formatSoTien(thuong);
  const b = formatSoTien(xau);
  return a === b ? a : `${a} – ${b}`;
}

/**
 * Số dư cuối tháng để hiển thị: không âm thì là số; âm thì "Thiếu X (cộng dồn Y)" (X: thiếu riêng tháng này,
 * Y: tổng thiếu tới cuối tháng). Tháng này không thiếu thêm nhưng vẫn còn thiếu dồn thì "Cộng dồn thiếu Y".
 */
export function formatSoDu(soDu: number, truoc: number): string {
  const t = thieu_cong_don(soDu, truoc);
  if (!t) return formatSoTien(soDu);
  if (t.thieuThang > 0) return `Thiếu ${formatSoTien(t.thieuThang)} (cộng dồn ${formatSoTien(t.congDon)})`;
  return `Cộng dồn thiếu ${formatSoTien(t.congDon)}`;
}

/** formatSoDu cho cả dãy số dư (tháng đầu so với số dư đầu kỳ). */
export const formatCacSoDu = (balances: number[], soDuDau: number) =>
  balances.map((b, i) => formatSoDu(b, i === 0 ? soDuDau : balances[i - 1]));
