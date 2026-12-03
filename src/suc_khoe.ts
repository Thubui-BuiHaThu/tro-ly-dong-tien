// Sức khỏe tài chính: cùng công thức và 4 mức với tam_trang trong tinh_toan.ts (chỉ đổi tên hiển thị).
// Mọi con số ở đây do code tính; AI chỉ viết một câu "việc nên làm" từ số liệu này.
import type { PhanTich } from './soi_uu_dai';
import { type HoSo, type MucTamTrang, SO_THANG_DU_BAO, TAM_TRANG, type ThangTamTrang, noTrongThang, tam_trang } from './tinh_toan';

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
/** Tháng trong 6 tháng dự báo thì "T4"; xa hơn thì "sau 6 tháng" (không nhắc tháng ngoài dự báo). */
export const ten_thang = (thang: number) => (thang <= SO_THANG_DU_BAO ? `T${thang}` : `sau ${SO_THANG_DU_BAO} tháng`);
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
export function cau_bao_dong(b: ThangBaoDong, tenMon: string): string {
  const conLai = b.thieuThang > 0 ? `thiếu ${tien(b.thieuThang)}/tháng` : `còn ${tien(ngay1000(b.mucSongNgay))}/ngày`;
  const noKhac = b.noKhac.length ? ` cùng ${b.noKhac.map((n) => `${n.ten} ${tien(n.soTien)}`).join(', ')}` : '';
  const truoc = b.daBaoDongTruoc ? ' Tháng này đã ở mức Báo động kể cả khi không mua.' : ` Nếu không mua: ${TAM_TRANG[b.mucTruoc].nhan}.`;
  const nguyenNhan = b.traGop > 0 ? `do trả góp ${tenMon || 'món này'} ${tien(b.traGop)}${noKhac}` : `do ${noKhac.slice(6) || 'các khoản chi cố định'}`;
  return `T${b.thang}: ${conLai} (định tiêu ${tien(ngay1000(b.mucDinhTieuNgay))}/ngày), ${nguyenNhan}.${truoc}`;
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

/** Tháng có chỉ số thấp nhất trong 6 tháng (bằng nhau thì lấy tháng sớm hơn) và các con số giải thích vì sao. */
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

/**
 * Số liệu gửi AI: chỉ có chuỗi đã định dạng để AI chép đúng; code kiểm tra AI không thêm số lạ.
 * Không có số âm: phần thiếu ghi bằng shortfallPerMonth (số dương). Tháng ngoài 6 tháng ghi "sau 6 tháng".
 */
export function so_lieu_suc_khoe(hoSo: HoSo) {
  const t = thang_te_nhat(hoSo);
  const duThang = t.thu - t.chiCoDinh - t.traNo - t.sinhHoat;
  return {
    worstMonth: `T${t.thang}`,
    level: t.nhanMuc,
    // Thu không đủ trả chi cố định và nợ thì chỉ số âm: không đưa số âm cho AI, ghi "dưới 0".
    index: t.chiSo !== null && t.chiSo < 0 ? 'dưới 0' : so2(t.chiSo),
    income: tien(t.thu),
    fixedCosts: tien(t.chiCoDinh),
    debtPayments: tien(t.traNo),
    plannedLivingPerDay: tien(ngay1000(t.mucDinhTieuNgay)),
    /** Mức được tiêu mỗi ngày; null khi thu không đủ trả chi cố định và nợ (xem shortfallPerMonth). */
    affordablePerDay: t.thieuThang > 0 ? null : tien(ngay1000(t.mucSongNgay)),
    /** Thu không đủ trả chi cố định và nợ: thiếu bao nhiêu mỗi tháng (chưa tính sinh hoạt). */
    shortfallPerMonth: t.thieuThang > 0 ? tien(t.thieuThang) : null,
    /** Sau cả chi sinh hoạt: dư bao nhiêu (surplus) hoặc thiếu bao nhiêu (deficit) mỗi tháng. */
    surplusPerMonth: duThang > 0 ? tien(duThang) : null,
    deficitPerMonth: duThang < 0 ? tien(-duThang) : null,
    debts: t.cacNo.map((n) => ({ name: n.ten, perMonth: tien(n.soTien), lastMonth: ten_thang(n.hetSauThang) })),
    firstBetterMonth: t.thangKhaHon ? `T${t.thangKhaHon}` : null,
    months: tam_trang(hoSo).map((m) => ({ month: `T${m.month}`, level: TAM_TRANG[m.muc].nhan })),
  };
}

/** Việc nên làm do code viết, dùng khi AI không trả lời được hoặc viết sai số. Không có số âm. */
export function viec_nen_lam_du_phong(t: ThangTeNhat): string {
  const duThang = t.thu - t.chiCoDinh - t.traNo - t.sinhHoat;
  if (t.thieuThang > 0 || duThang < 0) {
    const thieu = t.thieuThang > 0 ? t.thieuThang : -duThang;
    return `T${t.thang} đang thiếu ${tien(thieu)}/tháng: tìm cách tăng thu, xin giãn kỳ trả nợ, hoặc hoãn khoản mua sắm mới.`;
  }
  if (t.muc === 'comfortable' || t.muc === 'ok') {
    return `Giữ chi sinh hoạt T${t.thang} quanh ${tien(ngay1000(t.mucSongNgay))}/ngày và để dành phần dư.`;
  }
  const no = t.cacNo[0];
  if (no) {
    return `Trong T${t.thang}, giữ chi sinh hoạt dưới ${tien(ngay1000(t.mucSongNgay))}/ngày và chưa nhận thêm khoản trả góp nào cho tới khi ${no.ten} trả xong (${ten_thang(no.hetSauThang)}).`;
  }
  return `Trong T${t.thang}, giữ chi sinh hoạt dưới ${tien(ngay1000(t.mucSongNgay))}/ngày.`;
}

/** Lời khuyên AI có số tiền âm hoặc nhắc tháng ngoài 6 tháng dự báo không (thì bỏ, dùng câu của code). */
export function loi_khuyen_sai(cau: string): string | null {
  if (/[-−]\s?\d/.test(cau)) return 'có số âm';
  const m = cau.match(/\bT(\d+)\b|tháng (\d+)\b/gi) ?? [];
  for (const x of m) {
    const so = Number(x.replace(/\D/g, ''));
    if (so > SO_THANG_DU_BAO) return `nhắc tháng ${so} ngoài 6 tháng dự báo`;
  }
  return null;
}
