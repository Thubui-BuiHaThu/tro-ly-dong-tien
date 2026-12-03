// Sửa các lỗi kiểm thử đầu-cuối tìm ra (kiem-thu/e2e/bao-cao.md): lưu trùng khi gửi lại cùng khoản,
// gợi ý để dành có nút Đồng ý ở Tổng quan, /api/health chỉ trả ok.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GET } from '../api/health';
import { COT_SO_SANH, dong_trung, ten_giong } from '../src/kiem_chat';
import { goi_y_de_danh } from '../src/suc_khoe';
import type { HoSo } from '../src/tinh_toan';

describe('Chống lưu trùng: tên khoản so theo nghĩa', () => {
  const cot = [...COT_SO_SANH.cashflows];
  const dong = { type: 'fixed', name: 'tiền điện nước', amount: -800_000, start_month: 1, end_month: null };

  it('Cùng khoản, tên khác hoa thường / thêm từ chung: là trùng', () => {
    for (const ten of ['Tiền điện nước', 'Điện nước', 'tiền điện nước mỗi tháng', 'Hóa đơn điện nước', 'TIỀN ĐIỆN NƯỚC']) {
      assert.ok(dong_trung({ ...dong, name: ten }, dong, cot), ten);
    }
  });

  it('Khác tên thật sự, khác số tiền hoặc tháng: không trùng', () => {
    assert.ok(!dong_trung({ ...dong, name: 'Tiền nhà' }, dong, cot));
    assert.ok(!dong_trung({ ...dong, name: 'Internet' }, dong, cot));
    assert.ok(!dong_trung({ ...dong, amount: -900_000 }, dong, cot));
    assert.ok(!dong_trung({ ...dong, end_month: 6 }, dong, cot));
    assert.ok(!ten_giong('Netflix', 'Phòng gym'));
    assert.ok(!ten_giong('Trả góp điện thoại', 'Trả góp xe máy'));
  });

  it('Nợ: cùng tên theo nghĩa, cùng số tiền và số kỳ là trùng', () => {
    const no = { name: 'Trả góp điện thoại', monthly_payment: 1_200_000, months_left: 10 };
    assert.ok(dong_trung({ ...no, name: 'trả góp Điện thoại' }, no, [...COT_SO_SANH.debts]));
    assert.ok(!dong_trung({ ...no, months_left: 9 }, no, [...COT_SO_SANH.debts]));
  });
});

const hoSo = (thu: number, sinhHoat: number, soDu = 0): HoSo => ({
  soDuDau: soDu,
  khoan: [
    { id: 1, type: 'income', name: 'Lương', amount: thu },
    { id: 2, type: 'living', name: 'Chi sinh hoạt', amount: -sinhHoat },
  ],
  no: [],
});

describe('Gợi ý để dành khi dư nhiều (nút Đồng ý ở Tổng quan)', () => {
  const homNay = new Date(2026, 11, 3);

  it('Thu 20tr, chi 2,5tr: cả 12 tháng Thoải mái, gợi ý nửa phần dư xấu nhất, làm tròn xuống 100k', () => {
    const g = goi_y_de_danh(hoSo(20_000_000, 2_500_000, 10_000_000), homNay);
    assert.ok(g);
    // Trường hợp xấu: chi 2,5tr × 1,15 = 2.875.000 → dư 17.125.000 → một nửa 8.562.500 → 8.500.000.
    assert.equal(g.moiThang, 8_500_000);
    assert.equal(g.soThang, 12);
    assert.equal(g.type, 'saving_plan');
    assert.deepEqual(g.plan?.monthly_saving, Array(12).fill(8_500_000));
    assert.equal(g.plan?.target_amount, 102_000_000);
    assert.equal(g.reminders.length, 12);
    assert.equal(g.reminders[0].due_date, '2026-12-31');
    assert.match(g.reminders[0].title, /Để dành 8\.500\.000đ vào quỹ dự phòng/);
  });

  it('Không gợi ý khi có tháng không Thoải mái, thiếu dữ liệu, hoặc phần để dành quá nhỏ', () => {
    assert.equal(goi_y_de_danh(hoSo(3_000_000, 6_000_000), homNay), null);
    assert.equal(goi_y_de_danh({ soDuDau: 0, khoan: [], no: [] }, homNay), null);
    // Thoải mái nhưng dư xấu nhất 93.000đ, một nửa dưới 100.000đ.
    assert.equal(goi_y_de_danh(hoSo(300_000, 180_000), homNay), null);
    assert.equal(goi_y_de_danh(hoSo(7_000_000, 4_000_000), homNay)?.moiThang, 1_200_000);
  });
});

describe('/api/health chỉ trả ok', () => {
  it('Không trả thông tin cấu hình hay biến môi trường', async () => {
    const r = GET();
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  });
});
