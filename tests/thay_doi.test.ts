/// <reference types="node" />
// Dự báo 12 tháng và sức khỏe tài chính tính lại ngay sau mọi thay đổi: thêm, sửa, xóa thu nhập, chi cố định,
// chi sinh hoạt, nợ và số dư đầu kỳ. Tháng hiện bằng tháng thật; số dư âm hiện "Thiếu X (cộng dồn Y)".
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { formatCacSoDu, formatSoDu } from '../src/format';
import { HO_SO_LINH } from '../src/linh';
import { KHOANG_SINH_HOAT, cau_tam_tinh } from '../src/nhap_nhanh';
import { so_lieu_suc_khoe, thang_te_nhat, viec_nen_lam_du_phong } from '../src/suc_khoe';
import { cac_thang_that, doi_T_sang_thang, khoang_thang, thang_ngoai_du_bao, thang_that } from '../src/thang';
import { LoiThayDoi, type ThayDoi, ap_dung } from '../src/thay_doi';
import { type HoSo, SO_THANG_DU_BAO, du_bao, ho_so_xau, tam_trang, thieu_cong_don } from '../src/tinh_toan';

const HOM_NAY = new Date(2026, 11, 3); // 3/12/2026: tháng 1 của dự báo là 12/2026
const TR = 1_000_000;

/** Linh có id như khi đọc từ Supabase. */
const LINH: HoSo = {
  ...HO_SO_LINH,
  khoan: HO_SO_LINH.khoan.map((k, i) => ({ ...k, id: i + 1 })),
  no: HO_SO_LINH.no.map((n, i) => ({ ...n, id: 101 + i })),
};
const ID_LUONG = 1;
const ID_TRO = 2;
const ID_SINH_HOAT = 3;
const ID_DIEN_THOAI = 101;

const soDu = (h: HoSo) => du_bao(h).map((t) => t.balance);
const soDuXau = (h: HoSo) => du_bao(ho_so_xau(h)).map((t) => t.balance);

/** Mọi số trên màn Tổng quan và thẻ sức khỏe đều tính từ hồ sơ: đổi hồ sơ thì tất cả đổi theo. */
const tinh = (h: HoSo) => ({ soDu: soDu(h), xau: soDuXau(h), tamTrang: tam_trang(h), sucKhoe: so_lieu_suc_khoe(h, HOM_NAY) });

/** Chạy một thay đổi, kiểm tra hồ sơ cũ không bị sửa và trả về số liệu trước / sau. */
function doi(td: ThayDoi, goc: HoSo = LINH) {
  const banSao = structuredClone(goc);
  const moi = ap_dung(goc, td);
  assert.deepEqual(goc, banSao, 'ap_dung không được sửa hồ sơ cũ');
  return { moi, truoc: tinh(goc), sau: tinh(moi) };
}

describe('Dự báo 12 tháng, tháng thật', () => {
  it('12 tháng ở mọi nơi tính dự báo', () => {
    assert.equal(SO_THANG_DU_BAO, 12);
    assert.equal(du_bao(LINH).length, 12);
    assert.equal(tam_trang(LINH).length, 12);
    assert.equal(so_lieu_suc_khoe(LINH, HOM_NAY).months.length, 12);
  });
  it('Qua năm: 12/2026 → 1/2027 … 11/2027', () => {
    assert.equal(thang_that(1, HOM_NAY), '12/2026');
    assert.equal(thang_that(2, HOM_NAY), '1/2027');
    assert.equal(thang_that(12, HOM_NAY), '11/2027');
    assert.deepEqual(cac_thang_that(3, HOM_NAY), ['12/2026', '1/2027', '2/2027']);
    assert.equal(khoang_thang(1, 4, HOM_NAY), '12/2026–3/2027');
    assert.equal(khoang_thang(5, 5, HOM_NAY), '4/2027');
    // Cuối tháng 1 không nhảy sang tháng 3 (ngày 31).
    assert.equal(thang_that(2, new Date(2027, 0, 31)), '2/2027');
  });
  it('Câu AI còn viết T1…T12 thì đổi sang tháng thật; T13 giữ nguyên để bộ lọc loại', () => {
    assert.equal(doi_T_sang_thang('T1 thiếu, T3 đỡ hơn, tới T12 dư.', HOM_NAY), '12/2026 thiếu, 2/2027 đỡ hơn, tới 11/2027 dư.');
    assert.equal(doi_T_sang_thang('(T2)', HOM_NAY), '(1/2027)');
    assert.equal(doi_T_sang_thang('T13 và FPT1 và AT3', HOM_NAY), 'T13 và FPT1 và AT3');
  });
  it('Tháng thật ngoài 12 tháng dự báo bị phát hiện', () => {
    assert.equal(thang_ngoai_du_bao('tới 11/2027', HOM_NAY), null);
    assert.equal(thang_ngoai_du_bao('tới 12/2027', HOM_NAY), '12/2027');
    assert.equal(thang_ngoai_du_bao('hồi 11/2026', HOM_NAY), '11/2026');
    assert.equal(thang_ngoai_du_bao('ngày 3/12/2026', HOM_NAY), null);
  });
});

describe('Số dư âm: "Thiếu X (cộng dồn Y)"', () => {
  it('Tháng đầu âm: thiếu thêm bằng cộng dồn', () => {
    assert.equal(formatSoDu(-500_000, 0), 'Thiếu 500.000 (cộng dồn 500.000)');
  });
  it('Tháng sau thiếu thêm: X là phần thiếu thêm, Y là tổng', () => {
    assert.equal(formatSoDu(-1_500_000, -500_000), 'Thiếu 1.000.000 (cộng dồn 1.500.000)');
    // Tháng trước còn dương: phần thiếu thêm chỉ là phần âm.
    assert.equal(formatSoDu(-300_000, 2 * TR), 'Thiếu 300.000 (cộng dồn 300.000)');
  });
  it('Đỡ hơn nhưng còn âm: chỉ ghi cộng dồn; không âm thì là số', () => {
    assert.equal(formatSoDu(-200_000, -500_000), 'Cộng dồn thiếu 200.000');
    assert.equal(formatSoDu(300_000, -500_000), '300.000');
    assert.equal(thieu_cong_don(0, -1), null);
  });
  it('Không bao giờ có dấu trừ trong chuỗi hiển thị', () => {
    const am = soDuXau(LINH);
    for (const s of formatCacSoDu(am, 0)) assert.doesNotMatch(s, /[-−]\d/);
    assert.deepEqual(formatCacSoDu(am, 0).slice(0, 3), [
      'Thiếu 25.000 (cộng dồn 25.000)',
      'Thiếu 25.000 (cộng dồn 50.000)',
      'Thiếu 25.000 (cộng dồn 75.000)',
    ]);
  });
});

describe('Thu nhập: thêm, sửa, xóa → tính lại ngay', () => {
  it('Thêm thu nhập 2tr: mỗi tháng dư thêm 2tr, sức khỏe tốt lên', () => {
    const { truoc, sau } = doi({ loai: 'them_khoan', khoan: { type: 'income', name: 'Dạy thêm', amount: 2 * TR, id: 50 } });
    assert.deepEqual(sau.soDu.map((b, i) => b - truoc.soDu[i]), Array.from({ length: 12 }, (_, i) => 2 * TR * (i + 1)));
    assert.equal(sau.sucKhoe.income, '12.000.000đ');
    assert.ok((sau.tamTrang[0].chiSo ?? 0) > (truoc.tamTrang[0].chiSo ?? 0));
  });
  it('Sửa lương 10tr → 8tr: tháng đầu thiếu, sức khỏe xấu đi', () => {
    const { sau } = doi({ loai: 'sua_khoan', id: ID_LUONG, amount: 8 * TR });
    assert.equal(sau.soDu[0], -1_500_000);
    assert.equal(sau.sucKhoe.income, '8.000.000đ');
    assert.equal(sau.sucKhoe.deficitPerMonth, '1.500.000đ');
  });
  it('Xóa thu nhập duy nhất: không còn thu nhập để dự báo', () => {
    const { moi } = doi({ loai: 'xoa_khoan', id: ID_LUONG });
    assert.equal(moi.khoan.some((k) => k.type === 'income'), false);
  });
});

describe('Chi cố định: thêm, sửa, xóa → tính lại ngay', () => {
  it('Thêm chi cố định 1tr: số dư giảm 1tr mỗi tháng, chi cố định tăng', () => {
    const { truoc, sau } = doi({ loai: 'them_khoan', khoan: { type: 'fixed', name: 'Internet', amount: -TR, id: 51 } });
    assert.equal(sau.soDu[11], truoc.soDu[11] - 12 * TR);
    assert.equal(sau.sucKhoe.fixedCosts, '4.500.000đ');
  });
  it('Sửa tiền trọ 3tr → 2tr: dư thêm 1tr mỗi tháng', () => {
    const { truoc, sau } = doi({ loai: 'sua_khoan', id: ID_TRO, amount: -2 * TR });
    assert.equal(sau.soDu[0], truoc.soDu[0] + TR);
    assert.equal(sau.sucKhoe.fixedCosts, '2.500.000đ');
  });
  it('Xóa tiền trọ: dư thêm 3tr mỗi tháng', () => {
    const { truoc, sau } = doi({ loai: 'xoa_khoan', id: ID_TRO });
    assert.equal(sau.soDu[0], truoc.soDu[0] + 3 * TR);
    assert.equal(sau.sucKhoe.fixedCosts, '500.000đ');
  });
});

describe('Chi sinh hoạt: thêm, sửa, xóa → tính lại ngay', () => {
  it('Sửa sinh hoạt 3,5tr → 5tr: tháng đầu thiếu, trường hợp xấu (+15%) thiếu nhiều hơn', () => {
    const { sau } = doi({ loai: 'sua_khoan', id: ID_SINH_HOAT, amount: -5 * TR });
    assert.equal(sau.soDu[0], -TR);
    assert.equal(sau.xau[0], -1_750_000);
    assert.equal(sau.sucKhoe.livingCostsPerMonth, '5.000.000đ');
    assert.equal(sau.tamTrang[0].muc, 'alert');
  });
  it('Thêm một khoản sinh hoạt nữa: cộng vào chi sinh hoạt', () => {
    const { truoc, sau } = doi({ loai: 'them_khoan', khoan: { type: 'living', name: 'Đi lại', amount: -500_000, id: 52 } });
    assert.equal(sau.soDu[0], truoc.soDu[0] - 500_000);
    assert.equal(sau.sucKhoe.livingCostsPerMonth, '4.000.000đ');
  });
  it('Xóa chi sinh hoạt: không còn chi sinh hoạt để tính chỉ số', () => {
    const { sau } = doi({ loai: 'xoa_khoan', id: ID_SINH_HOAT });
    assert.equal(sau.tamTrang[0].chiSo, null);
  });
});

describe('Nợ: thêm, sửa, xóa → tính lại ngay', () => {
  it('Thêm nợ 1tr × 2 kỳ: chỉ trừ 2 tháng đầu', () => {
    const { truoc, sau } = doi({ loai: 'them_no', no: { name: 'Xe máy', monthlyPayment: TR, monthsLeft: 2, id: 120 } });
    assert.deepEqual(
      sau.soDu.map((b, i) => truoc.soDu[i] - b),
      [TR, 2 * TR, ...Array<number>(10).fill(2 * TR)],
    );
    assert.equal(sau.sucKhoe.debtPayments, '3.500.000đ');
  });
  it('Sửa nợ điện thoại 4 → 8 kỳ: trả thêm 4 tháng, tháng khá hơn lùi lại', () => {
    const { truoc, sau } = doi({ loai: 'sua_no', id: ID_DIEN_THOAI, monthsLeft: 8 });
    assert.equal(sau.soDu[11], truoc.soDu[11] - 4 * 1_500_000);
    assert.equal(truoc.sucKhoe.debts.find((d) => d.name === 'Điện thoại trả sau')?.lastMonth, '3/2027');
    assert.equal(sau.sucKhoe.debts.find((d) => d.name === 'Điện thoại trả sau')?.lastMonth, '7/2027');
  });
  it('Sửa số tiền nợ mỗi tháng 1,5tr → 500k', () => {
    const { truoc, sau } = doi({ loai: 'sua_no', id: ID_DIEN_THOAI, monthlyPayment: 500_000 });
    assert.equal(sau.soDu[0], truoc.soDu[0] + TR);
  });
  it('Xóa nợ điện thoại: 4 tháng đầu dư thêm 1,5tr mỗi tháng', () => {
    const { truoc, sau } = doi({ loai: 'xoa_no', id: ID_DIEN_THOAI });
    assert.equal(sau.soDu[3], truoc.soDu[3] + 4 * 1_500_000);
    assert.equal(sau.soDu[11], truoc.soDu[11] + 4 * 1_500_000);
    assert.equal(sau.sucKhoe.debts.length, truoc.sucKhoe.debts.length - 1);
  });
});

describe('Số dư đầu kỳ: đổi → tính lại ngay', () => {
  it('Có 5tr: mọi tháng cộng thêm 5tr; trường hợp xấu hết thiếu', () => {
    const { truoc, sau } = doi({ loai: 'so_du', soDuDau: 5 * TR });
    assert.deepEqual(sau.soDu.map((b, i) => b - truoc.soDu[i]), Array<number>(12).fill(5 * TR));
    assert.ok(truoc.xau.some((b) => b < 0));
    assert.ok(sau.xau.every((b) => b >= 0));
  });
  it('Về 0 (chưa nhập): tính từ 0đ', () => {
    const { sau } = doi({ loai: 'so_du', soDuDau: 0 }, { ...LINH, soDuDau: 5 * TR });
    assert.deepEqual(sau.soDu, soDu(LINH));
  });
});

describe('Thay đổi không hợp lệ bị chặn', () => {
  it('Id không có, số không hữu hạn, số kỳ sai', () => {
    assert.throws(() => ap_dung(LINH, { loai: 'sua_khoan', id: 999, amount: TR }), LoiThayDoi);
    assert.throws(() => ap_dung(LINH, { loai: 'xoa_no', id: 999 }), LoiThayDoi);
    assert.throws(() => ap_dung(LINH, { loai: 'sua_khoan', id: ID_LUONG, amount: Infinity }), LoiThayDoi);
    assert.throws(() => ap_dung(LINH, { loai: 'sua_khoan', id: ID_LUONG, amount: 0 }), LoiThayDoi);
    assert.throws(() => ap_dung(LINH, { loai: 'sua_no', id: ID_DIEN_THOAI, monthsLeft: 0 }), LoiThayDoi);
    assert.throws(() => ap_dung(LINH, { loai: 'them_no', no: { name: 'x', monthlyPayment: TR, monthsLeft: 1.5 } }), LoiThayDoi);
    assert.throws(() => ap_dung(LINH, { loai: 'so_du', soDuDau: NaN }), LoiThayDoi);
  });
});

describe('Lời khuyên khi thiếu tiền: xét giảm chi sinh hoạt trước', () => {
  const SINH_HOAT_LON: HoSo = {
    soDuDau: 0,
    khoan: [
      { type: 'income', name: 'Lương', amount: 10 * TR },
      { type: 'fixed', name: 'Trọ', amount: -2 * TR },
      { type: 'living', name: 'Sinh hoạt', amount: -9 * TR },
    ],
    no: [{ name: 'Trả góp', monthlyPayment: TR, monthsLeft: 6 }],
  };
  it('Sinh hoạt là phần lớn nhất: nêu mức chi mỗi ngày để không thiếu, rồi mới tăng thu, giãn nợ, hoãn mua', () => {
    const cau = viec_nen_lam_du_phong(thang_te_nhat(SINH_HOAT_LON), HOM_NAY);
    // (10tr − 2tr − 1tr) ÷ 30 = 233.333 → làm tròn xuống 233.000đ/ngày
    assert.match(cau, /^12\/2026 đang thiếu 2\.000\.000đ\/tháng, phần chi lớn nhất là chi sinh hoạt 9\.000\.000đ/);
    assert.match(cau, /giảm chi sinh hoạt xuống 233\.000đ\/ngày/);
    const vt = ['giảm chi sinh hoạt', 'tăng thu', 'giãn', 'hoãn'].map((s) => cau.indexOf(s));
    assert.ok(vt.every((v) => v >= 0), cau);
    assert.deepEqual([...vt].sort((a, b) => a - b), vt, 'thứ tự: giảm sinh hoạt → tăng thu → giãn nợ → hoãn mua');
    const sl = so_lieu_suc_khoe(SINH_HOAT_LON, HOM_NAY);
    assert.equal(sl.largestCost, 'chi sinh hoạt');
    assert.equal(sl.livingPerDayNoShortfall, '233.000đ');
  });
  it('Sinh hoạt không phải phần lớn nhất: tăng thu, giãn nợ, hoãn mua trước, kèm mức sinh hoạt', () => {
    const NO_LON: HoSo = { ...SINH_HOAT_LON, khoan: SINH_HOAT_LON.khoan.map((k) => (k.type === 'living' ? { ...k, amount: -3 * TR } : k)), no: [{ name: 'Vay', monthlyPayment: 6 * TR, monthsLeft: 6 }] };
    const cau = viec_nen_lam_du_phong(thang_te_nhat(NO_LON), HOM_NAY);
    assert.match(cau, /phần chi lớn nhất là trả nợ/);
    assert.ok(cau.indexOf('tăng thu') < cau.indexOf('giữ chi sinh hoạt dưới'), cau);
  });
  it('Không thiếu: không gợi ý giảm', () => {
    assert.equal(so_lieu_suc_khoe(LINH, HOM_NAY).livingPerDayNoShortfall, null);
  });
});

describe('Luồng khởi đầu', () => {
  it('Chọn chi sinh hoạt theo khoảng: hiện rõ số app tạm tính', () => {
    const tren8 = KHOANG_SINH_HOAT.find((k) => k.nhan === 'Trên 8 triệu');
    assert.ok(tren8);
    assert.equal(cau_tam_tinh(tren8.nhan, tren8.giua), 'Bạn chọn trên 8 triệu, app tạm tính 9.000.000đ/tháng.');
  });
  it('Có bước số dư đầu kỳ với nút "Không có / chưa muốn nhập" (tính từ 0đ) và nút Sửa số', () => {
    const src = readFileSync(new URL('../src/components/KhoiDau.tsx', import.meta.url), 'utf8');
    assert.match(src, /\['so_du', 'thu_nhap', 'sinh_hoat', 'no'\]/);
    assert.match(src, /Không có \/ chưa muốn nhập/);
    assert.match(src, /tính từ số dư 0đ/);
    assert.match(src, /Sửa số/);
    const dl = readFileSync(new URL('../src/du_lieu.ts', import.meta.url), 'utf8');
    assert.match(dl, /luu_so_du\(k\.soDu \?\? 0\)/);
  });
  it('Màn hình áp dụng thay đổi vào hồ sơ trước khi lưu (tính lại ngay, lỗi thì trả lại số cũ)', () => {
    const src = readFileSync(new URL('../src/useHoSo.ts', import.meta.url), 'utf8');
    const i = src.indexOf('ap_dung(cu.hoSo, td)');
    const j = src.indexOf('await luu_thay_doi(td)');
    assert.ok(i > 0 && j > i);
    assert.match(src, /setKq\(cu\)/);
  });
});
