// Tài khoản demo: Linh, 24 tuổi (nhân vật và số liệu giả định, theo plan.pdf).
import type { HoSo } from './tinh_toan.ts';

export const HO_SO_LINH: HoSo = {
  soDuDau: 0,
  khoan: [
    { type: 'income', name: 'Lương', amount: 10_000_000 },
    { type: 'fixed', name: 'Tiền trọ', amount: -3_000_000 },
    { type: 'living', name: 'Sinh hoạt', amount: -3_500_000 },
    { type: 'fixed', name: 'Phòng gym', amount: -500_000 },
  ],
  no: [
    { name: 'Điện thoại trả sau', monthlyPayment: 1_500_000, monthsLeft: 4 },
    { name: 'Khóa tiếng Anh trả góp', monthlyPayment: 1_000_000, monthsLeft: 3 },
  ],
};

export const GIA_LAPTOP = 6_000_000;
