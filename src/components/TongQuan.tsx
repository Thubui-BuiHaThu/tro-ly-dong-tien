import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { TheSucKhoe } from './TheSucKhoe';
import { formatKhoang, formatSo, formatSoTien, formatVND } from '../format';
import { GHI_CHU_CHI_SO } from '../suc_khoe';
import {
  GHI_CHU_BIEN_AN_TOAN,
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

const RED = '#c0392b';
const MUC_THEO_THU_TU: MucTamTrang[] = ['comfortable', 'ok', 'tight', 'alert'];

type Props = { hoSo: HoSo; ten: string; onNhapNhanh: (thieu: PhanThieu[]) => void; children?: ReactNode };

export function TongQuan({ hoSo, ten, onNhapNhanh, children }: Props) {
  const thieu = phan_thieu(hoSo);

  // Thiếu thu nhập hoặc chi sinh hoạt: không dự báo, không tính sức khỏe (tránh chia cho 0 và số âm vô nghĩa).
  if (thieu.length) {
    return (
      <ScrollView style={styles.flex1} contentContainerStyle={styles.page}>
        <View style={[styles.card, styles.canThem]}>
          <Text style={styles.sectionTitle}>Cần thêm thông tin</Text>
          <Text style={styles.trongText}>
            Để dự báo 6 tháng và tính sức khỏe tài chính, app cần {thieu.map((t) => NHAN_PHAN_THIEU[t]).join(' và ')} của bạn.
          </Text>
          <Pressable style={styles.nutChinh} onPress={() => onNhapNhanh(thieu)}>
            <Text style={styles.nutChinhText}>Nhập nhanh {thieu.map((t) => NHAN_PHAN_THIEU[t]).join(' và ')}</Text>
          </Pressable>
          <Text style={styles.muted}>
            Hoặc kể ở tab Trò chuyện, ví dụ “lương 9tr mỗi tháng”, “ăn uống đi lại tầm 4tr”. Soi ưu đãi vẫn dùng được: lãi năm thật và dấu
            hiệu lừa đảo không cần dòng tiền.
          </Text>
        </View>
        {(hoSo.khoan.length > 0 || hoSo.no.length > 0) && <DanhSachKhoan hoSo={hoSo} />}
        {children}
      </ScrollView>
    );
  }

  const duBao = du_bao(hoSo);
  const duBaoXau = du_bao(ho_so_xau(hoSo));
  const tamTrang = tam_trang(hoSo);

  return (
    <ScrollView style={styles.flex1} contentContainerStyle={styles.page}>
      <Text style={styles.subtitle}>
        Tổng quan 6 tháng tới của {ten} · số dư đầu kỳ {formatVND(hoSo.soDuDau)}
      </Text>

      <TheSucKhoe hoSo={hoSo} />

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Tiền còn lại và sức khỏe tài chính</Text>
        <View style={[styles.tr, styles.thead]}>
          <Text style={[styles.th, styles.colThang]}>Tháng</Text>
          <Text style={[styles.th, styles.colTien]}>Còn lại cuối tháng, thường – xấu (đ)</Text>
          <Text style={[styles.th, styles.colTien]}>Được tiêu mỗi ngày (đ)</Text>
          <Text style={[styles.th, styles.colMood]}>Sức khỏe</Text>
        </View>
        {duBao.map((t, i) => {
          const tt = tamTrang[i];
          const muc = TAM_TRANG[tt.muc];
          const xau = duBaoXau[i].balance;
          return (
            <View key={t.month} style={[styles.tr, i < duBao.length - 1 && styles.rowLine]}>
              <Text style={[styles.tdSmall, styles.colThang, styles.bold]}>T{t.month}</Text>
              <Text style={[styles.tdSmall, styles.colTien, styles.num, (t.balance < 0 || xau < 0) && styles.neg]}>
                {formatKhoang(t.balance, xau)}
              </Text>
              {tt.thieuThang > 0 ? (
                <Text style={[styles.tdSmall, styles.colTien, styles.neg]}>Thiếu {formatSoTien(tt.thieuThang)} đ/tháng</Text>
              ) : (
                <Text style={[styles.tdSmall, styles.colTien, styles.num]}>{formatSoTien(Math.round(tt.mucPhuHopNgay / 1000) * 1000)}</Text>
              )}
              <View style={styles.colMood}>
                <Text style={styles.tdSmall}>
                  {muc.emoji} {muc.nhan}
                </Text>
                <Text style={styles.muted}>chỉ số {tt.chiSo !== null && tt.chiSo < 0 ? 'dưới 0' : formatSo(tt.chiSo)}</Text>
              </View>
            </View>
          );
        })}
        <Text style={styles.muted}>{GHI_CHU_BIEN_AN_TOAN}</Text>
      </View>

      <DanhSachKhoan hoSo={hoSo} />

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

function DanhSachKhoan({ hoSo }: { hoSo: HoSo }) {
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Dòng tiền hằng tháng</Text>
      {hoSo.khoan.map((k) => (
        <View key={k.name} style={[styles.tr, styles.rowLine]}>
          <Text style={[styles.td, styles.flex1]}>{k.name}</Text>
          <Text style={[styles.td, styles.num, k.amount < 0 && styles.neg]}>
            {k.amount > 0 ? '+' : ''}
            {formatVND(k.amount)}
          </Text>
        </View>
      ))}
      {hoSo.no.map((n, i) => (
        <View key={n.name} style={[styles.tr, i < hoSo.no.length - 1 && styles.rowLine]}>
          <View style={styles.flex1}>
            <Text style={styles.td}>{n.name}</Text>
            <Text style={styles.muted}>
              Trả {lichTra(n.startMonth ?? 1, n.monthsLeft)}
              {n.dueDay ? `, ngày ${n.dueDay}` : ' · chưa có ngày đến hạn'}
            </Text>
          </View>
          <Text style={[styles.td, styles.num, styles.neg]}>{formatVND(-n.monthlyPayment)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Lịch trả trong 6 tháng dự báo; kéo dài hơn thì ghi "còn tiếp sau 6 tháng" thay vì nêu tháng ngoài dự báo. */
function lichTra(tu: number, soThang: number) {
  const den = tu + soThang - 1;
  if (den > SO_THANG_DU_BAO) return `T${tu}–T${SO_THANG_DU_BAO}, còn tiếp sau 6 tháng`;
  return soThang === 1 ? `T${tu}` : `T${tu}–T${den}`;
}

const styles = StyleSheet.create({
  trongText: { fontSize: 14, color: '#374151', lineHeight: 21 },
  canThem: { borderWidth: 1, borderColor: '#bfdbfe', backgroundColor: '#eff6ff' },
  nutChinh: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 12, alignItems: 'center', marginTop: 12 },
  nutChinhText: { color: '#fff', fontWeight: '700', fontSize: 15, textAlign: 'center' },
  page: { padding: 16, paddingBottom: 40 },
  flex1: { flex: 1 },
  subtitle: { color: '#6b7280', fontSize: 14, marginTop: 2, marginBottom: 14 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 8, color: '#111' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 6 },
  thead: { borderBottomWidth: 1, borderBottomColor: '#d1d5db', paddingTop: 0 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e7eb' },
  th: { fontSize: 12, fontWeight: '600', color: '#6b7280' },
  td: { fontSize: 14, color: '#111' },
  tdSmall: { fontSize: 13, color: '#111' },
  num: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '600' },
  neg: { color: RED },
  colThang: { width: 40 },
  colTien: { flex: 1, textAlign: 'right' },
  colMood: { width: 92, paddingLeft: 6 },
  muted: { color: '#6b7280', fontSize: 12, marginTop: 2 },
  note: { fontSize: 13, color: '#374151', lineHeight: 19 },
  legend: { marginTop: 10, gap: 4 },
  legendItem: { fontSize: 13, color: '#111' },
  footnote: { marginTop: 10, fontSize: 12, color: '#9ca3af' },
});
