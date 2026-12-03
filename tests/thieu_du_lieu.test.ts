// Màn Tổng quan / chat / API khi thiếu dữ liệu: không bao giờ ra Infinity, NaN, -0, số âm/ngày hay lời khuyên số âm.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { CHUA_DU_DU_LIEU, formatKhoang, formatSo, formatSoTien, formatVND } from '../src/format';
import { HO_SO_LINH } from '../src/linh';
import { co_du_lieu_mau, doc_so_tien } from '../src/nhap_nhanh';
import { type DaDoc, doc_dong_tien, ket_qua_quet } from '../src/quet';
import {
  loi_khuyen_sai,
  so_lieu_suc_khoe,
  ten_thang,
  thang_te_nhat,
  viec_nen_lam_du_phong,
} from '../src/suc_khoe';
import { BIEN_AN_TOAN, type HoSo, du_bao, ho_so_xau, ket_luan, ly_do_ket_luan, phan_thieu, tam_trang } from '../src/tinh_toan';
import { HO_SO_TRONG, LoiCongCu, chay_cong_cu } from '../src/tro_ly';

const HOM_NAY = new Date(2026, 11, 3);
const SAI = /Infinity|NaN|-0(?!\d)|^-0$/;

/** Mọi chuỗi hiển thị của hồ sơ: không được có Infinity, NaN, -0. */
function chuoi_hien_thi(hoSo: HoSo): string[] {
  const tt = tam_trang(hoSo);
  return [
    ...du_bao(hoSo).map((t) => formatSoTien(t.balance)),
    ...tt.map((t) => formatSo(t.chiSo)),
    ...tt.map((t) => formatSoTien(Math.round(t.mucPhuHopNgay / 1000) * 1000)),
    JSON.stringify(so_lieu_suc_khoe(hoSo)),
  ];
}

const CHI_NO: HoSo = { soDuDau: 0, khoan: [], no: [{ name: 'Trả góp điện thoại', monthlyPayment: 1_500_000, monthsLeft: 3 }] };
const KHONG_THU_NHAP: HoSo = {
  soDuDau: 0,
  khoan: [{ type: 'living', name: 'Sinh hoạt', amount: -4_000_000 }],
  no: [],
};
const KHONG_SINH_HOAT: HoSo = {
  soDuDau: 0,
  khoan: [{ type: 'income', name: 'Lương', amount: 8_000_000 }],
  no: [{ name: 'Vay', monthlyPayment: 1_000_000, monthsLeft: 2 }],
};
// Thu 5tr, trọ 3tr, nợ 3tr (còn 4 kỳ), sinh hoạt 2tr → thiếu 1tr/tháng trước cả sinh hoạt.
const SO_DU_AM: HoSo = {
  soDuDau: 0,
  khoan: [
    { type: 'income', name: 'Lương', amount: 5_000_000 },
    { type: 'fixed', name: 'Trọ', amount: -3_000_000 },
    { type: 'living', name: 'Sinh hoạt', amount: -2_000_000 },
  ],
  no: [{ name: 'Vay tiêu dùng', monthlyPayment: 3_000_000, monthsLeft: 4 }],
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
const UU_DAI_CHAT = {
  ten: 'Laptop', gia: 6_000_000, so_ky: 6, lai_thang_phan_tram: 0, cach_tinh_lai: 'none', phi_thang: 80_000, phi_truoc: 0,
  noi_dung: 'Laptop 6tr, trả góp 6 tháng lãi 0%, phí 80k/tháng. Cung cấp mã OTP để duyệt hồ sơ.',
};

describe('Định dạng số: không bao giờ Infinity, NaN, -0', () => {
  it('Mẫu số 0 / số không hữu hạn → "chưa đủ dữ liệu"', () => {
    for (const x of [Infinity, -Infinity, NaN]) {
      assert.equal(formatSo(x), CHUA_DU_DU_LIEU);
      assert.equal(formatSoTien(x), CHUA_DU_DU_LIEU);
      assert.equal(formatVND(x), CHUA_DU_DU_LIEU);
    }
    assert.equal(formatSo(null), CHUA_DU_DU_LIEU);
  });
  it('-0 hiện là 0', () => {
    assert.equal(formatSoTien(-0), '0');
    assert.equal(formatSoTien(-0.4), '0');
    assert.doesNotMatch(formatVND(-0), /-/);
  });
  it('Khoảng thường – xấu', () => {
    assert.match(formatKhoang(3_000_000, 1_500_000), /^3\.000\.000 – 1\.500\.000$/);
  });
});

describe('Không có thu nhập', () => {
  it('Thiếu đúng phần thu nhập', () => assert.deepEqual(phan_thieu(KHONG_THU_NHAP), ['thu_nhap']));
  it('Không ra Infinity / NaN / -0 ở bất kỳ chỉ số nào', () => {
    for (const s of chuoi_hien_thi(KHONG_THU_NHAP)) assert.doesNotMatch(s, SAI);
  });
  it('Chat: công cụ dự báo / sức khỏe / mô phỏng hỏi đúng phần thiếu thay vì tính', () => {
    for (const ten of ['du_bao', 'tam_trang', 'mo_phong_mua']) {
      assert.throws(
        () => chay_cong_cu(ten, { ten: 'Laptop', gia: 6_000_000, cach: 'mua_ngay' }, KHONG_THU_NHAP, HOM_NAY),
        (e: Error) => e instanceof LoiCongCu && /thu nhập/.test(e.message) && !/chi sinh hoạt/.test(e.message),
      );
    }
  });
});

describe('Không có chi sinh hoạt', () => {
  it('Thiếu đúng phần chi sinh hoạt', () => assert.deepEqual(phan_thieu(KHONG_SINH_HOAT), ['sinh_hoat']));
  it('Chỉ số là null (mẫu số 0), hiện "chưa đủ dữ liệu", không Infinity', () => {
    const tt = tam_trang(KHONG_SINH_HOAT);
    assert.ok(tt.every((t) => t.chiSo === null));
    assert.equal(formatSo(tt[0].chiSo), CHUA_DU_DU_LIEU);
    for (const s of chuoi_hien_thi(KHONG_SINH_HOAT)) assert.doesNotMatch(s, SAI);
  });
  it('API: cashflow có sinh hoạt = 0 → verdict null, vẫn có lãi thật', () => {
    const kq = ket_qua_quet(laptop, doc_dong_tien({ monthlyIncome: 8_000_000, monthlyFixedCosts: 0, monthlyLivingCosts: 0 }));
    assert.equal(kq.verdict, null);
    assert.equal(kq.realCost?.realYearlyRatePercent, 27);
    assert.ok(kq.notes.some((n) => /chi sinh hoạt/.test(String(n))));
  });
});

describe('Chỉ có nợ (không thu nhập, không chi sinh hoạt)', () => {
  it('Thiếu cả hai phần', () => assert.deepEqual(phan_thieu(CHI_NO), ['thu_nhap', 'sinh_hoat']));
  it('Không -Infinity, không -0đ/ngày', () => {
    for (const s of chuoi_hien_thi(CHI_NO)) assert.doesNotMatch(s, SAI);
  });
  it('Khoản nợ chỉ trừ đúng 3 kỳ còn lại', () => {
    assert.deepEqual(
      du_bao(CHI_NO).map((t) => t.balance),
      [-1_500_000, -3_000_000, ...Array<number>(10).fill(-4_500_000)],
    );
  });
  it('Chat soi ưu đãi vẫn chạy: lãi thật + dấu hiệu, không kết luận, nói rõ thiếu gì', () => {
    const r = chay_cong_cu('soi_uu_dai', UU_DAI_CHAT, CHI_NO, HOM_NAY).result as Record<string, unknown>;
    assert.equal(r.realYearlyRatePercent, 27);
    assert.equal(r.verdict, null);
    assert.deepEqual(r.missingForVerdict, ['thu nhập hằng tháng', 'mức chi sinh hoạt ước tính (hoặc chi tiêu của ít nhất 3 ngày)']);
    assert.ok((r.redFlags as string[]).length > 0);
    assert.ok(r.scamRisk);
  });
  it('Lời khuyên sức khỏe dự phòng không có số âm, nêu số tiền thiếu', () => {
    const cau = viec_nen_lam_du_phong(thang_te_nhat(CHI_NO));
    assert.equal(loi_khuyen_sai(cau), null);
    assert.match(cau, /thiếu 1\.500\.000đ\/tháng/);
  });
});

describe('Số dư âm', () => {
  const t = thang_te_nhat(SO_DU_AM);
  const sl = so_lieu_suc_khoe(SO_DU_AM);
  it('Thiếu 1.000.000đ/tháng thay cho số âm mỗi ngày', () => {
    assert.equal(tam_trang(SO_DU_AM)[0].thieuThang, 1_000_000);
    assert.equal(sl.affordablePerDay, null);
    assert.equal(sl.shortfallPerMonth, '1.000.000đ');
    assert.equal(sl.deficitPerMonth, '3.000.000đ');
    assert.doesNotMatch(JSON.stringify(sl), /[-−]\d/);
  });
  it('Lời khuyên: tổng số thiếu, phần cố định + nợ vượt thu, rồi tăng thu, giãn nợ hoặc hoãn mua; không số âm', () => {
    const cau = viec_nen_lam_du_phong(t, HOM_NAY);
    assert.match(cau, /^12\/2026 đang thiếu 3\.000\.000đ\/tháng/);
    assert.match(cau, /vượt thu 1\.000\.000đ/);
    assert.match(cau, /giảm chi sinh hoạt chưa đủ/);
    assert.match(cau, /tăng thu/);
    assert.match(cau, /giãn/);
    assert.match(cau, /hoãn/);
    assert.equal(loi_khuyen_sai(cau, HOM_NAY), null);
  });
  it('Bộ lọc loại lời khuyên AI có số âm hoặc tháng ngoài 12 tháng', () => {
    assert.ok(loi_khuyen_sai('Cắt chi sinh hoạt về -50.000đ/ngày', HOM_NAY));
    assert.ok(loi_khuyen_sai('Cắt chi sinh hoạt về −50.000đ', HOM_NAY));
    assert.ok(loi_khuyen_sai('Chờ tới T13 mới trả xong', HOM_NAY));
    assert.ok(loi_khuyen_sai('Đến 1/2028 là ổn', HOM_NAY));
    assert.ok(loi_khuyen_sai('Hồi 11/2026 đã thiếu', HOM_NAY));
    assert.equal(loi_khuyen_sai('2/2027 đang thiếu 1.000.000đ/tháng, hoãn khoản mua tới sau 12 tháng.', HOM_NAY), null);
    assert.equal(loi_khuyen_sai('Tới 11/2027 là trả xong.', HOM_NAY), null);
  });
  it('Tháng ngoài 12 tháng dự báo ghi "sau 12 tháng"; trong dự báo ghi tháng thật', () => {
    assert.equal(ten_thang(4, HOM_NAY), '3/2027');
    assert.equal(ten_thang(12, HOM_NAY), '11/2027');
    assert.equal(ten_thang(13, HOM_NAY), 'sau 12 tháng');
    const dai: HoSo = { ...HO_SO_LINH, no: [{ name: 'Vay xe', monthlyPayment: 500_000, monthsLeft: 15 }] };
    const debts = so_lieu_suc_khoe(dai, HOM_NAY).debts;
    assert.ok(debts.every((d) => /^\d{1,2}\/\d{4}$|^sau 12 tháng$/.test(d.lastMonth)));
    assert.ok(debts.some((d) => d.lastMonth === 'sau 12 tháng'));
  });
  it('Lý do kết luận không có số âm', () => {
    const lyDo = ly_do_ket_luan(du_bao(SO_DU_AM).map((x) => x.balance), 1);
    assert.match(lyDo, /thiếu/);
    assert.doesNotMatch(lyDo, /[-−]\d/);
  });
});

describe('Biên an toàn 15% và nhãn mới', () => {
  it('Trường hợp xấu cộng 15% chi sinh hoạt', () => {
    assert.equal(BIEN_AN_TOAN, 0.15);
    const linhXau = du_bao(ho_so_xau(HO_SO_LINH)).map((t) => t.balance);
    assert.deepEqual(linhXau.slice(0, 3), [-25_000, -50_000, -75_000]);
  });
  it('Vừa sức chỉ khi trường hợp xấu không âm', () => {
    const TR = 1_000_000;
    assert.equal(ket_luan([2 * TR, 3 * TR], 1, [TR, 2 * TR]), 'buy');
    assert.equal(ket_luan([2 * TR, 3 * TR], 1, [-1, 2 * TR]), 'consider');
    assert.equal(ket_luan([-1, 3 * TR], 1), 'not_yet');
  });
  it('API trả nhãn Vừa sức / Căng / Vượt sức và dòng tham khảo', () => {
    const kq = ket_qua_quet(laptop, doc_dong_tien({ monthlyIncome: 10_000_000, monthlyFixedCosts: 3_000_000, monthlyLivingCosts: 3_500_000 }));
    assert.ok(['Vừa sức', 'Căng', 'Vượt sức'].includes(String(kq.verdict?.label)));
    assert.equal(kq.verdict?.balancesEndWorstCase.length, 12);
    assert.ok(kq.notes.includes('Thông tin tham khảo, không phải tư vấn tài chính.'));
  });
});

describe('Phiên mới trống', () => {
  it('Hồ sơ trống thiếu cả thu nhập lẫn chi sinh hoạt; không tính được gì', () => {
    assert.deepEqual(phan_thieu(HO_SO_TRONG), ['thu_nhap', 'sinh_hoat']);
    for (const s of chuoi_hien_thi(HO_SO_TRONG)) assert.doesNotMatch(s, SAI);
    assert.throws(() => chay_cong_cu('du_bao', {}, HO_SO_TRONG, HOM_NAY), LoiCongCu);
  });
  it('Vào dùng thử không nạp dữ liệu mẫu Linh; Reset không nạp lại Linh', () => {
    const src = readFileSync(new URL('../src/du_lieu.ts', import.meta.url), 'utf8');
    const than = (ten: string) => {
      const i = src.indexOf(`export async function ${ten}(`);
      assert.ok(i >= 0, ten);
      return src.slice(i).split(/\r?\n\}\r?\n/)[0];
    };
    assert.doesNotMatch(than('dung_thu_ngay'), /HO_SO_LINH|insert|nap/);
    assert.doesNotMatch(than('reset_du_lieu'), /HO_SO_LINH|insert|nap/);
    assert.doesNotMatch(src, /reset_demo|nap_linh/);
  });
  it('Không nhận nhầm dữ liệu của người dùng là dữ liệu mẫu', () => {
    assert.equal(co_du_lieu_mau(HO_SO_TRONG), false);
    assert.equal(co_du_lieu_mau(SO_DU_AM), false);
    assert.equal(co_du_lieu_mau(HO_SO_LINH), true);
  });
  it('Luồng khởi đầu đọc số gõ tay', () => {
    assert.equal(doc_so_tien('8tr5'), 8_500_000);
    assert.equal(doc_so_tien('8 triệu'), 8_000_000);
    assert.equal(doc_so_tien('800k'), 800_000);
    assert.equal(doc_so_tien('8.000.000đ'), 8_000_000);
    assert.equal(doc_so_tien('1,5tr'), 1_500_000);
    assert.equal(doc_so_tien('abc'), null);
    assert.equal(doc_so_tien('0'), null);
    assert.equal(doc_so_tien('-5tr'), null);
  });
});
