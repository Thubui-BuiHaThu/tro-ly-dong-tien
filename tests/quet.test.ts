/// <reference types="node" />
// API công khai /api/v1/scan: dòng tiền tuỳ chọn, kết quả dựng bằng đúng code của app.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type DaDoc, LoiDauVao, doc_dong_tien, ket_qua_quet } from '../src/quet';
import { giay_cho } from '../src/gioi_han';
import { type UuDai, co_ngu_canh_vay, phan_tich } from '../src/soi_uu_dai';
import { du_bao, ly_do_ket_luan, mo_phong_mua } from '../src/tinh_toan';
import { HO_SO_LINH } from '../src/linh';

const LINH_API = {
  monthlyIncome: 10_000_000,
  monthlyFixedCosts: 3_500_000,
  monthlyLivingCosts: 3_500_000,
  debts: [
    { name: 'Điện thoại trả sau', monthlyPayment: 1_500_000, monthsLeft: 4 },
    { name: 'Khóa tiếng Anh', monthlyPayment: 1_000_000, monthsLeft: 3 },
  ],
};

const laptop: DaDoc = {
  status: 'ok',
  question: '',
  missing: [],
  offer: { product: 'Laptop', price: 6_000_000, months: 6, interestRate: 0, interestBasis: 'none', monthlyFee: 80_000, upfrontFee: 0, promises: ['lãi 0%'] },
  monthlyPaymentStated: 0,
  interestBasisRead: 'none',
  redFlags: [],
  sourceText: 'Laptop 6tr, trả góp 6 tháng lãi 0%, phí 80k/tháng',
};

describe('Dòng tiền gửi qua API', () => {
  it('Dòng tiền kiểu Linh cho đúng số dư như dữ liệu Linh', () => {
    assert.deepEqual(du_bao(doc_dong_tien(LINH_API)!).map((t) => t.balance), du_bao(HO_SO_LINH).map((t) => t.balance));
  });

  it('Không gửi thì null; gửi sai thì báo lỗi rõ', () => {
    assert.equal(doc_dong_tien(undefined), null);
    assert.throws(() => doc_dong_tien({ monthlyIncome: -1, monthlyFixedCosts: 0, monthlyLivingCosts: 0 }), LoiDauVao);
    assert.throws(() => doc_dong_tien({ ...LINH_API, debts: [{ monthlyPayment: 1 }] }), /monthsLeft/);
    assert.throws(() => doc_dong_tien('10tr'), /object/);
  });
});

describe('Kết quả quét', () => {
  it('Laptop 0% phí 80k: lãi thật 27%/năm, rủi ro thấp, không có kết luận khi thiếu dòng tiền', () => {
    const kq = ket_qua_quet(laptop, null);
    assert.equal(kq.realCost?.realYearlyRatePercent, 27);
    assert.equal(kq.realCost?.extraCost, 480_000);
    assert.equal(kq.fraudRisk.level, 'thap');
    assert.equal(kq.borrowingCost?.level, 'cao');
    assert.equal(kq.verdict, null);
    assert.match(String(kq.notes[0]), /cashflow/);
  });

  it('Có dòng tiền: kết luận giống hệt màn Soi ưu đãi của app', () => {
    const kq = ket_qua_quet(laptop, doc_dong_tien(LINH_API));
    const app = phan_tich(HO_SO_LINH, laptop.offer as UuDai);
    assert.equal(kq.verdict?.code, app.ketQua.verdict);
    assert.equal(kq.verdict?.label, 'Vượt sức');
    assert.deepEqual(kq.verdict?.balancesEnd, app.ketQua.balances.map(Math.round));
  });

  it('Tin nhắn lừa đảo thiếu số kỳ: vẫn trả dấu hiệu và rủi ro, không tính lãi', () => {
    const tin: DaDoc = {
      ...laptop,
      status: 'need_more_info',
      question: 'Trả trong mấy tháng?',
      missing: ['months'],
      offer: { ...laptop.offer, months: 0, monthlyFee: 0, upfrontFee: 1_500_000 },
      redFlags: [{ kind: 'upfront_fee', detail: 'Đòi phí trước' }],
      sourceText: 'Vay 30tr duyệt ngay, chuyển phí 1tr5 trước để giải ngân, gửi mã OTP, vào vaynhanh-24h.xyz',
    };
    const kq = ket_qua_quet(tin, doc_dong_tien(LINH_API));
    assert.equal(kq.realCost, null);
    assert.equal(kq.verdict, null);
    assert.equal(kq.fraudRisk.level, 'cao');
    assert.equal(kq.fraudRisk.scamType, 'lua_otp');
    assert.equal(kq.borrowingCost.label, 'Chưa rõ');
    assert.equal(kq.borrowingCost.realYearlyRatePercent, null);
    assert.deepEqual(kq.domains, ['vaynhanh-24h.xyz']);
    assert.ok(!JSON.stringify(kq).includes('Vay 30tr duyệt ngay'));
  });
});

describe('Giới hạn mỗi phút', () => {
  it('11 lượt trong 60 giây (giới hạn 10): chờ đến khi lượt thứ 2 hết hạn', () => {
    const now = new Date('2026-12-02T10:01:00Z');
    const luot = Array.from({ length: 11 }, (_, i) => new Date(now.getTime() - 55_000 + i * 5_000).toISOString());
    // Lượt [0] ở -55s, lượt [1] ở -50s: sau 10 giây còn 9 lượt, gọi thêm 1 là đủ 10.
    assert.equal(giay_cho(luot, now, 10), 10);
  });
});

describe('Lỗi từ lần chạy 30 mẫu', () => {
  it('Phí chuyển đổi trả góp ở cửa hàng không phải ngữ cảnh vay; tin vay đòi phí thì có', () => {
    assert.equal(co_ngu_canh_vay('Điện thoại 12.990.000đ trả góp 0%. Phí chuyển đổi trả góp 195.000đ thu một lần khi ký'), false);
    assert.equal(co_ngu_canh_vay('Chuyển phí bảo hiểm 2.000.000đ trước để được giải ngân'), true);
    assert.equal(co_ngu_canh_vay('Hỗ trợ vay 10tr, đóng trước phí hồ sơ 500k'), true);
  });
  it('Lý do kết luận do code viết: tai nghe 500k của Linh là Căng vì 12/2026 còn 0đ (tháng thật)', () => {
    const H = new Date(2026, 11, 3);
    const kq = mo_phong_mua(HO_SO_LINH, 500_000, { cach: 'mua_ngay' });
    assert.equal(kq.verdict, 'consider');
    assert.equal(
      ly_do_ket_luan(kq.balances, kq.thangMua, kq.balances, H),
      'Không thiếu, nhưng cuối 12/2026 (còn 0đ), 1/2027 (còn 500.000đ) còn dưới 1.000.000đ để dự phòng.',
    );
    const am = mo_phong_mua(HO_SO_LINH, 6_000_000, { cach: 'mua_ngay' }).balances;
    assert.match(ly_do_ket_luan(am, 1, am, H), /^Tiền không đủ ở 12\/2026 \(thiếu 5\.500\.000đ\)/);
  });
});
