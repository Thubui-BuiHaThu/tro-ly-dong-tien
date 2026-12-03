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
