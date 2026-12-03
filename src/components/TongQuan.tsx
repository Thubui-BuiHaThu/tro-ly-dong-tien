import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { FONT_TIEU_DE, type Mau, kinh, taoStyles } from '../giao_dien';

import { TheChiSinhHoat, TheHomNay } from './ChiTieuNgay';
import { TheSucKhoe } from './TheSucKhoe';
import type { KetQuaTinh } from '../chi_ngay';
import { formatSo, formatSoDu, formatSoTien, formatVND } from '../format';
import { doc_so_tien } from '../nhap_nhanh';
import { GHI_CHU_CHI_SO } from '../suc_khoe';
import { khoang_thang, thang_that } from '../thang';
import type { ThayDoi } from '../thay_doi';
import {
  GHI_CHU_BIEN_AN_TOAN,
  GHI_CHU_DU_BAO_XA,
  GHI_CHU_THAM_KHAO,
  type HoSo,
  type MucTamTrang,
  NHAN_PHAN_THIEU,
  type PhanThieu,
  SO_THANG_DU_BAO,
  TAM_TRANG,
  du_bao,
  ho_so_xau,
  phan_thieu,
  tam_trang,
} from '../tinh_toan';

const MUC_THEO_THU_TU: MucTamTrang[] = ['comfortable', 'ok', 'tight', 'alert'];
/** Nhãn sức khỏe: xanh khi ổn, vàng khi căng, đỏ khi báo động. */
const PILL: Record<MucTamTrang, 'pillOk' | 'pillWarn' | 'pillBad'> = { comfortable: 'pillOk', ok: 'pillOk', tight: 'pillWarn', alert: 'pillBad' };

type Props = {
  /** Hồ sơ để tính (chi sinh hoạt dựng từ chi tiêu theo ngày + mức ước tính). */
  hoSo: HoSo;
  /** Hồ sơ gốc: khoản có id để sửa / xóa, chi tiêu theo ngày. */
  hoSoGoc: HoSo;
  tinh: KetQuaTinh;
  coBangChiNgay: boolean;
  ten: string;
  onNhapNhanh: (thieu: PhanThieu[]) => void;
  /** Áp dụng một thay đổi: màn hình tính lại ngay, rồi lưu lên Supabase. Lỗi thì ném ra để hiện cho người dùng. */
  onThayDoi: (td: ThayDoi) => Promise<void>;
  children?: ReactNode;
};

export function TongQuan({ hoSo, hoSoGoc, tinh, coBangChiNgay, ten, onNhapNhanh, onThayDoi, children }: Props) {
  const styles = useStyles();
  const thieu = phan_thieu(hoSo);
  const homNay = new Date();
  const homNayCard = <TheHomNay hoSoGoc={hoSoGoc} coBang={coBangChiNgay} onThayDoi={onThayDoi} />;
  const chiSinhHoat = (
    <TheChiSinhHoat hoSoGoc={hoSoGoc} tinh={tinh} coBang={coBangChiNgay} onThayDoi={onThayDoi} onKhaiUocTinh={() => onNhapNhanh(['sinh_hoat'])} />
  );

  // Thiếu thu nhập, hoặc chưa có mức chi sinh hoạt ước tính (không tự khai, chưa đủ 3 ngày đã nhập): "Cần thêm dữ liệu",
  // không dự báo, không tính sức khỏe (tránh chia cho 0 và số âm vô nghĩa). Vẫn nhập chi tiêu theo ngày được.
  if (thieu.length) {
    return (
      <ScrollView style={styles.flex1} contentContainerStyle={styles.page}>
        {homNayCard}
        <View style={[styles.card, styles.canThem]}>
          <Text style={styles.sectionTitle}>Cần thêm dữ liệu</Text>
          <Text style={styles.trongText}>
            Để dự báo 12 tháng và tính sức khỏe tài chính, app cần {thieu.map((t) => NHAN_PHAN_THIEU[t]).join(' và ')} của bạn.
          </Text>
          <Pressable style={styles.nutChinh} onPress={() => onNhapNhanh(thieu)}>
            <Text style={styles.nutChinhText}>Nhập nhanh {thieu.map((t) => NHAN_PHAN_THIEU[t]).join(' và ')}</Text>
          </Pressable>
          <Text style={styles.muted}>
            Hoặc kể ở tab Trò chuyện, ví dụ “lương 9tr mỗi tháng”, “hôm nay tiêu 120k”. Soi ưu đãi vẫn dùng được: lãi năm thật và dấu
            hiệu lừa đảo không cần dòng tiền.
          </Text>
        </View>
        {chiSinhHoat}
        <SoDuDauKy hoSo={hoSoGoc} onThayDoi={onThayDoi} />
        {(hoSoGoc.khoan.length > 0 || hoSoGoc.no.length > 0) && <DanhSachKhoan hoSo={hoSoGoc} homNay={homNay} onThayDoi={onThayDoi} />}
        {children}
      </ScrollView>
    );
  }

  const duBao = du_bao(hoSo);
  const duBaoXau = du_bao(ho_so_xau(hoSo));
  const tamTrang = tam_trang(hoSo);

  return (
    <ScrollView style={styles.flex1} contentContainerStyle={styles.page}>
      {homNayCard}
      <Text style={styles.subtitle}>
        Thống kê 12 tháng tới ({khoang_thang(1, duBao.length, homNay)}) của {ten}
      </Text>

      <SoDuDauKy hoSo={hoSoGoc} onThayDoi={onThayDoi} />

      <TheSucKhoe hoSo={hoSo} />

      <Text style={styles.h2}>Tiền còn lại và sức khỏe tài chính</Text>
      <View style={styles.group}>
        <View style={[styles.li, styles.thead]}>
          <Text style={[styles.th, styles.colThang]}>Tháng</Text>
          <Text style={[styles.th, styles.colTien, styles.num]}>Còn lại cuối tháng (đ), dòng dưới: trường hợp xấu</Text>
          <Text style={[styles.th, styles.colNgay, styles.num]}>Được tiêu mỗi ngày (đ)</Text>
          <Text style={[styles.th, styles.colMood]}>Sức khỏe</Text>
        </View>
        {duBao.map((t, i) => {
          const tt = tamTrang[i];
          const muc = TAM_TRANG[tt.muc];
          const xau = duBaoXau[i].balance;
          const truoc = i === 0 ? hoSo.soDuDau : duBao[i - 1].balance;
          const truocXau = i === 0 ? hoSo.soDuDau : duBaoXau[i - 1].balance;
          const that = i === 0 && (tinh.thangNay?.thucTe ?? 0) > 0;
          return (
            <View key={t.month} style={[styles.li, styles.liVach]}>
              <View style={styles.colThang}>
                <Text style={styles.thang}>{thang_that(t.month, homNay)}</Text>
                <Text style={styles.nguon}>{that ? 'thật + ước tính' : 'ước tính'}</Text>
              </View>
              <View style={styles.colTien}>
                <Text style={[styles.so, t.balance < 0 ? styles.neg : styles.pos]}>{formatSoDu(t.balance, truoc)}</Text>
                <Text style={[styles.nho, styles.num, xau < 0 && styles.neg]}>xấu: {formatSoDu(xau, truocXau)}</Text>
              </View>
              {tt.thieuThang > 0 ? (
                <Text style={[styles.nho, styles.colNgay, styles.num, styles.neg]}>Thiếu {formatSoTien(tt.thieuThang)} đ/tháng</Text>
              ) : (
                <Text style={[styles.td, styles.colNgay, styles.num]}>{formatSoTien(Math.round(tt.mucPhuHopNgay / 1000) * 1000)}</Text>
              )}
              <View style={styles.colMood}>
                <Text style={[styles.pill, styles[PILL[tt.muc]]]}>
                  {muc.emoji} {muc.nhan}
                </Text>
                <Text style={[styles.nho, styles.giua]}>chỉ số {tt.chiSo !== null && tt.chiSo < 0 ? 'dưới 0' : formatSo(tt.chiSo)}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <Text style={[styles.muted, styles.ghiChuBang]}>
        {GHI_CHU_BIEN_AN_TOAN} Chi sinh hoạt: “thật” là các ngày bạn đã nhập, “ước tính” là ngày quên nhập và các ngày tới. Số dư âm ghi “Thiếu X (cộng dồn Y)”: X là phần thiếu thêm trong tháng, Y là tổng thiếu tới cuối tháng.{' '}
        {GHI_CHU_DU_BAO_XA}
      </Text>

      {chiSinhHoat}

      <DanhSachKhoan hoSo={hoSoGoc} homNay={homNay} onThayDoi={onThayDoi} />

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Cách đọc sức khỏe tài chính</Text>
        <Text style={styles.note}>
          Mức sống phù hợp mỗi ngày = (thu − chi cố định − trả nợ) ÷ 30. Chỉ số = mức phù hợp ÷
          mức sinh hoạt đang định tiêu.
        </Text>
        <View style={styles.legend}>
          {MUC_THEO_THU_TU.map((m, i) => {
            const muc = TAM_TRANG[m];
            const tren = i > 0 ? TAM_TRANG[MUC_THEO_THU_TU[i - 1]].tu : null;
            const khoang =
              tren === null
                ? `từ ${formatSo(muc.tu, 1)}`
                : muc.tu === -Infinity
                  ? `dưới ${formatSo(tren, 1)}`
                  : `${formatSo(muc.tu, 1)} đến dưới ${formatSo(tren, 1)}`;
            return (
              <Text key={m} style={styles.legendItem}>
                {muc.emoji} {muc.nhan}: {khoang}
              </Text>
            );
          })}
        </View>
        <Text style={styles.footnote}>
          {GHI_CHU_CHI_SO} Các ngưỡng là giả định của đội; app không giữ tiền thật. {GHI_CHU_THAM_KHAO}
        </Text>
      </View>
      {children}
    </ScrollView>
  );
}

/** Số dư đầu kỳ (tiền đang có): hiện rõ khi đang tính từ 0đ, sửa được; dự báo tính lại ngay. */
function SoDuDauKy({ hoSo, onThayDoi }: { hoSo: HoSo; onThayDoi: Props['onThayDoi'] }) {
  const styles = useStyles();
  const [sua, setSua] = useState(false);
  return (
    <View style={[styles.card, styles.soDuCard]}>
      <View style={styles.hangGiua}>
        <View style={styles.flex1}>
          <Text style={styles.td}>
            Số dư đầu kỳ: <Text style={styles.bold}>{formatVND(hoSo.soDuDau)}</Text>
          </Text>
          {hoSo.soDuDau === 0 && <Text style={styles.muted}>Đang tính từ 0đ (bạn chưa nhập số tiền đang có).</Text>}
        </View>
        {!sua && (
          <Pressable onPress={() => setSua(true)}>
            <Text style={styles.link}>Sửa</Text>
          </Pressable>
        )}
      </View>
      {sua && (
        <OSua
          giaTri={hoSo.soDuDau}
          choPhep0
          onHuy={() => setSua(false)}
          onLuu={async (v) => {
            await onThayDoi({ loai: 'so_du', soDuDau: v });
            setSua(false);
          }}
        />
      )}
    </View>
  );
}

/** Ô sửa một số tiền: gõ "8tr5", "800k"…; Lưu thì gọi onLuu (lỗi hiện ngay dưới ô). */
function OSua({
  giaTri,
  choPhep0,
  onLuu,
  onHuy,
  nhan = 'Số tiền',
}: {
  giaTri: number;
  choPhep0?: boolean;
  onLuu: (v: number) => Promise<void>;
  onHuy: () => void;
  nhan?: string;
}) {
  const styles = useStyles();
  const [go, setGo] = useState(String(giaTri));
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const so = go.trim() === '0' && choPhep0 ? 0 : doc_so_tien(go);
  return (
    <View style={styles.oSua}>
      <Text style={styles.muted}>{nhan}</Text>
      <View style={styles.hangGiua}>
        <TextInput style={styles.input} value={go} onChangeText={setGo} inputMode="text" />
        <Pressable
          style={[styles.nutNho, (so === null || dang) && styles.tat]}
          disabled={so === null || dang}
          onPress={async () => {
            if (so === null) return;
            setDang(true);
            setLoi(null);
            try {
              await onLuu(so);
            } catch (e) {
              setLoi((e as Error).message);
            }
            setDang(false);
          }}
        >
          <Text style={styles.nutNhoText}>Lưu</Text>
        </Pressable>
        <Pressable onPress={onHuy}>
          <Text style={styles.link}>Hủy</Text>
        </Pressable>
      </View>
      {so === null && go.trim() !== '' && <Text style={styles.loi}>Chưa đọc được số này (ví dụ 8tr5, 800k, 8500000).</Text>}
      {loi && <Text style={styles.loi}>{loi}</Text>}
    </View>
  );
}

/** Nút Xóa bấm hai lần mới xóa. */
function NutXoa({ onXoa }: { onXoa: () => Promise<void> }) {
  const styles = useStyles();
  const [hoi, setHoi] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  return (
    <View>
      <Pressable
        onPress={async () => {
          if (!hoi) return setHoi(true);
          try {
            await onXoa();
          } catch (e) {
            setLoi((e as Error).message);
            setHoi(false);
          }
        }}
      >
        <Text style={[styles.link, styles.neg]}>{hoi ? 'Bấm lần nữa để xóa' : 'Xóa'}</Text>
      </Pressable>
      {loi && <Text style={styles.loi}>{loi}</Text>}
    </View>
  );
}

const NHAN_LOAI_KHOAN: Record<string, string> = { income: 'Thu nhập', fixed: 'Chi cố định', living: 'Mức chi sinh hoạt ước tính (bạn tự khai)', one_off: 'Chi một lần' };

/** Danh sách khoản: sửa số tiền hoặc xóa từng khoản (có id); dự báo và sức khỏe tài chính tính lại ngay. */
function DanhSachKhoan({ hoSo, homNay, onThayDoi }: { hoSo: HoSo; homNay: Date; onThayDoi: Props['onThayDoi'] }) {
  const styles = useStyles();
  const [dangSua, setDangSua] = useState<string | null>(null);
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Dòng tiền hằng tháng</Text>
      {hoSo.khoan.map((k, i) => {
        const khoa = `k${k.id ?? `x${i}`}`;
        return (
          <View key={khoa} style={styles.rowLine}>
            <View style={styles.tr}>
              <View style={styles.flex1}>
                <Text style={styles.td}>{k.name}</Text>
                <Text style={styles.muted}>{NHAN_LOAI_KHOAN[k.type]}</Text>
              </View>
              <Text style={[styles.td, styles.num, k.amount < 0 && styles.neg]}>
                {k.amount > 0 ? '+' : ''}
                {formatVND(k.amount)}
              </Text>
              {k.id !== undefined && dangSua !== khoa && (
                <View style={styles.hanhDong}>
                  <Pressable onPress={() => setDangSua(khoa)}>
                    <Text style={styles.link}>Sửa</Text>
                  </Pressable>
                  <NutXoa onXoa={() => onThayDoi({ loai: 'xoa_khoan', id: k.id as number })} />
                </View>
              )}
            </View>
            {dangSua === khoa && k.id !== undefined && (
              <OSua
                nhan={k.amount > 0 ? 'Số tiền vào mỗi tháng' : 'Số tiền ra mỗi tháng'}
                giaTri={Math.abs(k.amount)}
                onHuy={() => setDangSua(null)}
                onLuu={async (v) => {
                  // Giữ dấu theo loại: thu là dương, chi là âm.
                  await onThayDoi({ loai: 'sua_khoan', id: k.id as number, amount: k.amount > 0 ? v : -v });
                  setDangSua(null);
                }}
              />
            )}
          </View>
        );
      })}
      {hoSo.no.map((n, i) => {
        const khoa = `n${n.id ?? `x${i}`}`;
        return (
          <View key={khoa} style={i < hoSo.no.length - 1 && styles.rowLine}>
            <View style={styles.tr}>
              <View style={styles.flex1}>
                <Text style={styles.td}>{n.name}</Text>
                <Text style={styles.muted}>
                  Trả {lichTra(n.startMonth ?? 1, n.monthsLeft, homNay)} ({n.monthsLeft} kỳ)
                  {n.dueDay ? `, ngày ${n.dueDay}` : ' · chưa có ngày đến hạn'}
                </Text>
              </View>
              <Text style={[styles.td, styles.num, styles.neg]}>{formatVND(-n.monthlyPayment)}</Text>
              {n.id !== undefined && dangSua !== khoa && (
                <View style={styles.hanhDong}>
                  <Pressable onPress={() => setDangSua(khoa)}>
                    <Text style={styles.link}>Sửa</Text>
                  </Pressable>
                  <NutXoa onXoa={() => onThayDoi({ loai: 'xoa_no', id: n.id as number })} />
                </View>
              )}
            </View>
            {dangSua === khoa && n.id !== undefined && (
              <SuaNo
                tien={n.monthlyPayment}
                soKy={n.monthsLeft}
                onHuy={() => setDangSua(null)}
                onLuu={async (tien, soKy) => {
                  await onThayDoi({ loai: 'sua_no', id: n.id as number, monthlyPayment: tien, monthsLeft: soKy });
                  setDangSua(null);
                }}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

function SuaNo({ tien, soKy, onLuu, onHuy }: { tien: number; soKy: number; onLuu: (tien: number, soKy: number) => Promise<void>; onHuy: () => void }) {
  const styles = useStyles();
  const [ky, setKy] = useState(String(soKy));
  const soKyMoi = /^\d{1,3}$/.test(ky.trim()) && Number(ky) >= 1 && Number(ky) <= 120 ? Number(ky) : null;
  return (
    <View>
      <Text style={styles.muted}>Còn mấy kỳ</Text>
      <TextInput style={[styles.input, styles.inputKy]} value={ky} onChangeText={setKy} inputMode="numeric" />
      {soKyMoi === null && <Text style={styles.loi}>Số kỳ từ 1 đến 120.</Text>}
      <OSua
        nhan="Trả mỗi tháng"
        giaTri={tien}
        onHuy={onHuy}
        onLuu={async (v) => {
          if (soKyMoi === null) throw new Error('Số kỳ từ 1 đến 120.');
          await onLuu(v, soKyMoi);
        }}
      />
    </View>
  );
}

/** Lịch trả bằng tháng thật trong 12 tháng dự báo; kéo dài hơn thì ghi "còn tiếp sau 12 tháng". */
function lichTra(tu: number, soThang: number, homNay: Date) {
  const den = tu + soThang - 1;
  if (den > SO_THANG_DU_BAO) return `${khoang_thang(tu, SO_THANG_DU_BAO, homNay)}, còn tiếp sau 12 tháng`;
  return khoang_thang(tu, den, homNay);
}

const useStyles = taoStyles((m: Mau, k) =>
  StyleSheet.create({
    trongText: { ...k.td, marginBottom: 4 },
    soDuCard: { paddingVertical: 14 },
    hangGiua: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
    hanhDong: { alignItems: 'flex-end', gap: 4, marginLeft: 8 },
    link: { ...k.link, fontSize: 14, paddingVertical: 4 },
    oSua: { paddingBottom: 10 },
    input: { ...k.input, flex: 1, minWidth: 100 },
    inputKy: { flex: 0, width: 90, marginBottom: 4 },
    nutNho: k.nutChinhNho,
    nutNhoText: { ...k.nutChinhText, fontSize: 15 },
    tat: k.tat,
    loi: { ...k.loi, fontSize: 13, marginTop: 4 },
    canThem: { backgroundColor: m.hongNhat },
    nutChinh: { ...k.nutChinh, marginTop: 12, marginBottom: 8 },
    nutChinhText: k.nutChinhText,
    page: { padding: 16, paddingBottom: 48 },
    flex1: { flex: 1 },
    subtitle: { ...k.muted, fontSize: 14, marginTop: 2, marginBottom: 14, marginHorizontal: 4 },
    card: k.the,
    sectionTitle: k.tieuDe,
    h2: { ...FONT_TIEU_DE, fontSize: 15, lineHeight: 20, fontWeight: '700', color: m.hongChu, marginTop: 8, marginBottom: 8, marginHorizontal: 12 },
    group: { ...kinh(m), borderRadius: 24, overflow: 'hidden', marginBottom: 8 },
    li: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 60, paddingVertical: 8, paddingHorizontal: 14 },
    liVach: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: m.vach },
    thead: { minHeight: 44 },
    rowLine: k.vach,
    tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 8 },
    th: { ...k.muted, fontSize: 12, fontWeight: '600' },
    td: k.td,
    thang: { ...k.td, fontWeight: '600' },
    nguon: { ...k.muted, fontSize: 12, marginTop: 1 },
    so: { ...k.td, fontWeight: '600', textAlign: 'right', fontVariant: ['tabular-nums'] },
    nho: { ...k.muted, fontSize: 12, marginTop: 1 },
    num: { textAlign: 'right', fontVariant: ['tabular-nums'] },
    giua: { textAlign: 'center' },
    bold: { fontWeight: '600' },
    neg: { color: m.chi },
    pos: { color: m.thu },
    colThang: { width: 72 },
    colTien: { flex: 1.2 },
    colNgay: { flex: 1 },
    colMood: { width: 92, alignItems: 'center' },
    pill: { fontSize: 12, fontWeight: '600', borderRadius: 10, paddingVertical: 3, paddingHorizontal: 8, overflow: 'hidden', textAlign: 'center', alignSelf: 'stretch' },
    pillOk: { backgroundColor: m.thuNhat, color: m.thu },
    pillWarn: { backgroundColor: m.vangNhat, color: m.vang },
    pillBad: { backgroundColor: m.chiNhat, color: m.chi },
    ghiChuBang: { marginHorizontal: 12, marginBottom: 16 },
    muted: { ...k.muted, marginTop: 2 },
    note: { ...k.td, fontSize: 14, lineHeight: 20 },
    legend: { marginTop: 10, gap: 4 },
    legendItem: { ...k.td, fontSize: 14 },
    footnote: { ...k.muted, marginTop: 10, fontSize: 12 },
  }),
);
