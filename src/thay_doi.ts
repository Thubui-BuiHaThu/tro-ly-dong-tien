// Mọi thay đổi người dùng làm với hồ sơ (thêm, sửa, xóa khoản thu/chi/nợ, đổi số dư đầu kỳ) đi qua hàm thuần này.
// App áp dụng ngay vào hồ sơ đang hiện (dự báo và sức khỏe tài chính tính lại liền), rồi mới lưu lên Supabase.
import type { HoSo, Khoan, No } from './tinh_toan';

/** Chi tiêu một ngày tối đa (đồng), chặn gõ nhầm thêm số 0. */
export const CHI_NGAY_TOI_DA = 1_000_000_000;
const NGAY = /^\d{4}-\d{2}-\d{2}$/;

export type ThayDoi =
  | { loai: 'them_khoan'; khoan: Khoan }
  | { loai: 'sua_khoan'; id: number; amount?: number; name?: string }
  | { loai: 'xoa_khoan'; id: number }
  | { loai: 'them_no'; no: No }
  | { loai: 'sua_no'; id: number; monthlyPayment?: number; monthsLeft?: number; name?: string }
  | { loai: 'xoa_no'; id: number }
  | { loai: 'so_du'; soDuDau: number }
  /** Đặt tổng chi tiêu của một ngày (soTien null = xóa ngày đó). */
  | { loai: 'chi_ngay'; ngay: string; soTien: number | null };

export class LoiThayDoi extends Error {}

const soHuuHan = (x: number) => Number.isFinite(x) && Math.abs(x) <= 1e11;

/** Trả hồ sơ mới (không sửa hồ sơ cũ). Số không hợp lệ hoặc id không có thì báo lỗi. */
export function ap_dung(hoSo: HoSo, td: ThayDoi): HoSo {
  switch (td.loai) {
    case 'them_khoan':
      if (!soHuuHan(td.khoan.amount) || td.khoan.amount === 0) throw new LoiThayDoi('Số tiền không hợp lệ.');
      return { ...hoSo, khoan: [...hoSo.khoan, td.khoan] };
    case 'sua_khoan': {
      const k = hoSo.khoan.find((x) => x.id === td.id);
      if (!k) throw new LoiThayDoi('Không tìm thấy khoản này.');
      if (td.amount !== undefined && (!soHuuHan(td.amount) || td.amount === 0)) throw new LoiThayDoi('Số tiền không hợp lệ.');
      return {
        ...hoSo,
        khoan: hoSo.khoan.map((x) => (x.id === td.id ? { ...x, amount: td.amount ?? x.amount, name: td.name ?? x.name } : x)),
      };
    }
    case 'xoa_khoan':
      if (!hoSo.khoan.some((x) => x.id === td.id)) throw new LoiThayDoi('Không tìm thấy khoản này.');
      return { ...hoSo, khoan: hoSo.khoan.filter((x) => x.id !== td.id) };
    case 'them_no':
      if (!soHuuHan(td.no.monthlyPayment) || td.no.monthlyPayment <= 0 || !Number.isInteger(td.no.monthsLeft) || td.no.monthsLeft < 1) {
        throw new LoiThayDoi('Khoản nợ cần số tiền mỗi tháng và số kỳ còn lại.');
      }
      return { ...hoSo, no: [...hoSo.no, td.no] };
    case 'sua_no': {
      const n = hoSo.no.find((x) => x.id === td.id);
      if (!n) throw new LoiThayDoi('Không tìm thấy khoản nợ này.');
      if (td.monthlyPayment !== undefined && (!soHuuHan(td.monthlyPayment) || td.monthlyPayment <= 0)) throw new LoiThayDoi('Số tiền không hợp lệ.');
      if (td.monthsLeft !== undefined && (!Number.isInteger(td.monthsLeft) || td.monthsLeft < 1 || td.monthsLeft > 120)) {
        throw new LoiThayDoi('Số kỳ còn lại phải từ 1 đến 120.');
      }
      return {
        ...hoSo,
        no: hoSo.no.map((x) =>
          x.id === td.id
            ? { ...x, monthlyPayment: td.monthlyPayment ?? x.monthlyPayment, monthsLeft: td.monthsLeft ?? x.monthsLeft, name: td.name ?? x.name }
            : x,
        ),
      };
    }
    case 'xoa_no':
      if (!hoSo.no.some((x) => x.id === td.id)) throw new LoiThayDoi('Không tìm thấy khoản nợ này.');
      return { ...hoSo, no: hoSo.no.filter((x) => x.id !== td.id) };
    case 'so_du':
      if (!soHuuHan(td.soDuDau)) throw new LoiThayDoi('Số dư không hợp lệ.');
      return { ...hoSo, soDuDau: td.soDuDau };
    case 'chi_ngay': {
      if (!NGAY.test(td.ngay) || Number.isNaN(new Date(`${td.ngay}T00:00:00`).getTime())) throw new LoiThayDoi('Ngày không hợp lệ.');
      if (td.soTien !== null && (!Number.isInteger(td.soTien) || td.soTien < 0 || td.soTien > CHI_NGAY_TOI_DA)) {
        throw new LoiThayDoi('Số tiền chi trong ngày không hợp lệ.');
      }
      const con = (hoSo.chiNgay ?? []).filter((c) => c.ngay !== td.ngay);
      const moi = td.soTien === null ? con : [...con, { ngay: td.ngay, soTien: td.soTien }];
      return { ...hoSo, chiNgay: moi.sort((a, b) => a.ngay.localeCompare(b.ngay)) };
    }
  }
}
