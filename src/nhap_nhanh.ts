// Luồng khởi đầu 3 bước: các lựa chọn nhanh và cách đọc số tiền người dùng gõ tay. Code thuần, có test.
import { HO_SO_LINH } from './linh';
import type { HoSo } from './tinh_toan';

export const CHON_THU_NHAP = [3_000_000, 5_000_000, 7_000_000, 10_000_000, 15_000_000, 20_000_000];

/** Chi sinh hoạt theo khoảng; app lưu số giữa khoảng (người dùng sửa lại được ở Trò chuyện). */
export const KHOANG_SINH_HOAT: { nhan: string; giua: number }[] = [
  { nhan: 'Dưới 2 triệu', giua: 1_500_000 },
  { nhan: '2–3 triệu', giua: 2_500_000 },
  { nhan: '3–5 triệu', giua: 4_000_000 },
  { nhan: '5–8 triệu', giua: 6_500_000 },
  { nhan: 'Trên 8 triệu', giua: 9_000_000 },
];

/** Số tiền đang có (số dư đầu kỳ). */
export const CHON_SO_DU = [1_000_000, 2_000_000, 5_000_000, 10_000_000, 20_000_000, 50_000_000];

const vnd = (n: number) => `${n.toLocaleString('vi-VN').replace(/,/g, '.')}đ`;

/** Câu cho biết số app tạm dùng khi chọn chi sinh hoạt theo khoảng. */
export const cau_tam_tinh = (khoang: string, giua: number) => `Bạn chọn ${khoang.toLowerCase()}, app tạm tính ${vnd(giua)}/tháng.`;

export const TEN_NO = ['Trả góp điện thoại', 'Thẻ tín dụng / trả sau', 'Vay tiêu dùng', 'Trả góp xe máy'];
export const CHON_TRA_NO = [500_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000];
export const CHON_SO_KY = [3, 6, 9, 12, 24];

/**
 * Đọc số tiền gõ tay: "8tr5" = 8.500.000, "800k" = 800.000, "2 củ" = 2.000.000, "8 triệu", "8.000.000", "8000000".
 * Không đọc được hoặc không dương thì null.
 */
export function doc_so_tien(chu: string): number | null {
  const s = chu.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!s) return null;
  const m = s.match(/^(\d+(?:[.,]\d+)?)\s*(tr|triệu|trieu|củ|cu|m)\s*(\d*)$/);
  if (m) {
    const nguyen = Number(m[1].replace(',', '.'));
    const le = m[3] ? Number(`0.${m[3]}`) : 0;
    const v = Math.round((nguyen + le) * 1_000_000);
    return v > 0 ? v : null;
  }
  const k = s.match(/^(\d+(?:[.,]\d+)?)\s*(k|nghìn|nghin|ngàn|ngan)$/);
  if (k) {
    const v = Math.round(Number(k[1].replace(',', '.')) * 1000);
    return v > 0 ? v : null;
  }
  const so = s.replace(/[.,\s]/g, '').replace(/(đ|d|vnd|đồng|dong)$/, '');
  if (/^\d+$/.test(so)) {
    const v = Number(so);
    return v > 0 ? v : null;
  }
  return null;
}

/** Phiên cũ (trước khi bỏ dữ liệu mẫu) còn dòng nào giống hệt dữ liệu của Linh không. */
export function co_du_lieu_mau(hoSo: HoSo): boolean {
  return (
    hoSo.khoan.some((k) => HO_SO_LINH.khoan.some((l) => l.type === k.type && l.name === k.name && l.amount === k.amount)) ||
    hoSo.no.some((n) => HO_SO_LINH.no.some((l) => l.name === n.name && l.monthlyPayment === n.monthlyPayment))
  );
}
