// API công khai /api/v1/scan: dựng kết quả từ phần AI đọc (giống api/offer) bằng đúng các hàm tính của app.
import { GHI_CHU_CHI_PHI_VAY, NHAN_DAU_HIEU_OPS, NHAN_KIEU, hai_nhan, ten_mien } from './ops';
import { kiem_tra_gia_danh } from './gia_danh';
import { CAC_LOAI_DAU_HIEU, CHUA_RO_LAI, type DauHieu, type LoaiDauHieu, type UuDaiNhap, NHAN_DAU_HIEU, cac_ky_tra, du_so, gop_dau_hieu, kiem_tra_uu_dai, phan_tich, soi_dau_hieu } from './soi_uu_dai';
import { GHI_CHU_CHI_SO, thang_bao_dong } from './suc_khoe';
import { cac_thang_that, thang_that } from './thang';
import { GHI_CHU_BIEN_AN_TOAN, GHI_CHU_DU_BAO_XA, SO_THANG_DU_BAO, thieu_cong_don, GHI_CHU_THAM_KHAO, type HoSo, type Khoan, type No, NHAN_KET_LUAN, NHAN_PHAN_THIEU, TAM_TRANG, lai_that, phan_thieu } from './tinh_toan';

export class LoiDauVao extends Error {}

const soKhongAm = (x: unknown, max = 1e11) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max;
const soNguyen = (x: unknown, min: number, max: number) => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;

/**
 * Dòng tiền hàng tháng (tuỳ chọn) của người dùng, đơn vị đồng:
 * { monthlyIncome, monthlyFixedCosts, monthlyLivingCosts, startingBalance?, debts?: [{ name?, monthlyPayment, monthsLeft }] }
 */
export function doc_dong_tien(raw: unknown): HoSo | null {
  if (raw == null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) throw new LoiDauVao('cashflow phải là một object.');
  const c = raw as Record<string, unknown>;
  for (const k of ['monthlyIncome', 'monthlyFixedCosts', 'monthlyLivingCosts'] as const) {
    if (!soKhongAm(c[k])) throw new LoiDauVao(`cashflow.${k} phải là số không âm (đồng).`);
  }
  if (c.startingBalance != null && !(typeof c.startingBalance === 'number' && Number.isFinite(c.startingBalance) && Math.abs(c.startingBalance) <= 1e11)) {
    throw new LoiDauVao('cashflow.startingBalance phải là số (đồng).');
  }
  const debtsRaw = c.debts == null ? [] : c.debts;
  if (!Array.isArray(debtsRaw) || debtsRaw.length > 20) throw new LoiDauVao('cashflow.debts phải là mảng tối đa 20 khoản.');
  const no: No[] = debtsRaw.map((d, i) => {
    const x = (d ?? {}) as Record<string, unknown>;
    if (!soKhongAm(x.monthlyPayment) || !soNguyen(x.monthsLeft, 1, 120)) {
      throw new LoiDauVao(`cashflow.debts[${i}] cần monthlyPayment (đồng) và monthsLeft (1–120).`);
    }
    return { name: typeof x.name === 'string' && x.name.trim() ? x.name.trim().slice(0, 60) : `Khoản nợ ${i + 1}`, monthlyPayment: x.monthlyPayment as number, monthsLeft: x.monthsLeft as number };
  });
  const khoan: Khoan[] = [
    { type: 'income', name: 'Thu nhập', amount: c.monthlyIncome as number },
    { type: 'fixed', name: 'Chi cố định', amount: -(c.monthlyFixedCosts as number) },
    { type: 'living', name: 'Sinh hoạt', amount: -(c.monthlyLivingCosts as number) },
  ];
  return { soDuDau: (c.startingBalance as number | undefined) ?? 0, khoan, no };
}

/** Phần AI đọc được, đúng kiểu api/offer trả ra (sau lam_sach_doc). */
export type DaDoc = {
  status: 'ok' | 'need_more_info';
  question: string;
  missing: string[];
  offer: UuDaiNhap;
  interestNote?: string | null;
  monthlyPaymentStated: number;
  interestBasisRead: string;
  redFlags: { kind: string; detail: string }[];
  sourceText: string;
  sender?: string;
  qrNote?: string | null;
};

const tron = (x: number) => Math.round(x);

/** Kết quả trả cho bên gọi API. Không trả lại nội dung gốc hay ảnh. */
export function ket_qua_quet(doc: DaDoc, hoSo: HoSo | null, homNay: Date = new Date()) {
  const u = doc.offer;
  const dauHieu: DauHieu[] = gop_dau_hieu(
    doc.redFlags.filter((f): f is DauHieu => (CAC_LOAI_DAU_HIEU as string[]).includes(f.kind)),
    soi_dau_hieu(doc.sourceText, doc.sender ?? ''),
  );
  // Lãi hoặc phí chưa rõ (quảng cáo không ghi) thì không tính lãi thật: không coi là 0.
  const uDu = du_so(u) && doc.status === 'ok' && !kiem_tra_uu_dai(u) ? u : null;

  let realCost = null;
  let laiNam: number | null = null;
  if (uDu) {
    const u = uDu;
    const cacKy = cac_ky_tra(u);
    const tongTra = cacKy.reduce((s, p) => s + p, 0) + u.upfrontFee;
    laiNam = lai_that(u.price - u.upfrontFee, cacKy).laiNam;
    realCost = {
      monthlyPayments: cacKy.map(tron),
      totalPaid: tron(tongTra),
      extraCost: tron(tongTra - u.price),
      realYearlyRatePercent: Math.round(laiNam * 100),
    };
  }

  const nhan = hai_nhan(dauHieu.map((d) => d.kind as LoaiDauHieu), laiNam);

  // Dòng tiền gửi kèm nhưng thu nhập hoặc chi sinh hoạt bằng 0: không kết luận (tránh chia cho 0, số vô nghĩa).
  const thieu = hoSo ? phan_thieu(hoSo) : [];
  let verdict = null;
  if (hoSo && uDu && thieu.length === 0) {
    const pt = phan_tich(hoSo, uDu);
    verdict = {
      code: pt.ketQua.verdict,
      label: NHAN_KET_LUAN[pt.ketQua.verdict],
      /** Tháng thật của từng phần tử trong các mảng 12 tháng (phần tử đầu = tháng này). */
      monthLabels: cac_thang_that(SO_THANG_DU_BAO, homNay),
      balancesEnd: pt.ketQua.balances.map(tron),
      balancesEndWorstCase: pt.ketQua.balancesXau.map(tron),
      negativeMonths: pt.ketQua.balances.flatMap((b, i) => (b < 0 ? [i + 1] : [])),
      /** Số dư âm ghi bằng phần thiếu: thiếu riêng tháng đó và cộng dồn (số dương). */
      shortfalls: pt.ketQua.balances.flatMap((b, i, ds) => {
        const t = thieu_cong_don(b, i === 0 ? hoSo.soDuDau : ds[i - 1]);
        return t ? [{ month: i + 1, label: thang_that(i + 1, homNay), thisMonth: tron(t.thieuThang), cumulative: tron(t.congDon) }] : [];
      }),
      financialHealth: pt.tamTrang.map((t) => ({
        month: t.month,
        label: thang_that(t.month, homNay),
        level: TAM_TRANG[t.muc].nhan,
        index: t.chiSo === null ? null : Math.round(t.chiSo * 100) / 100,
        shortfallPerMonth: t.thieuThang > 0 ? tron(t.thieuThang) : null,
      })),
      alertMonths: thang_bao_dong(hoSo, pt).map((b) => b.thang),
      waitAndPayCash: pt.choMua
        ? { buyAtEndOfMonth: pt.choMua.thangMua, monthLabel: thang_that(pt.choMua.thangMua, homNay), label: NHAN_KET_LUAN[pt.choMua.verdict] }
        : null,
    };
  }

  return {
    status: doc.status,
    question: doc.status === 'need_more_info' ? doc.question : null,
    missing: doc.missing,
    extracted: {
      product: u.product,
      price: u.price,
      months: u.months,
      /** null: quảng cáo không ghi lãi suất (không phải 0%). */
      interestRatePercentPerMonth: u.interestRate === null ? null : Math.round(u.interestRate * 10000) / 100,
      interestNote: u.interestRate === null ? CHUA_RO_LAI : (doc.interestNote ?? null),
      interestBasis: doc.interestBasisRead,
      monthlyFee: u.monthlyFee,
      upfrontFee: u.upfrontFee,
      promises: u.promises,
    },
    realCost,
    redFlags: dauHieu.map((d) => ({ kind: d.kind, label: NHAN_DAU_HIEU[d.kind], detail: d.detail })),
    domains: ten_mien(doc.sourceText),
    // Hai nhãn riêng: nguy cơ lừa đảo (theo dấu hiệu) và chi phí vay (theo lãi năm thật). Lãi cao không có nghĩa là lừa đảo.
    fraudRisk: {
      level: nhan.luaDao.muc,
      label: nhan.luaDao.nhan,
      score: nhan.luaDao.diem,
      scamType: nhan.luaDao.kieu,
      scamTypeLabel: NHAN_KIEU[nhan.luaDao.kieu],
      signals: nhan.luaDao.signals.map((s) => ({ code: s, label: NHAN_DAU_HIEU_OPS[s] })),
      reminder: nhan.luaDao.loiNhac,
      /** Nội dung nhân danh một tổ chức mà không thấy dấu hiệu bất thường: nhắc tự kiểm tra nguồn. */
      sourceNote: kiem_tra_gia_danh(doc.sourceText, doc.sender ?? '').ghiChu,
      qrNote: doc.qrNote ?? null,
      claimedSender: kiem_tra_gia_danh(doc.sourceText, doc.sender ?? '').toChuc?.ten ?? null,
    },
    borrowingCost: nhan.chiPhi
      ? { level: nhan.chiPhi.muc, label: nhan.chiPhi.nhan, realYearlyRatePercent: nhan.chiPhi.phanTram, thresholds: GHI_CHU_CHI_PHI_VAY }
      : { level: null, label: 'Chưa rõ', realYearlyRatePercent: null, thresholds: GHI_CHU_CHI_PHI_VAY },
    verdict,
    notes: [
      hoSo ? null : 'Gửi kèm "cashflow" để nhận kết luận Vừa sức / Căng / Vượt sức.',
      thieu.length ? `cashflow chưa có ${thieu.map((t) => NHAN_PHAN_THIEU[t]).join(' và ')} (bằng 0), nên chưa kết luận theo dòng tiền.` : null,
      verdict ? GHI_CHU_BIEN_AN_TOAN : null,
      verdict ? `Dự báo ${SO_THANG_DU_BAO} tháng, tháng đầu là ${thang_that(1, homNay)}. ${GHI_CHU_DU_BAO_XA}` : null,
      doc.status === 'need_more_info' ? 'Thiếu số để tính lãi thật; hỏi lại người dùng phần trong "question".' : null,
      GHI_CHU_CHI_SO,
      GHI_CHU_THAM_KHAO,
    ].filter(Boolean),
  };
}
