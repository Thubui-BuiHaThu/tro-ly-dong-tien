// Giả danh ngân hàng / tổ chức: AI chỉ ghi lại bên tự xưng gửi, code đối chiếu với trang chính thức
// và những việc tổ chức thật không làm. Logo đơn thuần (quảng cáo thật) không phải dấu hiệu.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { kiem_tra_gia_danh, to_chuc_tu_ten, to_chuc_tu_xung } from '../src/gia_danh';
import { hai_nhan } from '../src/ops';
import { soi_dau_hieu } from '../src/soi_uu_dai';

const muc = (chu: string, benGui = '') => hai_nhan(soi_dau_hieu(chu, benGui).map((d) => d.kind), null).luaDao;
const loai = (chu: string, benGui = '') => soi_dau_hieu(chu, benGui).map((d) => d.kind).sort();

describe('Nhận ra bên tự xưng gửi', () => {
  it('Tên AI ghi lại từ logo', () => {
    assert.equal(to_chuc_tu_ten('Vietcombank')?.ten, 'Vietcombank');
    assert.equal(to_chuc_tu_ten('Ngân hàng TMCP Ngoại thương Việt Nam')?.ten, 'Vietcombank');
    assert.equal(to_chuc_tu_ten('BỘ CÔNG AN')?.ten, 'Bộ Công an');
    assert.equal(to_chuc_tu_ten('Ngân hàng ABC')?.ten, 'ngân hàng');
    assert.equal(to_chuc_tu_ten(''), null);
    assert.equal(to_chuc_tu_ten('Điện Máy Xanh'), null);
  });

  it('Từ chữ: tên đứng đầu tin hoặc đi với "thông báo", "nhân viên"...', () => {
    assert.equal(to_chuc_tu_xung('[VCB] Quý khách được duyệt khoản vay 50 triệu')?.ten, 'Vietcombank');
    assert.equal(to_chuc_tu_xung('Em là nhân viên ngân hàng BIDV, chị cần vay không ạ')?.ten, 'BIDV');
    assert.equal(to_chuc_tu_xung('Techcombank thông báo: tài khoản của bạn')?.ten, 'Techcombank');
    assert.equal(to_chuc_tu_xung('Ngân hàng thông báo khoản vay đã duyệt')?.ten, 'ngân hàng');
  });

  it('Chỉ nhắc như đối tác thanh toán của cửa hàng: không phải bên gửi', () => {
    assert.equal(to_chuc_tu_xung('Laptop 15tr trả góp 0% qua thẻ tín dụng Sacombank, VPBank tại cửa hàng'), null);
    assert.equal(to_chuc_tu_xung('Thanh toán bằng MoMo giảm 50k'), null);
  });
});

describe('Giả danh: dấu hiệu mạnh, nâng nguy cơ', () => {
  it('Logo Vietcombank + liên hệ Zalo số di động + đòi phí trước: Cao', () => {
    const chu = 'Vay tín chấp 100 triệu, giải ngân trong ngày. Liên hệ Zalo 0912 345 678. Đóng phí hồ sơ 990k trước để giải ngân.';
    assert.deepEqual(loai(chu, 'Vietcombank'), ['impersonation', 'upfront_fee']);
    assert.equal(muc(chu, 'Vietcombank').muc, 'cao');
  });

  it('Logo ngân hàng + chỉ liên hệ số di động: Trung bình (trước đây Thấp)', () => {
    const chu = 'Vay tiêu dùng đến 300 triệu, lãi ưu đãi. Gọi ngay 0987654321 để được tư vấn.';
    assert.deepEqual(loai(chu, 'Techcombank'), ['impersonation']);
    assert.equal(muc(chu, 'Techcombank').muc, 'trung_binh');
    assert.match(soi_dau_hieu(chu, 'Techcombank')[0].detail, /Techcombank.*số di động hoặc Zalo cá nhân/);
  });

  it('Bảo chuyển tiền vào một số tài khoản', () => {
    const chu = 'BIDV thông báo hồ sơ vay đã duyệt. Vui lòng chuyển khoản phí bảo hiểm vào STK 1903456789 chủ tài khoản NGUYEN VAN A.';
    assert.ok(loai(chu).includes('impersonation'));
    assert.equal(muc(chu).muc, 'cao');
  });

  it('Link không phải trang chính thức của tổ chức tự xưng', () => {
    const chu = 'Vay nhanh 50 triệu, đăng ký tại vaynhanh24h.com';
    assert.deepEqual(loai(chu, 'Agribank'), ['impersonation']);
    assert.match(soi_dau_hieu(chu, 'Agribank')[0].detail, /vaynhanh24h\.com.*agribank\.com\.vn/);
  });

  it('Tên miền mượn tên ngân hàng là giả danh, dù không thấy bên tự xưng', () => {
    assert.deepEqual(loai('Nhận tiền hoàn tại vietcombank-hotro.com'), ['impersonation', 'strange_link']);
    assert.deepEqual(loai('Đăng nhập https://vietcornbank.com.vn để xác minh'), ['impersonation', 'strange_link']);
  });

  it('Hứa "nợ xấu vẫn vay", "không thẩm định" khi nhân danh ngân hàng: dấu hiệu vừa', () => {
    const chu = 'Nợ xấu vẫn vay được, không cần thẩm định, duyệt 100%.';
    assert.deepEqual(loai(chu, 'VPBank'), ['too_good_promise']);
    assert.equal(muc(chu, 'VPBank').muc, 'trung_binh');
    // Không nhân danh ngân hàng nào thì không tính (quy tắc chỉ áp cho bên tự xưng là tổ chức).
    assert.deepEqual(loai(chu), []);
  });
});

describe('Không báo nhầm', () => {
  it('Quảng cáo thật: logo + trang chính thức + tổng đài 1900: không dấu hiệu, chỉ nhắc tự kiểm tra nguồn', () => {
    const chu = 'Vay mua nhà lãi suất từ 6,5%/năm. Chi tiết tại vietcombank.com.vn hoặc gọi 1900 545413.';
    const kq = kiem_tra_gia_danh(chu, 'Vietcombank');
    assert.deepEqual(kq.giaDanh, []);
    assert.deepEqual(loai(chu, 'Vietcombank'), []);
    assert.equal(muc(chu, 'Vietcombank').muc, 'thap');
    assert.match(kq.ghiChu ?? '', /không xác định được.*vietcombank\.com\.vn.*tổng đài in sau thẻ/);
  });

  it('Logo ngân hàng, không link, không số, không đòi gì: Thấp + nhắc tự kiểm tra', () => {
    const kq = kiem_tra_gia_danh('Ưu đãi vay tiêu dùng lãi suất hấp dẫn', 'MB Bank');
    assert.deepEqual(kq.giaDanh, []);
    assert.ok(kq.ghiChu);
  });

  it('Fanpage Facebook của ngân hàng không bị coi là giả danh', () => {
    assert.deepEqual(loai('Theo dõi ưu đãi tại https://www.facebook.com/VietcombankFanpage', 'Vietcombank'), []);
  });

  it('Quảng cáo cửa hàng có số hotline di động và nhắc thẻ ngân hàng: không giả danh', () => {
    const chu = 'Laptop Dell 15tr trả góp 0% qua thẻ tín dụng Sacombank. Hotline cửa hàng 0909123456.';
    assert.deepEqual(loai(chu), []);
    assert.equal(kiem_tra_gia_danh(chu).ghiChu, null);
  });

  it('ZaloPay không bị hiểu là "liên hệ Zalo"', () => {
    assert.deepEqual(loai('Thanh toán qua ZaloPay giảm 50k', 'Vietcombank'), []);
  });
});
