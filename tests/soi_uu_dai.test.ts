/// <reference types="node" />
// Luồng soi ưu đãi, phần code: kỳ trả, lãi thật, kết luận trên dòng tiền Linh, dấu hiệu rủi ro, đề xuất.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HO_SO_LINH } from '../src/linh';
import {
  type UuDai,
  cac_ky_tra,
  cac_so_tien,
  co_trong_chu,
  de_xuat_hanh_dong,
  gop_dau_hieu,
  kiem_tra_uu_dai,
  lich_de_danh,
  ngay_cua_thang,
  phan_tich,
  soi_dau_hieu,
} from '../src/soi_uu_dai';

// "Laptop 6tr, trả góp 6 tháng lãi 0%, phí 80k/tháng"
const LAI_0_PHI_80K: UuDai = {
  product: 'Laptop',
  price: 6_000_000,
  months: 6,
  interestRate: 0,
  interestBasis: 'none',
  monthlyFee: 80_000,
  upfrontFee: 0,
  promises: ['lãi 0%'],
};

const lamTron2 = (x: number) => Math.round(x * 100) / 100;

describe('Ưu đãi "lãi 0%, phí 80k/tháng" trên dòng tiền của Linh', () => {
  const pt = phan_tich(HO_SO_LINH, LAI_0_PHI_80K);

  it('Mỗi tháng trả 1.080.000, tốn thêm 480.000', () => {
    assert.deepEqual(pt.cacKy, Array(6).fill(1_080_000));
    assert.equal(pt.tonThem, 480_000);
  });

  it('Lãi thật khoảng 27%/năm', () => {
    assert.equal(lamTron2(pt.laiNam), 0.27);
  });

  it('Kết luận Vượt sức, tháng 1 âm 580.000', () => {
    assert.equal(pt.ketQua.verdict, 'not_yet');
    assert.equal(pt.ketQua.balances[0], -580_000);
  });

  it('Tâm trạng 3 tháng đầu báo động', () => {
    // (10tr − 3,5tr − 2,5tr − 1,08tr) ÷ 3,5tr = 0,83
    assert.deepEqual(pt.tamTrang.slice(0, 3).map((t) => t.muc), ['alert', 'alert', 'alert']);
    assert.equal(lamTron2(pt.tamTrang[0].chiSo ?? NaN), 0.83);
  });

  it('Cách khác: mua tiền mặt cuối tháng 7 (6/2027) là Căng (trường hợp xấu T1–T3 thiếu), tháng sớm nhất mà từ lúc mua trường hợp xấu không âm', () => {
    // Cuối tháng 6 trường hợp xấu còn 5,85tr − 6tr < 0; cuối tháng 7 còn 8,325tr − 6tr ≥ 0.
    assert.equal(pt.choMua?.thangMua, 7);
    assert.ok(pt.choMua?.balancesXau.slice(6).every((b) => b >= 0));
    assert.equal(pt.choMua?.verdict, 'consider');
  });
});

describe('Kỳ trả theo cách tính lãi', () => {
  it('"Lãi 3%/tháng" trên gốc: 1.180.000/tháng, khoảng 59%/năm', () => {
    const u = { ...LAI_0_PHI_80K, interestRate: 0.03, interestBasis: 'flat' as const, monthlyFee: 0 };
    assert.deepEqual(cac_ky_tra(u), Array(6).fill(1_180_000));
    assert.equal(lamTron2(phan_tich(HO_SO_LINH, u).laiNam), 0.59);
  });

  it('Dư nợ giảm dần 3%/tháng: lãi thật đúng 36%/năm', () => {
    const u = { ...LAI_0_PHI_80K, interestRate: 0.03, interestBasis: 'reducing' as const, monthlyFee: 0 };
    assert.ok(Math.abs(phan_tich(HO_SO_LINH, u).laiNam - 0.36) < 1e-9);
  });

  it('Phí trả trước làm lãi thật cao hơn', () => {
    const coPhi = phan_tich(HO_SO_LINH, { ...LAI_0_PHI_80K, upfrontFee: 300_000 });
    assert.ok(coPhi.laiNam > phan_tich(HO_SO_LINH, LAI_0_PHI_80K).laiNam);
    assert.equal(coPhi.tonThem, 780_000);
  });

  it('Kiểm tra số người dùng sửa', () => {
    assert.equal(kiem_tra_uu_dai(LAI_0_PHI_80K), null);
    assert.notEqual(kiem_tra_uu_dai({ ...LAI_0_PHI_80K, price: 0 }), null);
    assert.notEqual(kiem_tra_uu_dai({ ...LAI_0_PHI_80K, months: 2.5 }), null);
    assert.notEqual(kiem_tra_uu_dai({ ...LAI_0_PHI_80K, monthlyFee: -1 }), null);
  });
});

describe('Dấu hiệu rủi ro do code tìm', () => {
  it('Quảng cáo laptop bình thường: không có dấu hiệu', () => {
    assert.deepEqual(soi_dau_hieu('Laptop 6tr, trả góp 6 tháng lãi 0%, phí 80k/tháng'), []);
  });

  it('Tin nhắn vay đòi phí trước, hỏi OTP, có link lạ: đủ 3 dấu hiệu', () => {
    const tin =
      'Chúc mừng bạn được duyệt khoản vay 20 triệu! Vui lòng chuyển phí bảo hiểm 500k trước để giải ngân. ' +
      'Đọc mã OTP cho nhân viên và đăng nhập tại vay-nhanh.xyz/nhan-tien';
    const loai = soi_dau_hieu(tin).map((d) => d.kind).sort();
    assert.deepEqual(loai, ['asks_password_otp', 'strange_link', 'upfront_fee']);
  });

  it('Nhận ra chữ không dấu', () => {
    assert.deepEqual(soi_dau_hieu('gui ma otp cho minh nhe').map((d) => d.kind), ['asks_password_otp']);
  });

  it('Gộp dấu hiệu của AI và code, không trùng loại', () => {
    const gop = gop_dau_hieu(
      [{ kind: 'strange_link', detail: 'AI' }, { kind: 'other', detail: 'Hối thúc' }],
      [{ kind: 'strange_link', detail: 'code' }, { kind: 'other', detail: 'Khác' }],
    );
    assert.deepEqual(gop.map((d) => d.detail), ['AI', 'Hối thúc', 'Khác']);
  });
});

describe('Đề xuất hành động', () => {
  const homNay = new Date(2026, 11, 2); // 2/12/2026, T1 = tháng 12/2026
  const pt = phan_tich(HO_SO_LINH, LAI_0_PHI_80K);

  it('Ngày theo tháng: cuối tháng và ngày lớn hơn số ngày của tháng', () => {
    assert.equal(ngay_cua_thang(homNay, 1, 31), '2026-12-31');
    assert.equal(ngay_cua_thang(homNay, 3, 31), '2027-02-28');
    assert.equal(ngay_cua_thang(homNay, 2, 5), '2027-01-05');
  });

  it('Để dành phần dư mỗi tháng: đủ 6 triệu cuối T5, T6 giữ lại làm dự phòng', () => {
    assert.deepEqual(lich_de_danh(HO_SO_LINH, 6_000_000, 6), [500_000, 500_000, 500_000, 1_500_000, 3_000_000, 0]);
  });

  it('Trả góp Vượt sức → kế hoạch để dành, mua cuối tháng 7 (6/2027), nhắc để dành và nhắc mua', () => {
    const hd = de_xuat_hanh_dong(HO_SO_LINH, LAI_0_PHI_80K, pt, homNay, null);
    assert.equal(hd.type, 'saving_plan');
    assert.equal(hd.plan?.buy_month, 7);
    assert.equal(hd.plan?.target_amount, 6_000_000);
    assert.equal(hd.plan?.start_date, '2026-12-01');
    // 5 tháng để dành + 1 nhắc mua
    assert.equal(hd.reminders.length, 6);
    assert.deepEqual(hd.reminders.at(-1), { title: 'Mua Laptop bằng tiền mặt: 6.000.000 ₫', due_date: '2027-06-30' });
  });

  it('Có ngày trả nợ → thêm nhắc cho 4 kỳ điện thoại và 3 kỳ học phí', () => {
    const hd = de_xuat_hanh_dong(HO_SO_LINH, LAI_0_PHI_80K, pt, homNay, 5);
    const nhacNo = hd.reminders.filter((r) => r.title.startsWith('Trả '));
    assert.equal(nhacNo.length, 7);
    assert.ok(nhacNo.some((r) => r.due_date === '2027-03-05'));
  });

  it('Trả góp ổn → lịch nhắc các kỳ trả góp, không có kế hoạch để dành', () => {
    const giau = { ...HO_SO_LINH, soDuDau: 20_000_000 };
    const ptGiau = phan_tich(giau, LAI_0_PHI_80K);
    assert.equal(ptGiau.ketQua.verdict, 'buy');
    const hd = de_xuat_hanh_dong(giau, LAI_0_PHI_80K, ptGiau, homNay, 10);
    assert.equal(hd.type, 'installment');
    assert.equal(hd.plan, null);
    assert.equal(hd.reminders.filter((r) => r.title.startsWith('Trả góp Laptop')).length, 6);
  });
});

describe('Số tiền có trong chữ gốc', () => {
  it('Hiểu "tr", "k", "củ", "1tr5", dấu chấm hàng nghìn', () => {
    assert.deepEqual(cac_so_tien('Laptop 6tr, phí 80k/tháng'), [6_000_000, 80_000]);
    assert.deepEqual(cac_so_tien('trả 1tr5 mỗi tháng, vay 2 củ'), [1_500_000, 2_000_000]);
    assert.deepEqual(cac_so_tien('chỉ 1.080.000đ/tháng, giá 1,5 triệu'), [1_080_000, 1_500_000]);
  });

  it('Số AI tự suy ra (1.000.000) không có trong quảng cáo thì không hiện là "quảng cáo ghi"', () => {
    const chu = 'Laptop 6tr, trả góp 6 tháng lãi 0%, phí 80k/tháng';
    assert.equal(co_trong_chu(chu, 1_000_000), false);
    assert.equal(co_trong_chu(chu, 6_000_000), true);
    assert.equal(co_trong_chu('Góp chỉ 1.080.000đ/tháng', 1_080_000), true);
    assert.equal(co_trong_chu(chu, 0), false);
  });
});
