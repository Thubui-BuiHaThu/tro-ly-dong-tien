// Sức khỏe tài chính: cùng công thức và 4 mức với tam_trang trong tinh_toan.ts (chỉ đổi tên hiển thị).
// Mọi con số ở đây do code tính; AI chỉ viết một câu "việc nên làm" từ số liệu này.
import type { PhanTich } from './soi_uu_dai';
import { type HoSo, type MucTamTrang, TAM_TRANG, noTrongThang, tam_trang } from './tinh_toan';

export const GHI_CHU_CHI_SO = 'Chỉ số tự đánh giá, không phải điểm tín dụng.';

/** Tiền dạng "1.500.000đ" (giống cách AI được yêu cầu chép lại). */
const tien = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;
const ngay1000 = (n: number) => Math.round(n / 1000) * 1000;
const so2 = (x: number) => (Number.isFinite(x) ? (Math.round(x * 100) / 100).toLocaleString('vi-VN') : x > 0 ? '∞' : '−∞');

// ---------- (1) Banner khi phương án mua làm tháng nào xuống Báo động ----------

export type ThangBaoDong = {
  thang: number;
  /** Mức sống mỗi ngày còn lại sau khi trả cố định và nợ (có thể âm). */
  mucSongNgay: number;
  /** Mức sinh hoạt đang định tiêu mỗi ngày. */
  mucDinhTieuNgay: number;
  chiSo: number;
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
  const conLai = b.mucSongNgay >= 0 ? `còn ${tien(ngay1000(b.mucSongNgay))}/ngày` : `thiếu ${tien(ngay1000(-b.mucSongNgay))}/ngày`;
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
  chiSo: number;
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
  const te = tt.reduce((a, b) => (b.chiSo < a.chiSo ? b : a));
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

/** Lý do bằng lời (code viết). */
export function ly_do(t: ThangTeNhat): string {
  const no = t.cacNo.length ? `, trả nợ ${tien(t.traNo)} (nhiều nhất là ${t.cacNo[0].ten} ${tien(t.cacNo[0].soTien)})` : '';
  return (
    `Thu ${tien(t.thu)} trừ chi cố định ${tien(t.chiCoDinh)}${no}, còn ${tien(ngay1000(t.mucSongNgay))}/ngày ` +
    `so với ${tien(ngay1000(t.mucDinhTieuNgay))}/ngày bạn định tiêu (chỉ số ${so2(t.chiSo)}).`
  );
}

/** Số liệu gửi AI: chỉ có chuỗi đã định dạng để AI chép đúng; code kiểm tra AI không thêm số lạ. */
export function so_lieu_suc_khoe(hoSo: HoSo) {
  const t = thang_te_nhat(hoSo);
  return {
    worstMonth: `T${t.thang}`,
    level: t.nhanMuc,
    index: so2(t.chiSo),
    income: tien(t.thu),
    fixedCosts: tien(t.chiCoDinh),
    debtPayments: tien(t.traNo),
    plannedLivingPerDay: tien(ngay1000(t.mucDinhTieuNgay)),
    affordablePerDay: tien(ngay1000(t.mucSongNgay)),
    /** Dương: còn dư so với mức định tiêu; âm: thiếu. */
    leftoverPerDay: tien(ngay1000(t.mucSongNgay) - ngay1000(t.mucDinhTieuNgay)),
    leftoverPerMonth: tien(t.thu - t.chiCoDinh - t.traNo - t.sinhHoat),
    debts: t.cacNo.map((n) => ({ name: n.ten, perMonth: tien(n.soTien), lastMonth: `T${n.hetSauThang}` })),
    firstBetterMonth: t.thangKhaHon ? `T${t.thangKhaHon}` : null,
    months: tam_trang(hoSo).map((m) => ({ month: `T${m.month}`, level: TAM_TRANG[m.muc].nhan })),
  };
}

/** Việc nên làm do code viết, dùng khi AI không trả lời được hoặc viết sai số. */
export function viec_nen_lam_du_phong(t: ThangTeNhat): string {
  if (t.muc === 'comfortable' || t.muc === 'ok') {
    return `Giữ chi sinh hoạt T${t.thang} quanh ${tien(ngay1000(t.mucSongNgay))}/ngày và để dành phần dư.`;
  }
  const no = t.cacNo[0];
  if (no) {
    return `Trong T${t.thang}, giữ chi sinh hoạt dưới ${tien(ngay1000(Math.max(t.mucSongNgay, 0)))}/ngày và chưa nhận thêm khoản trả góp nào cho tới khi ${no.ten} trả xong ở T${no.hetSauThang}.`;
  }
  return `Trong T${t.thang}, giữ chi sinh hoạt dưới ${tien(ngay1000(Math.max(t.mucSongNgay, 0)))}/ngày.`;
}
