/// <reference types="node" />
// Chi sinh hoạt tính từ chi tiêu thật theo ngày: chỉ nhập vài ngày, quên nhập nhiều ngày, không khai ước tính,
// tiêu nhanh hơn ước tính; thẻ "Hôm nay bạn còn tiêu được X"; công cụ chat luu_chi_ngay.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SO_NGAY_TOI_THIEU,
  TEN_THUC_TE,
  TEN_UOC_TINH,
  cac_ngay_gan_day,
  cau_canh_bao,
  ho_so_tinh,
  hom_nay,
  ngay_truoc,
  thap_nhat,
  tong_sau_khi_luu,
} from '../src/chi_ngay';
import { HO_SO_LINH } from '../src/linh';
import { LoiThayDoi, ap_dung } from '../src/thay_doi';
import { type ChiNgay, type HoSo, du_bao, ho_so_xau, phan_thieu, tam_trang } from '../src/tinh_toan';
import { CONG_CU, LoiCongCu, chay_cong_cu, doc_ngay_chat, kiem_tra_ho_so } from '../src/tro_ly';

const TR = 1_000_000;
/** 20/12/2026: tháng 12 có 31 ngày, đã qua 19 ngày. */
const NGAY_20 = new Date(2026, 11, 20, 9);
/** Linh không có mức sinh hoạt tự khai: thu 10tr, chi cố định 3,5tr, nợ 2,5tr (4 và 3 kỳ). */
const KHONG_KHAI: HoSo = { ...HO_SO_LINH, khoan: HO_SO_LINH.khoan.filter((k) => k.type !== 'living') };
const ngay12 = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;
const cac = (xs: [number, number][]): ChiNgay[] => xs.map(([d, soTien]) => ({ ngay: ngay12(d), soTien }));
const soDu = (h: HoSo) => du_bao(h).map((t) => t.balance);
const sinhHoatThang = (h: HoSo, thang: number) =>
  -h.khoan.filter((k) => k.type === 'living' && thang >= (k.startMonth ?? 1) && thang <= (k.endMonth ?? Infinity)).reduce((s, k) => s + k.amount, 0);
const SAI = /Infinity|NaN|[-−]\d/;

describe('Không nhập ngày nào: giữ nguyên cách tính cũ', () => {
  it('Linh (tự khai 3,5tr) không có chi tiêu theo ngày: dự báo y như trước', () => {
    const t = ho_so_tinh(HO_SO_LINH, NGAY_20);
    assert.equal(t.nguon, 'tu_khai');
    assert.deepEqual(soDu(t.hoSo), soDu(HO_SO_LINH));
    assert.deepEqual(
      tam_trang(t.hoSo).map((m) => m.muc),
      tam_trang(HO_SO_LINH).map((m) => m.muc),
    );
  });
  it('Không sửa hồ sơ gốc, không thêm khoản nào vào dữ liệu người dùng', () => {
    const goc: HoSo = { ...KHONG_KHAI, chiNgay: cac([[1, 100_000], [2, 120_000], [3, 90_000]]) };
    const banSao = structuredClone(goc);
    ho_so_tinh(goc, NGAY_20);
    hom_nay(goc, NGAY_20);
    cac_ngay_gan_day(goc, NGAY_20);
    assert.deepEqual(goc, banSao);
  });
});

describe('Chỉ nhập vài ngày', () => {
  it('Không tự khai, mới nhập 2 ngày: "Cần thêm dữ liệu", không dự báo', () => {
    const goc: HoSo = { ...KHONG_KHAI, chiNgay: cac([[18, 150_000], [19, 100_000]]) };
    const t = ho_so_tinh(goc, NGAY_20);
    assert.equal(t.nguon, null);
    assert.deepEqual(t.trungBinh, { moiNgay: null, soNgay: 2 });
    assert.deepEqual(phan_thieu(t.hoSo), ['sinh_hoat']);
    assert.equal(hom_nay(goc, NGAY_20).conTieuDuoc, null);
    assert.equal(SO_NGAY_TOI_THIEU, 3);
  });
  it('Nhập đủ 3 ngày: dùng trung bình, có dự báo (thay cho quy tắc "không có chi sinh hoạt thì không dự báo")', () => {
    const goc: HoSo = { ...KHONG_KHAI, chiNgay: cac([[17, 90_000], [18, 150_000], [19, 120_000]]) };
    const t = ho_so_tinh(goc, NGAY_20);
    assert.equal(t.nguon, 'trung_binh');
    assert.equal(t.uocTinhNgay, 120_000);
    assert.deepEqual(phan_thieu(t.hoSo), []);
    assert.equal(du_bao(t.hoSo).length, 12);
  });
  it('Có tự khai, chỉ nhập 3 ngày: 3 ngày đó là số thật, phần còn lại ước tính theo mức tự khai', () => {
    const goc: HoSo = { ...HO_SO_LINH, chiNgay: cac([[1, 50_000], [2, 60_000], [3, 70_000]]) };
    const t = ho_so_tinh(goc, NGAY_20);
    // Tự khai được ưu tiên hơn trung bình các ngày đã nhập.
    assert.equal(t.nguon, 'tu_khai');
    const moiNgay = 3_500_000 / 31;
    assert.equal(t.thangNay?.thucTe, 180_000);
    assert.equal(t.thangNay?.soNgayDaNhap, 3);
    assert.equal(t.thangNay?.uocTinh, Math.round(moiNgay * 28));
    // Tháng này = thật + ước tính; tháng sau = đúng mức tự khai.
    assert.equal(sinhHoatThang(t.hoSo, 1), 180_000 + Math.round(moiNgay * 28));
    assert.equal(sinhHoatThang(t.hoSo, 2), 3_500_000);
    const that = t.hoSo.khoan.find((k) => k.name === TEN_THUC_TE);
    assert.deepEqual([that?.amount, that?.thucTe, that?.startMonth, that?.endMonth], [-180_000, true, 1, 1]);
    assert.ok(t.hoSo.khoan.some((k) => k.name === TEN_UOC_TINH && !k.thucTe));
  });
  it('Hôm nay chưa hết ngày: lấy số lớn hơn giữa số đã nhập và mức ước tính', () => {
    const moiNgay = 3_500_000 / 31;
    const it_ = ho_so_tinh({ ...HO_SO_LINH, chiNgay: cac([[20, 30_000]]) }, NGAY_20).thangNay;
    assert.equal((it_?.thucTe ?? 0) + (it_?.uocTinh ?? 0), Math.round(moiNgay * 31));
    const nhieu = ho_so_tinh({ ...HO_SO_LINH, chiNgay: cac([[20, 500_000]]) }, NGAY_20).thangNay;
    assert.equal(nhieu?.thucTe, 500_000);
    assert.equal(nhieu?.uocTinh, Math.round(moiNgay * 30));
  });
  it('Trường hợp xấu chỉ cộng 15% vào phần ước tính, không vào số đã chi thật', () => {
    const t = ho_so_tinh({ ...HO_SO_LINH, chiNgay: cac([[1, 1_000_000]]) }, NGAY_20);
    const xau = ho_so_xau(t.hoSo);
    assert.equal(xau.khoan.find((k) => k.name === TEN_THUC_TE)?.amount, -1_000_000);
    const uoc = t.hoSo.khoan.find((k) => k.name === TEN_UOC_TINH && k.startMonth === 1)?.amount ?? 0;
    assert.equal(xau.khoan.find((k) => k.name === TEN_UOC_TINH && k.startMonth === 1)?.amount, uoc * 1.15);
  });
});

describe('Quên nhập nhiều ngày', () => {
  it('Tự khai: ngày quên nhập tính theo mức tự khai, ngày có nhập dùng số thật', () => {
    // Nhập ngày 1–3, quên ngày 4–19 (16 ngày), hôm nay 20 chưa nhập.
    const goc: HoSo = { ...HO_SO_LINH, chiNgay: cac([[1, 100_000], [2, 100_000], [3, 100_000]]) };
    const t = ho_so_tinh(goc, NGAY_20);
    assert.equal(t.thangNay?.soNgayQuenNhap, 16);
    assert.equal(t.thangNay?.thucTe, 300_000);
    assert.equal(t.thangNay?.uocTinh, Math.round((3_500_000 / 31) * 28));
    // 14 ngày gần nhất: ngày quên nhập hiện "ước tính", không có số thật.
    const ds = cac_ngay_gan_day(goc, NGAY_20, 14);
    assert.equal(ds.length, 14);
    assert.ok(ds.every((d) => d.soTien === null && d.uocTinh === Math.round(3_500_000 / 31)));
  });
  it('Không tự khai: ngày quên nhập và ngày tới tính theo trung bình các ngày đã nhập', () => {
    const goc: HoSo = { ...KHONG_KHAI, chiNgay: cac([[1, 100_000], [2, 200_000], [3, 150_000]]) };
    const t = ho_so_tinh(goc, NGAY_20);
    assert.equal(t.nguon, 'trung_binh');
    assert.equal(t.uocTinhNgay, 150_000);
    assert.equal(t.thangNay?.soNgayQuenNhap, 16);
    assert.equal(sinhHoatThang(t.hoSo, 1), 450_000 + 150_000 * 28);
    // Tháng 2 (1/2027, 31 ngày) và tháng 3 (2/2027, 28 ngày): trung bình × số ngày của tháng.
    assert.equal(sinhHoatThang(t.hoSo, 2), 150_000 * 31);
    assert.equal(sinhHoatThang(t.hoSo, 3), 150_000 * 28);
  });
  it('Trung bình chỉ lấy 60 ngày gần nhất; ngày quá cũ không tính', () => {
    const cu: ChiNgay[] = [{ ngay: '2026-09-01', soTien: 900_000 }, { ngay: '2026-09-02', soTien: 900_000 }, { ngay: '2026-09-03', soTien: 900_000 }];
    const t = ho_so_tinh({ ...KHONG_KHAI, chiNgay: [...cu, ...cac([[19, 100_000]])] }, NGAY_20);
    assert.equal(t.nguon, null);
    assert.equal(t.trungBinh.soNgay, 1);
  });
});

describe('Không khai ước tính', () => {
  it('Chưa nhập gì: không dự báo, thẻ Hôm nay báo cần thêm dữ liệu', () => {
    const t = ho_so_tinh(KHONG_KHAI, NGAY_20);
    assert.equal(t.nguon, null);
    assert.equal(t.thangNay, null);
    assert.ok(!t.hoSo.khoan.some((k) => k.type === 'living'));
    assert.ok(phan_thieu(t.hoSo).includes('sinh_hoat'));
    const h = hom_nay(KHONG_KHAI, NGAY_20);
    assert.deepEqual([h.conTieuDuoc, h.canhBao], [null, null]);
  });
  it('Ba ngày đã nhập thì dự báo đủ 12 tháng, không có số âm hay NaN trong số hiển thị', () => {
    const goc: HoSo = { ...KHONG_KHAI, chiNgay: cac([[17, 100_000], [18, 100_000], [19, 100_000]]) };
    const t = ho_so_tinh(goc, NGAY_20);
    const h = hom_nay(goc, NGAY_20);
    assert.equal(soDu(t.hoSo).length, 12);
    assert.ok(Number.isFinite(h.conTieuDuoc ?? NaN));
    assert.doesNotMatch(JSON.stringify(h), /Infinity|NaN/);
  });
});

describe('Tiêu nhanh hơn ước tính', () => {
  // Linh tự khai 3,5tr (≈113.000đ/ngày) nhưng thật ra tiêu 250.000đ/ngày.
  const NHANH: HoSo = { ...HO_SO_LINH, chiNgay: cac([[15, 250_000], [16, 250_000], [17, 250_000], [18, 250_000], [19, 250_000]]) };

  it('Tốc độ theo ước tính không làm tháng nào thiếu: không cảnh báo', () => {
    assert.equal(hom_nay(HO_SO_LINH, NGAY_20).canhBao, null);
  });
  it('Tốc độ thật (trung bình đã nhập) làm thiếu: cảnh báo tháng nào, thiếu bao nhiêu, có trả nợ không', () => {
    const cb = hom_nay(NHANH, NGAY_20).canhBao;
    assert.ok(cb);
    assert.equal(cb.tocDo, 250_000);
    assert.equal(cb.nguonTocDo, 'trung_binh');
    assert.equal(cb.thang, 1);
    assert.ok(cb.thieu > 0);
    assert.equal(cb.traNo, 2_500_000);
  });
  it('Mức chi mỗi ngày cần giảm xuống: tiêu đúng mức đó thì không tháng nào thiếu, thêm 1.000đ/ngày là thiếu', () => {
    const cb = hom_nay(NHANH, NGAY_20).canhBao;
    assert.ok(cb && cb.mucGiam !== null);
    assert.ok(cb.mucGiam < cb.tocDo);
    assert.equal(cb.mucGiam % 1000, 0);
    assert.ok(thap_nhat(NHANH, NGAY_20, cb.mucGiam).soDu >= 0);
    assert.ok(thap_nhat(NHANH, NGAY_20, cb.mucGiam + 1000).soDu < 0);
    assert.ok(thap_nhat(NHANH, NGAY_20, cb.tocDo).soDu < 0);
  });
  it('Câu cảnh báo: tháng thật, số dương, nêu mức mỗi ngày cần giảm', () => {
    const cb = hom_nay(NHANH, NGAY_20).canhBao;
    assert.ok(cb);
    const cau = cau_canh_bao(cb, NGAY_20);
    assert.match(cau, /^Tiêu theo tốc độ 250\.000đ\/ngày \(trung bình các ngày bạn đã nhập\) thì 12\/2026 sẽ thiếu /);
    assert.match(cau, /không đủ trả nợ 2\.500\.000đ/);
    assert.match(cau, /Giảm chi sinh hoạt xuống [\d.]+đ\/ngày thì không tháng nào thiếu\./);
    assert.doesNotMatch(cau, SAI);
  });
  it('Còn tiêu được hôm nay không vượt mức cần giảm; tiêu hết thì về 0, không âm', () => {
    const h = hom_nay(NHANH, NGAY_20);
    assert.ok(h.canhBao?.mucGiam != null && h.conTieuDuoc !== null);
    assert.ok(h.conTieuDuoc <= h.canhBao.mucGiam);
    const daTieu = ap_dung(NHANH, { loai: 'chi_ngay', ngay: ngay12(20), soTien: 5 * TR });
    assert.equal(hom_nay(daTieu, NGAY_20).conTieuDuoc, 0);
  });
  it('Thu không đủ trả chi cố định và nợ: ngừng chi sinh hoạt vẫn thiếu → không có mức giảm, gợi ý tăng thu / giãn nợ', () => {
    const ngheo: HoSo = { ...NHANH, khoan: NHANH.khoan.map((k) => (k.type === 'income' ? { ...k, amount: 5 * TR } : k)) };
    const cb = hom_nay(ngheo, NGAY_20).canhBao;
    assert.ok(cb);
    assert.equal(cb.mucGiam, null);
    assert.match(cau_canh_bao(cb, NGAY_20), /Kể cả không chi sinh hoạt vẫn thiếu: cần tăng thu, xin giãn kỳ trả nợ hoặc hoãn khoản mua\./);
  });
});

describe('"Hôm nay bạn còn tiêu được X" cập nhật ngay sau mỗi lần nhập', () => {
  it('Nhập 50k rồi 80k cho hôm nay: còn tiêu được giảm đúng từng ấy', () => {
    const goc: HoSo = { ...HO_SO_LINH, chiNgay: [] };
    const dau = hom_nay(goc, NGAY_20);
    // Linh ngày 20: tiêu đều quá 129.000đ/ngày thì các tháng còn trả nợ sẽ thiếu, nên giới hạn là 129.000đ.
    assert.equal(dau.conTieuDuoc, 129_000);
    const lan1 = ap_dung(goc, { loai: 'chi_ngay', ngay: ngay12(20), soTien: 50_000 });
    const h1 = hom_nay(lan1, NGAY_20);
    assert.equal(h1.daTieuHomNay, 50_000);
    assert.equal(h1.conTieuDuoc, (dau.mucMoiNgay ?? 0) - 50_000);
    const { sau } = tong_sau_khi_luu(lan1, { ngay: ngay12(20), soTien: 80_000, cach: 'cong_them' });
    assert.equal(sau, 130_000);
    const h2 = hom_nay(ap_dung(lan1, { loai: 'chi_ngay', ngay: ngay12(20), soTien: sau }), NGAY_20);
    assert.equal(h2.conTieuDuoc, Math.max(0, (dau.mucMoiNgay ?? 0) - 130_000));
  });
  it('Sửa ngày cũ (tiêu nhiều hơn): mức mỗi ngày còn lại giảm; xóa ngày đó thì về như cũ', () => {
    const goc: HoSo = { ...HO_SO_LINH, chiNgay: cac([[10, 100_000]]) };
    const truoc = hom_nay(goc, NGAY_20).mucMoiNgay ?? 0;
    const sua = ap_dung(goc, { loai: 'chi_ngay', ngay: ngay12(10), soTien: 1_000_000 });
    assert.ok((hom_nay(sua, NGAY_20).mucMoiNgay ?? 0) < truoc);
    const xoa = ap_dung(sua, { loai: 'chi_ngay', ngay: ngay12(10), soTien: null });
    assert.equal(xoa.chiNgay?.length, 0);
    assert.deepEqual(soDu(ho_so_tinh(xoa, NGAY_20).hoSo), soDu(HO_SO_LINH));
  });
  it('Dự báo đổi ngay: nhập ngày tiêu 1tr thì số dư cuối tháng này giảm phần vượt mức ước tính', () => {
    const goc: HoSo = { ...HO_SO_LINH, chiNgay: [] };
    const moi = ap_dung(goc, { loai: 'chi_ngay', ngay: ngay12(5), soTien: TR });
    const chenh = soDu(ho_so_tinh(goc, NGAY_20).hoSo)[0] - soDu(ho_so_tinh(moi, NGAY_20).hoSo)[0];
    assert.equal(chenh, TR - Math.round(3_500_000 / 31));
  });
  it('Thẻ xác nhận: cộng thêm hoặc đặt lại tổng của ngày', () => {
    const goc: HoSo = { ...HO_SO_LINH, chiNgay: cac([[20, 100_000]]) };
    assert.deepEqual(tong_sau_khi_luu(goc, { ngay: ngay12(20), soTien: 120_000, cach: 'cong_them' }), { truoc: 100_000, sau: 220_000 });
    assert.deepEqual(tong_sau_khi_luu(goc, { ngay: ngay12(20), soTien: 120_000, cach: 'dat_lai' }), { truoc: 100_000, sau: 120_000 });
    assert.deepEqual(tong_sau_khi_luu(goc, { ngay: ngay12(19), soTien: 50_000, cach: 'cong_them' }), { truoc: null, sau: 50_000 });
  });
  it('Chi tiêu không hợp lệ bị chặn', () => {
    assert.throws(() => ap_dung(HO_SO_LINH, { loai: 'chi_ngay', ngay: '20/12', soTien: 1 }), LoiThayDoi);
    assert.throws(() => ap_dung(HO_SO_LINH, { loai: 'chi_ngay', ngay: ngay12(20), soTien: -5 }), LoiThayDoi);
    assert.throws(() => ap_dung(HO_SO_LINH, { loai: 'chi_ngay', ngay: ngay12(20), soTien: 1.5 }), LoiThayDoi);
    assert.throws(() => ap_dung(HO_SO_LINH, { loai: 'chi_ngay', ngay: ngay12(20), soTien: 2e9 }), LoiThayDoi);
  });
});

describe('Công cụ chat luu_chi_ngay: chỉ đề xuất thẻ, không lưu', () => {
  const chay = (args: unknown, homNay = NGAY_20) => chay_cong_cu('luu_chi_ngay', args, HO_SO_LINH, homNay);

  it('Có trong danh sách công cụ', () => {
    assert.ok(CONG_CU.some((c) => c.name === 'luu_chi_ngay'));
  });
  it('"hôm nay tiêu 120k" → thẻ cho hôm nay, cộng thêm', () => {
    const kq = chay({ so_tien: 120_000 });
    assert.deepEqual(kq.pendingDays, [{ ngay: '2026-12-20', soTien: 120_000, cach: 'cong_them' }]);
    assert.equal(kq.result.status, 'cho_nguoi_dung_xac_nhan');
    assert.equal(kq.pendingItems, undefined);
  });
  it('"hôm qua" qua đầu tháng: 1/1/2027 → 31/12/2026', () => {
    const kq = chay({ so_tien: 200_000, ngay_truoc: 1, ghi_chu: 'đi chợ' }, new Date(2027, 0, 1, 8));
    assert.deepEqual(kq.pendingDays, [{ ngay: '2026-12-31', soTien: 200_000, cach: 'cong_them', ghiChu: 'đi chợ' }]);
  });
  it('Ngày cụ thể "1/12", sửa tổng cả ngày', () => {
    assert.deepEqual(chay({ so_tien: 300_000, ngay: '1/12', cach: 'dat_lai' }).pendingDays, [{ ngay: '2026-12-01', soTien: 300_000, cach: 'dat_lai' }]);
  });
  it('Không ghi cho ngày tương lai, quá 60 ngày, hoặc thiếu số tiền', () => {
    assert.throws(() => chay({ so_tien: 100_000, ngay: '31/2' }), LoiCongCu);
    assert.throws(() => chay({ so_tien: 100_000, ngay_truoc: -1 }), LoiCongCu);
    assert.throws(() => chay({ so_tien: 100_000, ngay_truoc: 60 }), LoiCongCu);
    assert.throws(() => chay({}), LoiCongCu);
    assert.throws(() => chay({ so_tien: 5e9 }), LoiCongCu);
    // "25/12" khi hôm nay là 20/12 là ngày tương lai → hiểu là 25/12 năm trước, quá 60 ngày → báo lỗi.
    assert.equal(doc_ngay_chat('25/12', NGAY_20), null);
    assert.equal(doc_ngay_chat('15/11', NGAY_20), '2026-11-15');
    assert.equal(doc_ngay_chat('30/11/2026', NGAY_20), '2026-11-30');
  });
  it('Server giữ cờ "số thật" khi nhận hồ sơ (trường hợp xấu không cộng 15% vào số thật)', () => {
    const t = ho_so_tinh({ ...HO_SO_LINH, chiNgay: cac([[1, 500_000]]) }, NGAY_20);
    const nhan = kiem_tra_ho_so(JSON.parse(JSON.stringify(t.hoSo)));
    assert.equal(nhan.khoan.find((k) => k.name === TEN_THUC_TE)?.thucTe, true);
    assert.deepEqual(soDu(nhan), soDu(t.hoSo));
  });
  it('Ngày tính theo giờ máy, "hôm qua" là ngày trước', () => {
    assert.equal(ngay_truoc(NGAY_20, 0), '2026-12-20');
    assert.equal(ngay_truoc(NGAY_20, 1), '2026-12-19');
  });
});
