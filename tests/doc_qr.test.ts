// Mã QR trong ảnh: code tự đọc (AI không giải được QR), viết thành câu để soi link / chuyển tiền.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import QRCode from 'qrcode';

import { LOI_NHAC_QR, doc_qr, hieu_qr, nhac_qr } from '../src/doc_qr';
import { hai_nhan } from '../src/ops';
import { soi_dau_hieu } from '../src/soi_uu_dai';

/** Chuỗi VietQR (EMVCo) tối thiểu: mã ngân hàng + số tài khoản (+ số tiền, tên người nhận). */
const t = (ma: string, v: string) => ma + String(v.length).padStart(2, '0') + v;
const vietqr = (stk: string, soTien?: number, ten?: string) =>
  t('00', '01') + t('01', '12') +
  t('38', t('00', 'A000000727') + t('01', t('00', '970436') + t('01', stk)) + t('02', 'QRIBFTTA')) +
  t('53', '704') + (soTien ? t('54', String(soTien)) : '') + t('58', 'VN') + (ten ? t('59', ten) : '') + t('63', 'ABCD');

const anh_qr = async (noiDung: string) => (await QRCode.toBuffer(noiDung, { type: 'png', width: 360, margin: 4 })).toString('base64');

describe('Đọc mã QR trong ảnh bằng code', () => {
  it('Đọc được QR link trong ảnh PNG', async () => {
    assert.equal(doc_qr(await anh_qr('https://vietcombank-vaynhanh.xyz/dk'), 'image/png'), 'https://vietcombank-vaynhanh.xyz/dk');
  });
  it('Đọc được QR VietQR', async () => {
    const s = vietqr('0912345678', 500000);
    assert.equal(doc_qr(await anh_qr(s), 'image/png'), s);
  });
  it('Ảnh không có QR, hoặc định dạng chưa hỗ trợ: null', async () => {
    const trang = (await QRCode.toBuffer('x', { type: 'png' })).toString('base64');
    assert.equal(doc_qr(trang, 'image/webp'), null);
    assert.equal(doc_qr('khong-phai-anh', 'image/png'), null);
  });
});

describe('Hiểu nội dung QR', () => {
  it('VietQR: số tài khoản, số tiền, người nhận', () => {
    const q = hieu_qr(vietqr('0912345678', 500000, 'NGUYEN VAN A'));
    assert.equal(q.loai, 'chuyen_tien');
    if (q.loai !== 'chuyen_tien') return;
    assert.equal(q.taiKhoan, '0912345678');
    assert.equal(q.soTien, 500000);
    assert.equal(q.nguoiNhan, 'NGUYEN VAN A');
    assert.match(q.cau, /^Mã QR trong ảnh: chuyển khoản vào số tài khoản 0912345678, số tiền 500\.000đ, người nhận NGUYEN VAN A\.$/);
  });
  it('Link và chữ khác', () => {
    assert.equal(hieu_qr('https://vietcombank.com.vn/vay').loai, 'link');
    assert.equal(hieu_qr('vcb-hotro.xyz/a').loai, 'link');
    assert.equal(hieu_qr('Cảm ơn quý khách').loai, 'khac');
  });
  it('Câu nhắc', () => {
    assert.match(nhac_qr(hieu_qr(vietqr('123456789')), false) ?? '', /lệnh chuyển tiền vào tài khoản 123456789/);
    assert.equal(nhac_qr(null, true), `Ảnh có mã QR nhưng app không đọc được nội dung. ${LOI_NHAC_QR}`);
    assert.equal(nhac_qr(null, false), null);
  });
});

describe('Ảnh logo Vietcombank + QR (vay đến 1 tỷ, lãi 9%/năm)', () => {
  const quangCao = 'Vay tín chấp hạn mức lên tới 1 tỷ, lãi suất 9.0%/năm. Quét mã để đăng ký.';
  const muc = (chu: string) => hai_nhan(soi_dau_hieu(chu, 'Vietcombank').map((d) => d.kind), null).luaDao;

  it('QR chuyển tiền vào một tài khoản: giả danh + đòi tiền trước = Cao', () => {
    const chu = `${quangCao}\n${hieu_qr(vietqr('0912345678', 2000000)).cau}`;
    const d = soi_dau_hieu(chu, 'Vietcombank');
    assert.deepEqual(d.map((x) => x.kind).sort(), ['impersonation', 'upfront_fee']);
    assert.match(d.find((x) => x.kind === 'impersonation')?.detail ?? '', /mã QR trong ảnh là lệnh chuyển tiền/);
    // Số tài khoản trong QR trông như số di động: không báo nhầm thành "liên hệ qua số di động".
    assert.ok(d.every((x) => !/số di động/.test(x.detail)));
    assert.equal(muc(chu).muc, 'cao');
  });
  it('QR mở link không phải trang chính thức: giả danh (+ link lạ nếu tên miền đáng ngờ)', () => {
    const chu = `${quangCao}\n${hieu_qr('https://vcb-vaytinchap.xyz/dk').cau}`;
    assert.deepEqual(soi_dau_hieu(chu, 'Vietcombank').map((x) => x.kind).sort(), ['impersonation', 'strange_link']);
    assert.equal(muc(chu).muc, 'trung_binh');
  });
  it('QR mở đúng trang chính thức: không dấu hiệu', () => {
    const chu = `${quangCao}\n${hieu_qr('https://www.vietcombank.com.vn/vay-tin-chap').cau}`;
    assert.deepEqual(soi_dau_hieu(chu, 'Vietcombank'), []);
  });
  it('"Quét mã QR để nhận tiền / xác minh" khi nhân danh ngân hàng: giả danh, dù không đọc được mã', () => {
    assert.deepEqual(soi_dau_hieu('Quét mã QR để nhận tiền giải ngân ngay', 'Vietcombank').map((x) => x.kind), ['impersonation']);
    assert.deepEqual(soi_dau_hieu('Quét mã QR để thanh toán đơn hàng'), []);
  });
});
