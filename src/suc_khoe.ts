// Sức khỏe tài chính: cùng công thức và 4 mức với tam_trang trong tinh_toan.ts (chỉ đổi tên hiển thị).
// Mọi con số ở đây do code tính; AI chỉ viết một câu "việc nên làm" từ số liệu này.
import { type HanhDong, type PhanTich, ngay_cua_thang } from './soi_uu_dai';
import { SO_THANG, ten_thang, thang_ngoai_du_bao, thang_that } from './thang';
import { type HoSo, type MucTamTrang, TAM_TRANG, type ThangTamTrang, du_bao, ho_so_xau, noTrongThang, phan_thieu, tam_trang } from './tinh_toan';

export { ten_thang } from './thang';

export const GHI_CHU_CHI_SO = 'Chỉ số tự đánh giá, không phải điểm tín dụng.';

/** Tiền dạng "1.500.000đ" (giống cách AI được yêu cầu chép lại). Không bao giờ ra "-0đ". */
const tien = (n: number) => {
  const r = Math.round(n);
  return `${(r === 0 ? 0 : r).toLocaleString('vi-VN')}đ`;
};
const ngay1000 = (n: number) => {
  const r = Math.round(n / 1000) * 1000;
  return r === 0 ? 0 : r;
};
const so2 = (x: number | null) => (x != null && Number.isFinite(x) ? (Math.round(x * 100) / 100).toLocaleString('vi-VN') : 'chưa đủ dữ liệu');
/** So sánh tháng tệ: chỉ số null (chưa có chi sinh hoạt) xếp theo dấu của mức phù hợp. */
const diem = (t: ThangTamTrang) => (t.chiSo !== null ? t.chiSo : t.mucPhuHopNgay >= 0 ? Infinity : -Infinity);

// ---------- (1) Banner khi phương án mua làm tháng nào xuống Báo động ----------

export type ThangBaoDong = {
  thang: number;
  /** Mức sống mỗi ngày còn lại sau khi trả cố định và nợ (có thể âm). */
  mucSongNgay: number;
  /** Mức sinh hoạt đang định tiêu mỗi ngày. */
  mucDinhTieuNgay: number;
  chiSo: number | null;
  /** Số tiền thiếu mỗi tháng (thu không đủ trả chi cố định và nợ); 0 nếu không thiếu. */
  thieuThang: number;
  /** Khoản trả góp của món đang soi trong tháng đó. */
  traGop: number;
  /** Các khoản nợ đang trả khác trong tháng đó. */
  noKhac: { ten: string; soTien: number }[];
  /** Tháng này đã ở mức Báo động ngay cả khi không mua. */
  daBaoDongTruoc: boolean;
  mucTruoc: MucTamTrang;
};

/** Các tháng rơi xuống mức Báo động nếu mua theo ưu đãi, kèm mức sống mỗi ngày và khoản gây ra. */
export function thang_bao_dong(hoSo: HoSo, pt: PhanTich): ThangBaoDong[] {
  const truoc = tam_trang(hoSo);
  return pt.tamTrang.flatMap((t, i) => {
    if (t.muc !== 'alert') return [];
    const thang = t.month;
    return [
      {
        thang,
        mucSongNgay: t.mucPhuHopNgay,
        mucDinhTieuNgay: t.mucDinhTieuNgay,
        chiSo: t.chiSo,
        thieuThang: t.thieuThang,
        traGop: pt.cacKy[i] ?? 0,
        noKhac: hoSo.no.map((n) => ({ ten: n.name, soTien: noTrongThang(n, thang) })).filter((n) => n.soTien > 0),
        daBaoDongTruoc: truoc[i]?.muc === 'alert',
        mucTruoc: truoc[i]?.muc ?? 'alert',
      },
    ];
  });
}

/** Một câu mô tả cho banner, ví dụ: "T1: còn 63.000đ/ngày (định tiêu 117.000đ/ngày), do trả góp Laptop 1.080.000đ cùng ...". */
export function cau_bao_dong(b: ThangBaoDong, tenMon: string, homNay: Date = new Date()): string {
  const conLai = b.thieuThang > 0 ? `thiếu ${tien(b.thieuThang)}/tháng` : `còn ${tien(ngay1000(b.mucSongNgay))}/ngày`;
  const noKhac = b.noKhac.length ? ` cùng ${b.noKhac.map((n) => `${n.ten} ${tien(n.soTien)}`).join(', ')}` : '';
  const truoc = b.daBaoDongTruoc ? ' Tháng này đã ở mức Báo động kể cả khi không mua.' : ` Nếu không mua: ${TAM_TRANG[b.mucTruoc].nhan}.`;
  const nguyenNhan = b.traGop > 0 ? `do trả góp ${tenMon || 'món này'} ${tien(b.traGop)}${noKhac}` : `do ${noKhac.slice(6) || 'các khoản chi cố định'}`;
  return `${thang_that(b.thang, homNay)}: ${conLai} (định tiêu ${tien(ngay1000(b.mucDinhTieuNgay))}/ngày), ${nguyenNhan}.${truoc}`;
}

// ---------- (2) Thẻ sức khỏe tài chính ở đầu Tổng quan ----------

export type ThangTeNhat = {
  thang: number;
  muc: MucTamTrang;
  nhanMuc: string;
  chiSo: number | null;
  /** Số tiền thiếu mỗi tháng trước cả chi sinh hoạt; 0 nếu không thiếu. */
  thieuThang: number;
  thu: number;
  chiCoDinh: number;
  traNo: number;
  sinhHoat: number;
  mucSongNgay: number;
  mucDinhTieuNgay: number;
  cacNo: { ten: string; soTien: number; hetSauThang: number }[];
  /** Tháng đầu tiên sau tháng tệ nhất có mức cao hơn (nếu có). */
  thangKhaHon: number | null;
};

/** Tháng có chỉ số thấp nhất trong 12 tháng (bằng nhau thì lấy tháng sớm hơn) và các con số giải thích vì sao. */
export function thang_te_nhat(hoSo: HoSo): ThangTeNhat {
  const tt = tam_trang(hoSo);
  const te = tt.reduce((a, b) => (diem(b) < diem(a) ? b : a));
  const thang = te.month;
  const tong = (loai: string) =>
    hoSo.khoan
      .filter((k) => k.type === loai && thang >= (k.startMonth ?? 1) && thang <= (k.endMonth ?? Infinity))
      .reduce((s, k) => s + Math.abs(k.amount), 0);
  const cacNo = hoSo.no
    .map((n) => ({ ten: n.name, soTien: noTrongThang(n, thang), hetSauThang: (n.startMonth ?? 1) + n.monthsLeft - 1 }))
    .filter((n) => n.soTien > 0)
    .sort((a, b) => b.soTien - a.soTien);
  const hang: Record<MucTamTrang, number> = { alert: 0, tight: 1, ok: 2, comfortable: 3 };
  const kha = tt.find((t) => t.month > thang && hang[t.muc] > hang[te.muc]);
  return {
    thang,
    muc: te.muc,
    nhanMuc: TAM_TRANG[te.muc].nhan,
    chiSo: te.chiSo,
    thieuThang: te.thieuThang,
    thu: tong('income'),
    chiCoDinh: tong('fixed'),
    traNo: cacNo.reduce((s, n) => s + n.soTien, 0),
    sinhHoat: tong('living'),
    mucSongNgay: te.mucPhuHopNgay,
    mucDinhTieuNgay: te.mucDinhTieuNgay,
    cacNo,
    thangKhaHon: kha?.month ?? null,
  };
}

/** Lý do bằng lời (code viết). Thu không đủ thì nêu số tiền thiếu mỗi tháng, không nêu số âm mỗi ngày. */
export function ly_do(t: ThangTeNhat): string {
  const no = t.cacNo.length ? `, trả nợ ${tien(t.traNo)} (nhiều nhất là ${t.cacNo[0].ten} ${tien(t.cacNo[0].soTien)})` : '';
  if (t.thieuThang > 0) {
    return `Thu ${tien(t.thu)} trừ chi cố định ${tien(t.chiCoDinh)}${no}: thiếu ${tien(t.thieuThang)}/tháng, chưa tính chi sinh hoạt ${tien(t.sinhHoat)}.`;
  }
  return (
    `Thu ${tien(t.thu)} trừ chi cố định ${tien(t.chiCoDinh)}${no}, còn ${tien(ngay1000(t.mucSongNgay))}/ngày ` +
    `so với ${tien(ngay1000(t.mucDinhTieuNgay))}/ngày bạn định tiêu (chỉ số ${so2(t.chiSo)}).`
  );
}

/** Phần chi lớn nhất trong tháng (để lời khuyên xét giảm chi sinh hoạt trước khi nó là phần lớn nhất). */
export function phan_chi_lon_nhat(t: ThangTeNhat): 'chi sinh hoạt' | 'chi cố định' | 'trả nợ' {
  const cac = [
    { ten: 'chi sinh hoạt' as const, so: t.sinhHoat },
    { ten: 'chi cố định' as const, so: t.chiCoDinh },
    { ten: 'trả nợ' as const, so: t.traNo },
  ];
  return cac.reduce((a, b) => (b.so > a.so ? b : a)).ten;
}

/** Mức chi sinh hoạt tối đa mỗi ngày để tháng đó không thiếu (làm tròn XUỐNG nghìn); null nếu cắt hết sinh hoạt vẫn thiếu. */
export function sinh_hoat_ngay_khong_thieu(t: ThangTeNhat): number | null {
  if (t.thieuThang > 0) return null;
  const r = Math.floor(t.mucSongNgay / 1000) * 1000;
  return r === 0 ? 0 : r;
}

/**
 * Số liệu gửi AI: chỉ có chuỗi đã định dạng để AI chép đúng; code kiểm tra AI không thêm số lạ.
 * Không có số âm: phần thiếu ghi bằng số dương. Tháng là tháng thật ("12/2026"); ngoài 12 tháng ghi "sau 12 tháng".
 */
export function so_lieu_suc_khoe(hoSo: HoSo, homNay: Date = new Date()) {
  const t = thang_te_nhat(hoSo);
  const duThang = t.thu - t.chiCoDinh - t.traNo - t.sinhHoat;
  const ngayKhongThieu = duThang < 0 ? sinh_hoat_ngay_khong_thieu(t) : null;
  return {
    worstMonth: thang_that(t.thang, homNay),
    level: t.nhanMuc,
    // Thu không đủ trả chi cố định và nợ thì chỉ số âm: không đưa số âm cho AI, ghi "dưới 0".
    index: t.chiSo !== null && t.chiSo < 0 ? 'dưới 0' : so2(t.chiSo),
    income: tien(t.thu),
    fixedCosts: tien(t.chiCoDinh),
    debtPayments: tien(t.traNo),
    livingCostsPerMonth: tien(t.sinhHoat),
    plannedLivingPerDay: tien(ngay1000(t.mucDinhTieuNgay)),
    /** Mức được tiêu mỗi ngày; null khi thu không đủ trả chi cố định và nợ (xem shortfallPerMonth). */
    affordablePerDay: t.thieuThang > 0 ? null : tien(ngay1000(t.mucSongNgay)),
    /** Thu không đủ trả chi cố định và nợ: thiếu bao nhiêu mỗi tháng (chưa tính sinh hoạt). */
    shortfallPerMonth: t.thieuThang > 0 ? tien(t.thieuThang) : null,
    /** Sau cả chi sinh hoạt: dư bao nhiêu (surplus) hoặc thiếu bao nhiêu (deficit) mỗi tháng. */
    surplusPerMonth: duThang > 0 ? tien(duThang) : null,
    deficitPerMonth: duThang < 0 ? tien(-duThang) : null,
    /** Phần chi lớn nhất của tháng tệ nhất. */
    largestCost: phan_chi_lon_nhat(t),
    /** Thiếu tiền mà giảm chi sinh hoạt xuống mức này mỗi ngày thì hết thiếu; null nếu không thiếu hoặc giảm sinh hoạt cũng không đủ. */
    livingPerDayNoShortfall: ngayKhongThieu !== null ? tien(ngayKhongThieu) : null,
    debts: t.cacNo.map((n) => ({ name: n.ten, perMonth: tien(n.soTien), lastMonth: ten_thang(n.hetSauThang, homNay) })),
    firstBetterMonth: t.thangKhaHon ? thang_that(t.thangKhaHon, homNay) : null,
    months: tam_trang(hoSo).map((m) => ({ month: thang_that(m.month, homNay), level: TAM_TRANG[m.muc].nhan })),
  };
}

/**
 * Việc nên làm do code viết, dùng khi AI không trả lời được hoặc viết sai số. Không có số âm.
 * Thiếu tiền: nếu chi sinh hoạt là phần chi lớn nhất thì gợi ý giảm sinh hoạt trước (nêu mức mỗi ngày để không thiếu),
 * rồi mới đến tăng thu, giãn nợ, hoãn mua.
 */
export function viec_nen_lam_du_phong(t: ThangTeNhat, homNay: Date = new Date()): string {
  const T = thang_that(t.thang, homNay);
  const duThang = t.thu - t.chiCoDinh - t.traNo - t.sinhHoat;
  const khac = 'tăng thu, xin giãn kỳ trả nợ, hoặc hoãn khoản mua sắm mới';
  if (t.thieuThang > 0 || duThang < 0) {
    const thieu = tien(Math.max(t.thieuThang, -duThang));
    const ngay = sinh_hoat_ngay_khong_thieu(t);
    if (ngay === null) {
      return `${T} đang thiếu ${thieu}/tháng; riêng chi cố định và trả nợ đã vượt thu ${tien(t.thieuThang)}, nên giảm chi sinh hoạt chưa đủ: ${khac}.`;
    }
    if (phan_chi_lon_nhat(t) === 'chi sinh hoạt') {
      return (
        `${T} đang thiếu ${thieu}/tháng, phần chi lớn nhất là chi sinh hoạt ${tien(t.sinhHoat)}: giảm chi sinh hoạt xuống ` +
        `${tien(ngay)}/ngày (đang định ${tien(ngay1000(t.mucDinhTieuNgay))}/ngày) thì không thiếu. Chưa giảm được thì ${khac}.`
      );
    }
    return `${T} đang thiếu ${thieu}/tháng, phần chi lớn nhất là ${phan_chi_lon_nhat(t)}: ${khac}; hoặc giữ chi sinh hoạt dưới ${tien(ngay)}/ngày thì không thiếu.`;
  }
  if (t.muc === 'comfortable' || t.muc === 'ok') {
    return `Giữ chi sinh hoạt ${T} quanh ${tien(ngay1000(t.mucSongNgay))}/ngày và để dành phần dư.`;
  }
  const no = t.cacNo[0];
  if (no) {
    return `Trong ${T}, giữ chi sinh hoạt dưới ${tien(ngay1000(t.mucSongNgay))}/ngày và chưa nhận thêm khoản trả góp nào cho tới khi ${no.ten} trả xong (${ten_thang(no.hetSauThang, homNay)}).`;
  }
  return `Trong ${T}, giữ chi sinh hoạt dưới ${tien(ngay1000(t.mucSongNgay))}/ngày.`;
}

/** Lời khuyên AI có số tiền âm, "T13" trở lên, hoặc tháng thật ngoài 12 tháng dự báo không (thì bỏ, dùng câu của code). */
export function loi_khuyen_sai(cau: string, homNay: Date = new Date()): string | null {
  if (/[-−]\s?\d/.test(cau)) return 'có số âm';
  for (const x of cau.match(/(?<![\p{L}\p{N}])T(\d+)(?![\p{L}\p{N}])/gu) ?? []) {
    const so = Number(x.slice(1));
    if (so > SO_THANG) return `nhắc tháng ${so} ngoài 12 tháng dự báo`;
  }
  const ngoai = thang_ngoai_du_bao(cau, homNay);
  if (ngoai) return `nhắc tháng ${ngoai} ngoài 12 tháng dự báo`;
  return null;
}

// ---------- Gợi ý để dành khi dư nhiều (nút Đồng ý ở Tổng quan) ----------

/**
 * Cả 12 tháng đều "Thoải mái": gợi ý để dành mỗi tháng một nửa phần dư ít nhất của trường hợp xấu
 * (chi sinh hoạt +15%), làm tròn xuống 100.000đ. Số do code tính; chỉ tạo khi người dùng bấm Đồng ý.
 * null nếu có tháng không Thoải mái hoặc phần để dành dưới 100.000đ.
 */
export function goi_y_de_danh(hoSo: HoSo, homNay: Date = new Date()): (HanhDong & { moiThang: number; soThang: number }) | null {
  if (phan_thieu(hoSo).length) return null;
  if (tam_trang(hoSo).some((t) => t.muc !== 'comfortable')) return null;
  const xau = du_bao(ho_so_xau(hoSo));
  const duItNhat = Math.min(...xau.map((t) => t.income - t.outflow));
  const moiThang = Math.floor(duItNhat / 2 / 100_000) * 100_000;
  if (!(moiThang >= 100_000)) return null;
  const soThang = xau.length;
  const vnd = (n: number) => `${n.toLocaleString('vi-VN').replace(/,/g, '.')}đ`;
  return {
    type: 'saving_plan',
    plan: {
      goal: 'Quỹ dự phòng',
      target_amount: moiThang * soThang,
      monthly_saving: Array.from({ length: soThang }, () => moiThang),
      buy_month: soThang,
      start_date: ngay_cua_thang(homNay, 1, 1),
    },
    reminders: Array.from({ length: soThang }, (_, i) => ({ title: `Để dành ${vnd(moiThang)} vào quỹ dự phòng`, due_date: ngay_cua_thang(homNay, i + 1, 31) })),
    moiThang,
    soThang,
  };
}
