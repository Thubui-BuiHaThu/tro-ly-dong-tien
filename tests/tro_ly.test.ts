/// <reference types="node" />
// Công cụ của trợ lý chat: code tính đúng, thiếu thông tin thì báo để AI hỏi lại, luu_khoan không lưu gì.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HO_SO_LINH } from '../src/linh';
import { CONG_CU, LoiCongCu, chay_cong_cu, dong_db, ho_so_tu_db, kiem_tra_ho_so, kiem_tra_khoan } from '../src/tro_ly';

const HOM_NAY = new Date(2026, 11, 2);
const chay = (ten: string, args: unknown) => chay_cong_cu(ten, args, HO_SO_LINH, HOM_NAY);

describe('Danh sách công cụ theo plan-moi', () => {
  it('Có đúng 8 công cụ (thêm luu_chi_ngay cho chi tiêu theo ngày), không có doi_ke_hoach', () => {
    assert.deepEqual(
      CONG_CU.map((c) => c.name).sort(),
      ['du_bao', 'luu_chi_ngay', 'luu_khoan', 'mo_phong_mua', 'soi_uu_dai', 'tam_trang', 'tao_ke_hoach', 'tao_nhac_no'],
    );
  });
});

describe('Công cụ tính toán trả số của code', () => {
  it('du_bao: số dư khớp bảng Linh', () => {
    const r = chay('du_bao', {}).result as { months: { month: string; balanceEnd: string }[] };
    assert.equal(r.months.length, 12);
    assert.deepEqual(r.months.slice(0, 6).map((m) => m.balanceEnd), ['500.000', '1.000.000', '1.500.000', '3.000.000', '6.000.000', '9.000.000']);
    assert.deepEqual([r.months[0].month, r.months[1].month, r.months[11].month], ['12/2026', '1/2027', '11/2027']);
  });

  it('tam_trang: T1 Ổn 1,14, T4 Thoải mái 1,43', () => {
    const r = chay('tam_trang', {}).result as { months: { index: number; mood: string; dailyBudget: number }[] };
    assert.deepEqual([r.months[0].mood, r.months[0].index, r.months[0].dailyBudget], ['Ổn', 1.14, 133_000]);
    assert.deepEqual([r.months[3].mood, r.months[3].index], ['Thoải mái', 1.43]);
  });

  it('mo_phong_mua: laptop 6tr góp 3 tháng 3% trên gốc → Vượt sức, gợi ý chờ tới cuối 6/2027', () => {
    const kq = chay('mo_phong_mua', { gia: 6_000_000, cach: 'tra_gop', cach_tinh_lai: 'goc_ban_dau', so_ky: 3, lai_thang_phan_tram: 3 });
    const r = kq.result as {
      verdict: string; paymentEachMonth: number; balancesEnd: number[]; negativeMonths: string[];
      waitAndPayCash: { buyAtEndOfMonth: number; buyAtEndOfMonthLabel: string };
    };
    assert.deepEqual(r.negativeMonths, ['12/2026', '1/2027', '2/2027', '3/2027', '4/2027']);
    assert.equal(r.verdict, 'Vượt sức');
    assert.equal(r.paymentEachMonth, 2_180_000);
    assert.equal(r.balancesEnd[0], -1_680_000);
    assert.equal(r.waitAndPayCash.buyAtEndOfMonth, 7);
    assert.equal(r.waitAndPayCash.buyAtEndOfMonthLabel, '6/2027');
    assert.equal(kq.simulation?.verdict, 'Vượt sức');
  });

  it('soi_uu_dai: lãi 0% phí 80k → 27%/năm', () => {
    const r = chay('soi_uu_dai', {
      ten: 'Laptop', gia: 6_000_000, so_ky: 6, lai_thang_phan_tram: 0, cach_tinh_lai: 'none', phi_thang: 80_000, phi_truoc: 0,
      noi_dung: 'Laptop 6tr, trả góp 6 tháng lãi 0%, phí 80k/tháng',
    }).result as { realYearlyRatePercent: number; verdict: string; redFlags: string[] };
    assert.equal(r.realYearlyRatePercent, 27);
    assert.equal(r.verdict, 'Vượt sức');
    assert.deepEqual(r.redFlags, []);
  });
});

describe('Thiếu thông tin thì báo để AI hỏi lại, không đoán', () => {
  const loi = (ten: string, args: unknown) => assert.throws(() => chay(ten, args), LoiCongCu);

  it('Trả góp thiếu số kỳ hoặc lãi', () => {
    loi('mo_phong_mua', { gia: 6_000_000, cach: 'tra_gop', cach_tinh_lai: 'goc_ban_dau', lai_thang_phan_tram: 3 });
    loi('mo_phong_mua', { gia: 6_000_000, cach: 'tra_gop', cach_tinh_lai: 'du_no_giam_dan', so_ky: 6 });
    loi('mo_phong_mua', { cach: 'mua_ngay' });
  });

  it('"Lãi 3%/tháng" mà chưa nói cách tính → hỏi lại; lãi 0% thì không cần', () => {
    loi('mo_phong_mua', { gia: 6e6, cach: 'tra_gop', so_ky: 3, lai_thang_phan_tram: 3, cach_tinh_lai: 'chua_ro' });
    loi('mo_phong_mua', { gia: 6e6, cach: 'tra_gop', so_ky: 3, lai_thang_phan_tram: 3 });
    const r = chay('mo_phong_mua', { gia: 6e6, cach: 'tra_gop', so_ky: 6, lai_thang_phan_tram: 0, cach_tinh_lai: 'chua_ro' }).result as { paymentEachMonth: number };
    assert.equal(r.paymentEachMonth, 1_000_000);
  });

  it('Ưu đãi có lãi mà chưa rõ cách tính', () => {
    loi('soi_uu_dai', { gia: 6e6, so_ky: 6, lai_thang_phan_tram: 3, cach_tinh_lai: 'unknown', phi_thang: 0, phi_truoc: 0, noi_dung: '' });
  });

  it('Nợ thiếu số kỳ, khoản thiếu số tiền', () => {
    loi('luu_khoan', { items: [{ loai: 'debt', ten: 'Điện thoại', so_tien: 1_500_000 }] });
    loi('luu_khoan', { items: [{ loai: 'fixed', ten: 'Tiền trọ' }] });
    loi('tao_nhac_no', {});
  });
});

describe('luu_khoan chỉ đề xuất, không lưu', () => {
  it('Trả thẻ chờ xác nhận với số đã kiểm tra', () => {
    const kq = chay('luu_khoan', { items: [{ loai: 'debt', ten: 'Khóa tiếng Anh', so_tien: 1_000_000, so_thang: 3 }] });
    assert.equal((kq.result as { status: string }).status, 'cho_nguoi_dung_xac_nhan');
    assert.deepEqual(kq.pendingItems, [
      { loai: 'debt', ten: 'Khóa tiếng Anh', so_tien: 1_000_000, so_thang: 3, thang_bat_dau: 1, ngay_den_han: null },
    ]);
  });

  it('Đổi ra dòng database: nợ vào debts, chi cố định vào cashflows với số âm', () => {
    assert.deepEqual(dong_db(kiem_tra_khoan({ loai: 'debt', ten: 'Điện thoại', so_tien: 1_500_000, so_thang: 4, ngay_den_han: 10 })), {
      bang: 'debts',
      row: { name: 'Điện thoại', monthly_payment: 1_500_000, months_left: 4, due_day: 10 },
    });
    assert.deepEqual(dong_db(kiem_tra_khoan({ loai: 'fixed', ten: 'Gym', so_tien: 500_000 })), {
      bang: 'cashflows',
      row: { type: 'fixed', name: 'Gym', amount: -500_000, start_month: 1, end_month: null },
    });
    assert.equal(dong_db(kiem_tra_khoan({ loai: 'one_off', ten: 'Sửa xe', so_tien: 800_000, thang_bat_dau: 2 })).row.end_month, 2);
  });

  it('Khoản đã lưu được tính vào dự báo', () => {
    const hoSo = ho_so_tu_db(HO_SO_LINH, [], [{ name: 'Xe máy', monthly_payment: 1_000_000, months_left: 2, due_day: null }]);
    const r = chay_cong_cu('du_bao', {}, hoSo, HOM_NAY).result as { months: { balanceEnd: string }[] };
    assert.equal(r.months[0].balanceEnd, 'Thiếu 500.000 (cộng dồn 500.000)');
  });
});

describe('Đề xuất cần Đồng ý', () => {
  it('tao_ke_hoach: laptop 6tr mua cuối tháng 7 của dự báo (6/2027)', () => {
    const kq = chay('tao_ke_hoach', { ten: 'Laptop', gia: 6_000_000 });
    assert.equal(kq.proposedAction?.plan?.buy_month, 7);
    assert.equal(kq.proposedAction?.plan?.target_amount, 6_000_000);
  });

  it('tao_nhac_no ngày 5: 4 kỳ điện thoại + 3 kỳ học phí', () => {
    const kq = chay('tao_nhac_no', { ngay_tra: 5 });
    assert.equal(kq.proposedAction?.reminders.length, 7);
    assert.equal(kq.proposedAction?.reminders[0].due_date, '2026-12-05');
  });
});

describe('Hồ sơ gửi từ app được kiểm tra', () => {
  it('Nhận hồ sơ Linh, từ chối hồ sơ sai', () => {
    assert.deepEqual(kiem_tra_ho_so(HO_SO_LINH).no.length, 2);
    assert.throws(() => kiem_tra_ho_so({ soDuDau: 0, khoan: [{ type: 'x', name: 'a', amount: 1 }], no: [] }));
    assert.throws(() => kiem_tra_ho_so({ soDuDau: 'nhiều', khoan: [], no: [] }));
  });
});
