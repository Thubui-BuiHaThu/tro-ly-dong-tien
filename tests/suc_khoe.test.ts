/// <reference types="node" />
// Sức khỏe tài chính: tháng tệ nhất, banner Báo động khi soi ưu đãi, câu dự phòng.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HO_SO_LINH } from '../src/linh';
import { so_la } from '../src/ops';
import { type UuDai, phan_tich } from '../src/soi_uu_dai';
import { cau_bao_dong, ly_do, so_lieu_suc_khoe, thang_bao_dong, thang_te_nhat, viec_nen_lam_du_phong } from '../src/suc_khoe';

const uu = (p: Partial<UuDai>): UuDai => ({
  product: 'Laptop',
  price: 6_000_000,
  months: 6,
  interestRate: 0,
  interestBasis: 'none',
  monthlyFee: 80_000,
  upfrontFee: 0,
  promises: [],
  ...p,
});

describe('Tháng tệ nhất của Linh', () => {
  const t = thang_te_nhat(HO_SO_LINH);

  it('T1 (chỉ số 1,14, mức Ổn): thu 10tr, cố định 3,5tr, nợ 2,5tr, còn 133.000đ/ngày', () => {
    assert.equal(t.thang, 1);
    assert.equal(t.nhanMuc, 'Ổn');
    assert.deepEqual([t.thu, t.chiCoDinh, t.traNo], [10_000_000, 3_500_000, 2_500_000]);
    assert.equal(t.cacNo[0].ten, 'Điện thoại trả sau');
    assert.equal(t.cacNo[0].hetSauThang, 4);
    assert.equal(t.thangKhaHon, 4);
  });

  it('Lý do do code viết có đủ số', () => {
    assert.equal(
      ly_do(t),
      'Thu 10.000.000đ trừ chi cố định 3.500.000đ, trả nợ 2.500.000đ (nhiều nhất là Điện thoại trả sau 1.500.000đ), còn 133.000đ/ngày so với 117.000đ/ngày bạn định tiêu (chỉ số 1,14).',
    );
  });

  it('Câu dự phòng chỉ dùng số có trong số liệu gửi AI', () => {
    const sl = so_lieu_suc_khoe(HO_SO_LINH);
    assert.deepEqual(so_la(viec_nen_lam_du_phong(t), sl), []);
    assert.deepEqual(so_la('Bạn nên cắt 20% chi tiêu', sl), ['20']);
  });
});

describe('Banner Báo động khi soi ưu đãi', () => {
  it('Laptop 6tr trả 3 kỳ: T1–T3 Báo động, nêu khoản trả góp và nợ đang trả', () => {
    const pt = phan_tich(HO_SO_LINH, uu({ months: 3, monthlyFee: 0 }));
    const bd = thang_bao_dong(HO_SO_LINH, pt);
    assert.deepEqual(bd.map((b) => b.thang), [1, 2, 3]);
    assert.equal(bd[0].traGop, 2_000_000);
    assert.equal(bd[0].daBaoDongTruoc, false);
    assert.equal(
      cau_bao_dong(bd[0], 'Laptop', new Date(2026, 11, 3)),
      '12/2026: còn 67.000đ/ngày (định tiêu 117.000đ/ngày), do trả góp Laptop 2.000.000đ cùng Điện thoại trả sau 1.500.000đ, Khóa tiếng Anh trả góp 1.000.000đ. Nếu không mua: Ổn.',
    );
  });

  it('Không tháng nào Báo động thì không có banner', () => {
    const pt = phan_tich(HO_SO_LINH, uu({ price: 600_000, months: 6, monthlyFee: 0 }));
    assert.deepEqual(thang_bao_dong(HO_SO_LINH, pt), []);
  });
});
