/// <reference types="node" />
// So phần tính toán với đúng các bảng trong plan.pdf. Chạy: npm test
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GIA_LAPTOP, HO_SO_LINH } from '../src/linh';
import {
  type HoSo,
  type MucTamTrang,
  du_bao,
  ket_luan,
  lai_that,
  mo_phong_mua,
  tam_trang,
  tien_moi_ky_du_no,
  xep_muc,
} from '../src/tinh_toan';

const TR = 1_000_000;
/** Bảng trong plan ghi triệu đồng, 2 chữ số lẻ. */
const sangTrieu = (xs: number[]) => xs.map((x) => Math.round((x / TR) * 100) / 100);
const lamTronNghin = (x: number) => Math.round(x / 1000) * 1000;
const lamTron2 = (x: number) => Math.round(x * 100) / 100;

describe('Kịch bản Linh: tiền còn lại cuối tháng (triệu đồng)', () => {
  it('Không mua: 0,5 · 1,0 · 1,5 · 3,0 · 6,0 · 9,0, rồi mỗi tháng +3tr tới tháng 12', () => {
    const bang = du_bao(HO_SO_LINH);
    assert.equal(bang.length, 12);
    assert.deepEqual(sangTrieu(bang.map((t) => t.balance)), [0.5, 1, 1.5, 3, 6, 9, 12, 15, 18, 21, 24, 27]);
    // Khớp ví dụ GET /forecast trong plan
    assert.equal(bang[0].income, 10_000_000);
    assert.equal(bang[0].outflow, 9_500_000);
  });

  const cacDong: {
    ten: string;
    phuongAn: Parameters<typeof mo_phong_mua>[2];
    soDu: number[];
    ketLuan: 'not_yet' | 'consider' | 'buy';
  }[] = [
    {
      ten: 'Trả góp 3 tháng',
      phuongAn: { cach: 'tra_gop_goc', soKy: 3, laiThang: 0.03 },
      soDu: [-1.68, -3.36, -5.04, -3.54, -0.54, 2.46],
      ketLuan: 'not_yet',
    },
    {
      ten: 'Trả góp 6 tháng',
      phuongAn: { cach: 'tra_gop_goc', soKy: 6, laiThang: 0.03 },
      soDu: [-0.68, -1.36, -2.04, -1.72, 0.1, 1.92],
      ketLuan: 'not_yet',
    },
    {
      ten: 'Mua tiền mặt cuối T5',
      phuongAn: { cach: 'cho_mua', thangMua: 5 },
      soDu: [0.5, 1, 1.5, 3, 0, 3],
      ketLuan: 'consider',
    },
    {
      ten: 'Mua tiền mặt cuối T6',
      phuongAn: { cach: 'cho_mua', thangMua: 6 },
      soDu: [0.5, 1, 1.5, 3, 6, 3],
      // Trường hợp thường đủ, nhưng chi sinh hoạt +15% thì T1–T3 thiếu → Căng (chỉ Vừa sức khi trường hợp xấu không âm).
      ketLuan: 'consider',
    },
  ];

  for (const d of cacDong) {
    it(`${d.ten}: ${d.soDu.join(' · ')} → ${d.ketLuan}`, () => {
      const kq = mo_phong_mua(HO_SO_LINH, GIA_LAPTOP, d.phuongAn);
      // Bảng plan ghi 6 tháng đầu; dự báo nay dài 12 tháng.
      assert.equal(kq.balances.length, 12);
      assert.deepEqual(sangTrieu(kq.balances.slice(0, 6)), d.soDu);
      assert.equal(kq.verdict, d.ketLuan);
    });
  }

  it('Lãi 3%/tháng trên gốc: trả 3 tháng tốn 540.000, trả 6 tháng tốn 1.080.000', () => {
    const ba = mo_phong_mua(HO_SO_LINH, GIA_LAPTOP, { cach: 'tra_gop_goc', soKy: 3, laiThang: 0.03 });
    const sau = mo_phong_mua(HO_SO_LINH, GIA_LAPTOP, { cach: 'tra_gop_goc', soKy: 6, laiThang: 0.03 });
    assert.equal(Math.round(ba.tongLai), 540_000);
    assert.equal(Math.round(sau.tongLai), 1_080_000);
  });

  it('Khớp ví dụ POST /chat: mỗi kỳ 2.180.000, tâm trạng 3 tháng đầu là báo động', () => {
    const kq = mo_phong_mua(HO_SO_LINH, GIA_LAPTOP, { cach: 'tra_gop_goc', soKy: 3, laiThang: 0.03 });
    assert.equal(kq.moiKy, 2_180_000);
    assert.deepEqual(kq.balances.slice(0, 6), [-1_680_000, -3_360_000, -5_040_000, -3_540_000, -540_000, 2_460_000]);
    assert.deepEqual(kq.moods.slice(0, 3), ['alert', 'alert', 'alert']);
  });

  it('Mua ngay bằng tiền mặt: âm ngay tháng 1 → Chưa nên', () => {
    const kq = mo_phong_mua(HO_SO_LINH, GIA_LAPTOP, { cach: 'mua_ngay' });
    assert.equal(kq.balances[0], -5_500_000);
    assert.equal(kq.verdict, 'not_yet');
  });
});

describe('Trả góp dư nợ giảm dần (trả đều)', () => {
  it('6 triệu, 3%/tháng: 3 kỳ ≈ 2.121.182, 6 kỳ ≈ 1.107.585', () => {
    assert.equal(Math.round(tien_moi_ky_du_no(6 * TR, 3, 0.03)), 2_121_182);
    assert.equal(Math.round(tien_moi_ky_du_no(6 * TR, 6, 0.03)), 1_107_585);
  });

  it('Lãi 0% thì chia đều giá', () => {
    assert.equal(tien_moi_ky_du_no(6 * TR, 6, 0), TR);
  });

  it('Rẻ hơn lãi trên gốc ban đầu, nhưng với Linh vẫn Chưa nên', () => {
    const kq = mo_phong_mua(HO_SO_LINH, GIA_LAPTOP, { cach: 'tra_gop_du_no', soKy: 6, laiThang: 0.03 });
    assert.ok(kq.tongLai < 1_080_000);
    assert.equal(Math.round(kq.tongLai), Math.round(1_107_585.0027 * 6 - 6 * TR));
    assert.equal(kq.verdict, 'not_yet');
  });
});

describe('Quy tắc kết luận', () => {
  it('Có tháng âm, kể cả trước tháng mua → Chưa nên', () => {
    assert.equal(ket_luan([-1, 5 * TR, 5 * TR], 2), 'not_yet');
  });
  it('Không âm nhưng từ tháng mua có tháng dưới 1 triệu → Cân nhắc', () => {
    assert.equal(ket_luan([2 * TR, 999_999, 3 * TR], 2), 'consider');
  });
  it('Dưới 1 triệu chỉ trước tháng mua → vẫn Nên', () => {
    assert.equal(ket_luan([500_000, TR, 3 * TR], 2), 'buy');
  });
  it('Đúng 1 triệu là đủ', () => {
    assert.equal(ket_luan([TR], 1), 'buy');
  });
});

describe('Tâm trạng tài chính', () => {
  it('4 mức theo ngưỡng 1,3 / 1,1 / 0,9', () => {
    const truongHop: [number, MucTamTrang][] = [
      [1.43, 'comfortable'],
      [1.3, 'comfortable'],
      [1.29, 'ok'],
      [1.1, 'ok'],
      [3.85 / 3.5, 'ok'], // = 1,1 nhưng dấu phẩy động cho 1,0999…
      [1.09, 'tight'],
      [0.9, 'tight'],
      [0.89, 'alert'],
      [0.52, 'alert'],
      [-0.5, 'alert'],
    ];
    for (const [chiSo, muc] of truongHop) assert.equal(xep_muc(chiSo), muc, `chỉ số ${chiSo}`);
  });

  const kiemTra = (
    hoSo: HoSo,
    thang: number,
    mucNgay: number,
    chiSo: number,
    muc: MucTamTrang,
  ) => {
    const t = tam_trang(hoSo)[thang - 1];
    assert.equal(lamTronNghin(t.mucPhuHopNgay), mucNgay);
    assert.equal(lamTron2(t.chiSo ?? NaN), chiSo);
    assert.equal(t.muc, muc);
  };

  it('Tháng 1–3: 133.000/ngày, 🌤 Ổn (1,14)', () => {
    for (const thang of [1, 2, 3]) kiemTra(HO_SO_LINH, thang, 133_000, 1.14, 'ok');
  });

  it('Tháng 4: 167.000/ngày, ☀️ Thoải mái (1,43)', () => {
    kiemTra(HO_SO_LINH, 4, 167_000, 1.43, 'comfortable');
  });

  it('Tháng 1–3, mua laptop trả 3 tháng: 61.000/ngày, ⛈️ Báo động (0,52)', () => {
    const coLaptop: HoSo = {
      ...HO_SO_LINH,
      no: [...HO_SO_LINH.no, { name: 'Laptop trả góp', monthlyPayment: 2_180_000, monthsLeft: 3 }],
    };
    for (const thang of [1, 2, 3]) kiemTra(coLaptop, thang, 61_000, 0.52, 'alert');
  });

  it('Tháng 2, lương còn 8 triệu: 67.000/ngày, ⛈️ Báo động (0,57)', () => {
    kiemTra(luongT2Con8Trieu(), 2, 67_000, 0.57, 'alert');
  });
});

/** Biến cố trong plan: lương chỉ giảm còn 8 triệu trong tháng 2. */
function luongT2Con8Trieu(): HoSo {
  return {
    ...HO_SO_LINH,
    khoan: [
      ...HO_SO_LINH.khoan,
      { type: 'income', name: 'Lương giảm', amount: -2_000_000, startMonth: 2, endMonth: 2 },
    ],
  };
}

describe('Đổi kế hoạch: tháng 2 lương còn 8 triệu (du_bao)', () => {
  it('Không điều chỉnh thì cuối tháng 2 thiếu 1 triệu', () => {
    assert.equal(du_bao(luongT2Con8Trieu())[1].balance, -1_000_000);
  });

  it('Giảm sinh hoạt tháng 2 còn 2,5 triệu: cuối T2 còn 0, cuối T6 còn 8 triệu', () => {
    const hoSo = luongT2Con8Trieu();
    hoSo.khoan.push({ type: 'living', name: 'Bớt sinh hoạt', amount: 1_000_000, startMonth: 2, endMonth: 2 });
    const bang = du_bao(hoSo);
    assert.equal(bang[1].balance, 0);
    assert.equal(bang[5].balance, 8_000_000);
    // Chỉ khoảng 83.000 đồng/ngày
    assert.equal(lamTronNghin(2_500_000 / 30), 83_000);
  });

  it('Xin lùi 1 triệu học phí sang tháng 4: cuối T2 còn 0, cuối T6 còn 7 triệu', () => {
    const hoSo = luongT2Con8Trieu();
    hoSo.no = [
      HO_SO_LINH.no[0],
      { name: 'Khóa tiếng Anh', monthlyPayment: 1_000_000, monthsLeft: 1, startMonth: 1 },
      { name: 'Khóa tiếng Anh (lùi)', monthlyPayment: 1_000_000, monthsLeft: 2, startMonth: 3 },
    ];
    const bang = du_bao(hoSo);
    assert.equal(bang[1].balance, 0);
    assert.equal(bang[5].balance, 7_000_000);
  });
});

describe('Soi ưu đãi: laptop 6 triệu, trả 6 tháng', () => {
  it('"Lãi 0%", phí 80.000 đồng/tháng: trả 1.080.000/tháng, khoảng 27%/năm', () => {
    const tra = 6 * TR / 6 + 80_000;
    assert.equal(tra, 1_080_000);
    const { laiNam } = lai_that(6 * TR, Array(6).fill(tra));
    assert.equal(lamTron2(laiNam), 0.27); // yearlyRate trong ví dụ POST /offer
  });

  it('"Lãi 3%/tháng" trên gốc ban đầu: trả 1.180.000/tháng, khoảng 59%/năm', () => {
    const tra = 6 * TR / 6 + 6 * TR * 0.03;
    assert.equal(tra, 1_180_000);
    assert.equal(lamTron2(lai_that(6 * TR, Array(6).fill(tra)).laiNam), 0.59);
  });

  it('Lãi năm = lãi tháng × 12, và tìm lại đúng lãi của khoản trả đều', () => {
    const tra = tien_moi_ky_du_no(6 * TR, 6, 0.03);
    const { laiThang, laiNam } = lai_that(6 * TR, Array(6).fill(tra));
    assert.ok(Math.abs(laiThang - 0.03) < 1e-9);
    assert.equal(laiNam, laiThang * 12);
  });

  it('Không phí, không lãi thì lãi thật bằng 0', () => {
    assert.ok(Math.abs(lai_that(6 * TR, Array(6).fill(TR)).laiThang) < 1e-9);
  });
});
