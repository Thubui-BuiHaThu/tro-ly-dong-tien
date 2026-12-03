/// <reference types="node" />
// Ẩn thông tin, phân loại và tổng hợp cho bảng cảnh báo /ops.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { an_danh, doan_kenh, du_lieu_minh_hoa, phan_loai, so_la, so_lieu_ban_tin, tao_bao_cao, ten_mien, thieu_dau, tong_hop, dung_ma_admin, giay_cho_ban_tin, dem_bao_dong, muc_chi_phi_vay, hai_nhan, cac_dau_hieu } from '../src/ops';

const TIN =
  'Chúc mừng! Hồ sơ vay 20tr của bạn đã duyệt. Chuyển trước phí bảo hiểm 1.500.000đ vào STK 0123456789 - NGUYEN VAN AN để giải ngân. ' +
  'Xác nhận tại https://www.vaynhanh-24h.xyz/xac-nhan?ma=123 và gửi mã OTP cho nhân viên Trần Thị Mai. Zalo 0912 345 678, email hotro@vaynhanh.vn';

describe('Ẩn thông tin cá nhân', () => {
  const s = an_danh(TIN);

  it('Xóa số điện thoại, số tài khoản, email, tên người', () => {
    for (const lo of ['0123456789', '0912 345 678', '345', 'NGUYEN VAN AN', 'Trần Thị Mai', 'hotro@', 'AN ']) {
      assert.ok(!s.includes(lo), `còn "${lo}" trong: ${s}`);
    }
    assert.match(s, /STK \[STK\]/);
    assert.match(s, /Zalo \[SĐT\]/);
    assert.match(s, /nhân viên \[tên\]/);
    assert.match(s, /\[email\]/);
  });

  it('Link chỉ giữ tên miền, số tiền giữ nguyên', () => {
    assert.match(s, /tại vaynhanh-24h\.xyz và/);
    assert.ok(!s.includes('xac-nhan') && !s.includes('https'));
    assert.match(s, /20tr/);
    assert.match(s, /1\.500\.000đ/);
    assert.deepEqual(ten_mien(s), ['vaynhanh-24h.xyz']);
  });

  it('Không nhầm Tp.HCM, Hà Nội, số tiền liền "6000000đ" là thông tin cá nhân', () => {
    assert.equal(an_danh('Giao tại Tp.HCM và Hà Nội, giá 6000000đ, lãi 0,8%/tháng'), 'Giao tại Tp.HCM và Hà Nội, giá 6000000đ, lãi 0,8%/tháng');
    assert.deepEqual(ten_mien('Tp.HCM v.v. 1.500.000'), []);
  });

  it('Chữ thường sau "bạn", "em", "chị" không bị coi là tên', () => {
    const chu = 'Hồ sơ của bạn đã được duyệt, chị đọc giúp em mã OTP. Tài khoản của bạn sắp bị khóa.';
    assert.equal(an_danh(chu), chu);
    assert.equal(an_danh('Em là nhân viên Lê Minh Khoa'), 'Em là nhân viên [tên]');
  });

  it('Số điện thoại dạng +84 và tên xưng hô', () => {
    assert.equal(an_danh('Gọi +84 987 654 321 gặp chị Hoa'), 'Gọi [SĐT] gặp chị [tên]');
  });
});

describe('Phân loại và báo cáo', () => {
  it('Tin nhắn có OTP, phí trước, link, lãi cao → lừa OTP, rủi ro cao', () => {
    const bc = tao_bao_cao({ text: TIN, signals: ['upfront_fee', 'asks_password_otp', 'strange_link', 'bịa'], est_yearly_rate: 0.6, channel: 'zalo' });
    assert.equal(bc.scam_type, 'lua_otp');
    assert.equal(bc.risk_level, 'cao');
    assert.equal(bc.risk_score, 9); // otp 3 + phí trước 3 + link lạ 1 (dấu hiệu yếu) + lãi 60% 2
    assert.deepEqual(bc.signals.sort(), ['asks_password_otp', 'high_rate', 'strange_link', 'upfront_fee']);
    assert.ok(!('user_id' in bc));
    assert.ok(!bc.redacted_text.includes('0912'));
  });

  it('Laptop 0% phí 80k (27%/năm), không dấu hiệu khác → lãi ẩn, rủi ro thấp', () => {
    assert.deepEqual(phan_loai(['high_rate'], 0.27), { kieu: 'lai_an', diem: 1, muc: 'thap' });
  });

  it('Kênh sai thì về "khác"; đoán kênh theo nội dung', () => {
    assert.equal(tao_bao_cao({ text: TIN, signals: [], est_yearly_rate: null, channel: 'fax' }).channel, 'khac');
    assert.equal(doan_kenh(TIN), 'zalo');
    assert.equal(doan_kenh('Voucher Shopee 500k'), 'san');
    assert.equal(doan_kenh('Vào vaynhanh.xyz'), 'web');
  });
});

describe('Dữ liệu minh họa và tổng hợp', () => {
  const now = new Date('2026-12-02T10:00:00Z');
  const demo = du_lieu_minh_hoa(now);

  it('40 báo cáo trải đều 14 ngày, đều đánh dấu minh họa', () => {
    assert.equal(demo.length, 40);
    assert.ok(demo.every((r) => r.is_demo));
    const ngay = new Set(demo.map((r) => Math.floor((now.getTime() - new Date(r.created_at).getTime()) / 86_400_000)));
    assert.deepEqual([...ngay].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    assert.ok(demo.every((r) => !/\d{3} \d{3}|NGUYEN|Trần Thu/.test(r.redacted_text)));
  });

  it('7 ngày qua 24, trước đó 16; tăng nhanh nhất là đòi phí trước (+7)', () => {
    const th = tong_hop(demo, now);
    assert.equal(th.tuanNay, 24);
    assert.equal(th.tuanTruoc, 16);
    assert.deepEqual(th.tangNhanh && [th.tangNhanh.kieu, th.tangNhanh.tuanTruoc, th.tangNhanh.tuanNay, th.tangNhanh.chenh], ['phi_truoc', 4, 11, 7]);
    assert.equal(th.mauTieuBieu.length, 10);
    assert.ok(th.mauTieuBieu.every((m, i, a) => i === 0 || a[i - 1].diem >= m.diem));
    assert.equal(th.tenMien[0].mien, 'vaynhanh-24h.xyz');
  });

  it('Báo cáo thật mới, rủi ro cao nhất, đứng đầu mẫu tiêu biểu', () => {
    const moi = { ...tao_bao_cao({ text: TIN, signals: ['upfront_fee', 'asks_password_otp', 'strange_link'], est_yearly_rate: 0.6, channel: 'zalo' }), created_at: now.toISOString(), is_demo: false };
    const th = tong_hop([...demo, moi], now);
    assert.equal(th.mauTieuBieu[0].minh_hoa, false);
    assert.equal(th.soThat, 1);
  });

  it('Bản tin AI: phát hiện số không có trong số liệu', () => {
    const sl = so_lieu_ban_tin(tong_hop(demo, now));
    assert.deepEqual(so_la('1. Đòi phí trước tăng từ 4 lên 11 vụ (+7) trong 7 ngày, nhiều nhất ở vaynhanh-24h.xyz.', sl), []);
    assert.deepEqual(so_la('2. Dự báo tuần tới sẽ có 35 vụ.', sl), ['35']);
  });

  it('Bản tin AI: phát hiện câu viết không dấu', () => {
    assert.equal(thieu_dau('Tong so bao cao trong 7 ngay qua la 25.'), true);
    assert.equal(thieu_dau('Tổng số báo cáo 7 ngày qua là 25.'), false);
    assert.equal(thieu_dau('Chặn vaynhanh-24h.xyz'), false);
  });
});

describe('Quyền admin và giới hạn bản tin', () => {
  it('Chỉ đúng mã mới là admin; thiếu hoặc mã ngắn trong biến môi trường thì không ai là admin', () => {
    assert.equal(dung_ma_admin('ma-bi-mat-123', 'ma-bi-mat-123'), true);
    assert.equal(dung_ma_admin('ma-bi-mat-12', 'ma-bi-mat-123'), false);
    assert.equal(dung_ma_admin('ma-bi-mat-1234', 'ma-bi-mat-123'), false);
    assert.equal(dung_ma_admin('', undefined), false);
    assert.equal(dung_ma_admin('abc', 'abc'), false);
    assert.equal(dung_ma_admin(undefined, 'ma-bi-mat-123'), false);
  });

  it('Bản tin tạo cách đây 3 phút: chờ thêm 7 phút; sau 10 phút được tạo mới', () => {
    const now = new Date('2026-12-02T10:00:00Z');
    assert.equal(giay_cho_ban_tin('2026-12-02T09:57:00Z', now), 420);
    assert.equal(giay_cho_ban_tin('2026-12-02T09:50:00Z', now), 0);
    assert.equal(giay_cho_ban_tin(null, now), 0);
  });
});

describe('Đếm người rơi vào Báo động', () => {
  it('Đếm người khác nhau theo mã băm, tách 7 ngày qua và 7 ngày trước', () => {
    const now = new Date('2026-12-02T10:00:00Z');
    const r = (ngay: number, nguoi: string) => ({ created_at: new Date(now.getTime() - ngay * 86_400_000).toISOString(), nguoi });
    assert.deepEqual(dem_bao_dong([r(0.1, 'a'), r(1, 'a'), r(2, 'b'), r(8, 'a'), r(9, 'c'), r(20, 'd')], now), { nguoi7: 2, luot7: 3, nguoiTruoc: 2 });
  });
});

describe('Hai nhãn: Nguy cơ lừa đảo và Chi phí vay', () => {
  it('Chi phí vay theo ngưỡng 10% / 20% (theo số % làm tròn)', () => {
    assert.deepEqual([0, 0.094, 0.096, 0.15, 0.2, 0.204, 0.206, 0.36].map(muc_chi_phi_vay), ['thap', 'thap', 'trung_binh', 'trung_binh', 'trung_binh', 'trung_binh', 'cao', 'cao']);
    assert.equal(muc_chi_phi_vay(null), null);
    assert.equal(muc_chi_phi_vay(NaN), null);
  });
  it('Lãi 27%/năm không dấu hiệu: lừa đảo Thấp nhưng chi phí vay Cao; điểm lừa đảo giữ nguyên phan_loai', () => {
    const n = hai_nhan([], 0.27);
    assert.equal(n.luaDao.nhan, 'Thấp');
    assert.equal(n.luaDao.diem, phan_loai(cac_dau_hieu([], 0.27), 0.27).diem);
    assert.deepEqual(n.chiPhi, { muc: 'cao', nhan: 'Cao', phanTram: 27 });
    assert.equal(hai_nhan(['upfront_fee', 'asks_password_otp'], null).chiPhi, null);
    assert.equal(hai_nhan(['upfront_fee', 'asks_password_otp'], null).luaDao.muc, 'cao');
  });
});
