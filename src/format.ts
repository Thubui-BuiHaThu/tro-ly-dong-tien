export function formatVND(n: number): string {
  return formatSoTien(n) + ' ₫';
}

/** Số tiền không kèm ký hiệu, dùng trong ô bảng đã ghi đơn vị ở tiêu đề. */
export function formatSoTien(n: number): string {
  return Math.round(n).toLocaleString('vi-VN');
}

/** Số thập phân kiểu Việt Nam: 1.14 → "1,14". */
export function formatSo(n: number, soLe = 2): string {
  return n.toFixed(soLe).replace('.', ',');
}
