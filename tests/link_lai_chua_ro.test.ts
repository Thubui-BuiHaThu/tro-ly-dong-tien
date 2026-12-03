// Soi ưu đãi: link chỉ là dấu hiệu khi tên miền đáng ngờ; lãi / phí không ghi thì chưa rõ (null), không bao giờ coi là 0.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { viet_gon } from '../api/offer';
import { CAU_HOI_LAI, lam_sach_doc } from '../src/doc_uu_dai';
import { link_dang_ngo } from '../src/link';
import { LOI_NHAC_GIAY_PHEP, hai_nhan } from '../src/ops';
import { ket_qua_quet } from '../src/quet';
import { HO_SO_LINH } from '../src/linh';
import { chay_cong_cu } from '../src/tro_ly';
import { CHUA_RO_LAI, co_noi_so_ky, du_so, ghi_ro_lai_0, kiem_tra_uu_dai, lai_tu_tien_thang, soi_dau_hieu } from '../src/soi_uu_dai';

const loai = (chu: string) => soi_dau_hieu(chu).map((d) => d.kind).sort();
const SEASY = 'Seasy - vay nhanh 5 triệu, trả trong 12 tháng, duyệt online. Đăng ký tại https://www.facebook.com/SeasyVN/posts/12345?ref=ads';

describe('Link lạ: chỉ khi tên miền đáng ngờ', () => {
  it('Link của nền tảng lớn (Facebook, Shopee, Lazada, Tiki, TikTok, Zalo) không phải dấu hiệu', () => {
    for (const s of [
      SEASY,
      'xem fb.com/seasy và fb.me/abc',
      'mua ở shopee.vn/dien-thoai-i.123 hoặc https://www.lazada.vn/products/x.html',
      'tiki.vn/laptop, https://vt.tiktok.com/ZS8x/, zalo.me/0901234567',
      'Trang chính thức https://ib.vietcombank.com.vn/ và momo.vn',
    ]) {
      assert.deepEqual(link_dang_ngo(s), [], s);
      assert.deepEqual(loai(s), [], s);
    }
  });

  it('Bắt link rút gọn, giả tên, viết gần giống, đuôi hay bị lạm dụng, địa chỉ IP', () => {
    const cac = (s: string) => link_dang_ngo(s).map((l) => l.loai);
    assert.deepEqual(cac('Xác nhận tại bit.ly/vay-ngay-24h'), ['rut_gon']);
    assert.deepEqual(cac('vào vietcombank-hotro.com để nhận tiền'), ['gia_ten']);
    assert.deepEqual(cac('https://facebook-xacminh.net/login'), ['gia_ten']);
    assert.deepEqual(cac('https://faceb00k.com/login'), ['gan_giong']);
    assert.deepEqual(cac('https://vietcornbank.com.vn'), ['gan_giong']);
    assert.deepEqual(cac('Đăng nhập vaynhanh-online.xyz'), ['duoi_xau']);
    assert.deepEqual(cac('http://103.45.6.7/vay'), ['ip']);
  });

  it('Không nhầm chữ thường là link ("Tp.HCM", "3.5%", email)', () => {
    assert.deepEqual(link_dang_ngo('Tp.HCM, v.v. lãi 3.5%/tháng, liên hệ hotro@seasy.vn'), []);
  });

  it('Câu giải thích tự nhiên, không phải "Có chứa đường liên kết Facebook URL"', () => {
    const d = soi_dau_hieu('Xác nhận tại bit.ly/vay-ngay-24h')[0];
    assert.equal(d.kind, 'strange_link');
    assert.match(d.detail, /link rút gọn, không biết trước sẽ mở ra trang nào/);
    assert.doesNotMatch(d.detail, /URL/);
  });

  it('Link facebook.com kèm đòi phí trước: chỉ bắt dấu hiệu đòi phí trước', () => {
    const s = 'Hồ sơ vay 10 triệu của bạn đã duyệt. Chuyển trước 500k phí hồ sơ để giải ngân, chi tiết tại https://www.facebook.com/hotrovay24h';
    assert.deepEqual(loai(s), ['upfront_fee']);
  });
});

describe('Nguy cơ lừa đảo: một dấu hiệu yếu là Thấp, kèm lời nhắc giấy phép', () => {
  it('Chỉ một link lạ: Thấp + nhắc kiểm tra giấy phép', () => {
    const n = hai_nhan(['strange_link'], null);
    assert.equal(n.luaDao.muc, 'thap');
    assert.equal(n.luaDao.loiNhac, LOI_NHAC_GIAY_PHEP);
    assert.match(LOI_NHAC_GIAY_PHEP, /giấy phép/);
  });

  it('Không có dấu hiệu nào: Thấp, không nhắc', () => {
    const n = hai_nhan([], null);
    assert.equal(n.luaDao.muc, 'thap');
    assert.equal(n.luaDao.loiNhac, null);
  });

  it('Dấu hiệu mạnh vẫn nâng mức như cũ', () => {
    assert.equal(hai_nhan(['upfront_fee'], null).luaDao.muc, 'trung_binh');
    assert.equal(hai_nhan(['upfront_fee'], null).luaDao.loiNhac, null);
    assert.equal(hai_nhan(['strange_link', 'asks_password_otp'], null).luaDao.muc, 'trung_binh');
    assert.equal(hai_nhan(['strange_link', 'asks_password_otp', 'upfront_fee'], null).luaDao.muc, 'cao');
  });
});

describe('Lãi / phí không ghi: chưa rõ, không bao giờ là 0', () => {
  // Kết quả AI cho quảng cáo Seasy: không ghi lãi, AI để 0 như chỗ trống.
  const AI_SEASY = {
    status: 'ok', product: 'Vay Seasy', price: 5_000_000, months: 12,
    interestStated: 'not_stated', interestRatePercentPerMonth: 0, interestBasis: 'unknown',
    monthlyFee: 0, upfrontFee: 0, feeAmountUnknown: false, monthlyPaymentStated: 0,
    promises: ['duyệt online'], redFlags: [{ kind: 'strange_link', detail: 'Có chứa đường liên kết Facebook URL' }],
    transcript: '', missing: [], question: '',
  };

  it('Seasy: lãi null, need_more_info, hỏi lãi suất hoặc số tiền trả mỗi tháng', () => {
    const r = lam_sach_doc(AI_SEASY, SEASY);
    assert.equal(r.offer.interestRate, null);
    assert.equal(r.status, 'need_more_info');
    assert.equal(r.interestNote, CHUA_RO_LAI);
    assert.equal(r.question, CAU_HOI_LAI);
    assert.match(r.question, /lãi suất.*số tiền phải trả mỗi tháng/);
    assert.equal(du_so(r.offer), false);
    assert.match(String(kiem_tra_uu_dai(r.offer)), /Chưa rõ lãi suất/);
  });

  it('AI nói "zero" nhưng quảng cáo không ghi "lãi 0%": vẫn chưa rõ', () => {
    const r = lam_sach_doc({ ...AI_SEASY, interestStated: 'zero' }, SEASY);
    assert.equal(r.offer.interestRate, null);
    assert.equal(r.status, 'need_more_info');
  });

  it('Chỉ 0% khi quảng cáo ghi rõ "lãi 0%"', () => {
    const chu = 'Laptop 25.990.000đ trả góp 12 tháng lãi suất 0%, không phí';
    const r = lam_sach_doc({ ...AI_SEASY, price: 25_990_000, interestStated: 'zero', redFlags: [] }, chu);
    assert.equal(r.offer.interestRate, 0);
    assert.equal(r.offer.interestBasis, 'none');
    assert.equal(r.status, 'ok');
    for (const s of ['lãi 0%', 'Lãi suất 0 %', 'trả góp 0%', 'không lãi', 'miễn lãi 6 tháng', 'lãi chỉ 0%']) assert.ok(ghi_ro_lai_0(s), s);
    for (const s of ['vay 5 triệu 12 tháng', 'lãi 0,8%/tháng', 'phí 0đ', 'giảm 10%']) assert.ok(!ghi_ro_lai_0(s), s);
  });

  it('Nhắc có phí mà không ghi số: phí null, hỏi số phí', () => {
    const chu = 'Tủ lạnh 9tr góp 9 tháng lãi 0%, có phí dịch vụ theo quy định';
    const r = lam_sach_doc({ ...AI_SEASY, price: 9_000_000, months: 9, interestStated: 'zero', feeAmountUnknown: true, redFlags: [] }, chu);
    assert.equal(r.offer.interestRate, 0);
    assert.equal(r.offer.monthlyFee, null);
    assert.equal(r.status, 'need_more_info');
    assert.match(r.question, /phí/);
  });

  it('Quảng cáo ghi số trả mỗi tháng: tự suy lãi, không hỏi', () => {
    const chu = 'Vay 5 triệu trả 12 tháng, mỗi tháng chỉ 520.000đ';
    const r = lam_sach_doc({ ...AI_SEASY, monthlyPaymentStated: 520_000, redFlags: [] }, chu);
    assert.equal(r.status, 'ok');
    assert.equal(r.interestStatus, 'suy_ra');
    // 520k - 5tr/12 = 103.333đ lãi mỗi tháng trên 5tr ≈ 2,07%/tháng.
    assert.ok(Math.abs((r.offer.interestRate ?? 0) - 0.020667) < 1e-4);
    assert.equal(lai_tu_tien_thang(5_000_000, 12, 520_000, 0).toFixed(4), '0.0207');
  });

  it('Số trả mỗi tháng AI đọc nhưng không có trong chữ: không dùng (tránh AI bịa)', () => {
    const r = lam_sach_doc({ ...AI_SEASY, monthlyPaymentStated: 520_000 }, SEASY);
    assert.equal(r.offer.interestRate, null);
  });

  it('API quét: lãi null, Chi phí vay "Chưa rõ", không có lãi thật 0%', () => {
    const r = lam_sach_doc(AI_SEASY, SEASY);
    const kq = ket_qua_quet({ ...r, redFlags: [], sourceText: SEASY }, null);
    assert.equal(kq.status, 'need_more_info');
    assert.equal(kq.extracted.interestRatePercentPerMonth, null);
    assert.equal(kq.extracted.interestNote, CHUA_RO_LAI);
    assert.equal(kq.realCost, null);
    assert.equal(kq.borrowingCost.label, 'Chưa rõ');
    assert.equal(kq.fraudRisk.level, 'thap');
    assert.deepEqual(kq.redFlags, []);
  });
});

describe('Câu giải thích viết "%"', () => {
  it('"36 phần trăm" → "36%"', () => {
    assert.equal(viet_gon('lãi thật khoảng 36 phần trăm mỗi năm, 2,5 Phần Trăm'), 'lãi thật khoảng 36% mỗi năm, 2,5%');
  });
});

describe('Số kỳ phải do người dùng nói (AI không tự đoán)', () => {
  it('Nhận các cách nói số kỳ', () => {
    for (const [s, n] of [['góp 6 tháng', 6], ['trả trong 12 kỳ', 12], ['trả góp 1 năm', 12], ['2 năm', 24], ['góp x12', 12], ['9th', 9]] as const) {
      assert.ok(co_noi_so_ky(s, n), s);
    }
  });
  it('Không có số kỳ thì không nhận (TT03: "laptop 15tr trả góp lãi 1,5%/tháng")', () => {
    assert.ok(!co_noi_so_ky('laptop 15tr trả góp lãi 1,5%/tháng thì sao', 12));
    assert.ok(!co_noi_so_ky('laptop 15tr trả góp lãi 1,5%/tháng thì sao', 5));
    assert.ok(!co_noi_so_ky('góp 6 tháng', 16));
  });
  it('Công cụ mo_phong_mua từ chối số kỳ người dùng chưa nói', () => {
    const a = { gia: 15_000_000, cach: 'tra_gop', so_ky: 12, lai_thang_phan_tram: 1.5, cach_tinh_lai: 'goc_ban_dau' };
    assert.throws(() => chay_cong_cu('mo_phong_mua', a, HO_SO_LINH, new Date(2026, 11, 3), 'laptop 15tr trả góp lãi 1,5%/tháng thì sao'), /chưa nói số kỳ/);
    assert.doesNotThrow(() => chay_cong_cu('mo_phong_mua', a, HO_SO_LINH, new Date(2026, 11, 3), 'laptop 15tr góp 12 tháng lãi 1,5%/tháng'));
  });
});
