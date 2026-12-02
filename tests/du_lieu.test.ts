/// <reference types="node" />
// Nạp dữ liệu Linh vào database và đọc lại phải ra đúng bảng kịch bản; lỗi Gemini báo bằng tiếng Việt rõ ràng.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HO_SO_LINH } from '../src/linh';
import { loi_tieng_viet } from '../src/loi_gemini';
import { du_bao, tam_trang } from '../src/tinh_toan';
import { HO_SO_TRONG, dong_tu_ho_so, ho_so_tu_db } from '../src/tro_ly';

describe('Nạp dữ liệu Linh', () => {
  const { cashflows, debts } = dong_tu_ho_so(HO_SO_LINH);

  it('4 khoản thu chi và 2 khoản nợ, chi là số âm', () => {
    assert.equal(cashflows.length, 4);
    assert.equal(debts.length, 2);
    assert.deepEqual(cashflows[1], { type: 'fixed', name: 'Tiền trọ', amount: -3_000_000, start_month: 1, end_month: null });
    assert.deepEqual(debts[0], { name: 'Điện thoại trả sau', monthly_payment: 1_500_000, months_left: 4, due_day: null });
  });

  it('Đọc lại từ database ra đúng số dư và tâm trạng như dữ liệu gốc', () => {
    const hoSo = ho_so_tu_db(HO_SO_TRONG, cashflows, debts);
    assert.deepEqual(du_bao(hoSo), du_bao(HO_SO_LINH));
    assert.deepEqual(tam_trang(hoSo), tam_trang(HO_SO_LINH));
  });
});

describe('Lỗi Gemini bằng tiếng Việt', () => {
  it('Quá số lượt mỗi phút: báo chờ đúng số giây', () => {
    const e = loi_tieng_viet(
      429,
      'too_many_requests',
      'Rate limit exceeded for model gemini-3.5-flash-lite (limit: 15 requests per minute on Free Tier). Please retry in 18s or upgrade your tier.',
    );
    assert.equal(e.status, 429);
    assert.equal(e.retryAfter, 18);
    assert.match(e.message, /hết lượt dùng.*khoảng 18 giây/);
  });

  it('Hết lượt trong ngày: báo thử lại ngày mai', () => {
    const e = loi_tieng_viet(429, 'quota_exceeded', 'Quota exceeded: requests per day limit on Free Tier.');
    assert.match(e.message, /hết lượt miễn phí của hôm nay.*ngày mai/);
  });

  it('Không có thông tin thời gian: chờ khoảng 1 phút', () => {
    assert.match(loi_tieng_viet(429, undefined).message, /khoảng 1 phút/);
  });

  it('Các lỗi khác vẫn là tiếng Việt', () => {
    assert.match(loi_tieng_viet(403, 'permission_denied').message, /tạm thời không dùng được/);
    assert.match(loi_tieng_viet(500, undefined).message, /trục trặc/);
  });
});
