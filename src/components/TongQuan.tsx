import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { TheSucKhoe } from './TheSucKhoe';
import { formatSo, formatSoTien, formatVND } from '../format';
import { GHI_CHU_CHI_SO } from '../suc_khoe';
import { type HoSo, type MucTamTrang, TAM_TRANG, du_bao, tam_trang } from '../tinh_toan';

const RED = '#c0392b';
const MUC_THEO_THU_TU: MucTamTrang[] = ['comfortable', 'ok', 'tight', 'alert'];

export function TongQuan({ hoSo, ten, children }: { hoSo: HoSo; ten: string; children?: ReactNode }) {
  const duBao = du_bao(hoSo);
  const tamTrang = tam_trang(hoSo);

  // Tài khoản trống (chọn bắt đầu trống hoặc đã xóa dữ liệu mẫu): chưa tính gì, chỉ hướng dẫn và nút quản lý dữ liệu.
  if (hoSo.khoan.length === 0 && hoSo.no.length === 0) {
    return (
      <ScrollView style={styles.flex1} contentContainerStyle={styles.page}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Chưa có khoản nào</Text>
          <Text style={styles.trongText}>
            Vào tab Trò chuyện và kể như nói chuyện bình thường, ví dụ “lương 9tr mỗi tháng”, “tiền trọ 3tr”, “ăn uống tầm 4tr”, “trả
            góp điện thoại 1tr2, còn 10 kỳ”. Mỗi khoản hiện thành thẻ để bạn kiểm tra và bấm Xác nhận. Có thu nhập và chi phí rồi, màn này
            sẽ hiện dòng tiền 6 tháng và sức khỏe tài chính.
          </Text>
        </View>
        {children}
      </ScrollView>
    );
  }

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
          <Text style={[styles.th, styles.colTien]}>Còn lại cuối tháng (đ)</Text>
          <Text style={[styles.th, styles.colTien]}>Phù hợp mỗi ngày (đ)</Text>
          <Text style={[styles.th, styles.colMood]}>Sức khỏe</Text>
        </View>
        {duBao.map((t, i) => {
          const tt = tamTrang[i];
          const muc = TAM_TRANG[tt.muc];
          return (
            <View key={t.month} style={[styles.tr, i < duBao.length - 1 && styles.rowLine]}>
              <Text style={[styles.tdSmall, styles.colThang, styles.bold]}>T{t.month}</Text>
              <Text style={[styles.tdSmall, styles.colTien, styles.num, t.balance < 0 && styles.neg]}>
                {formatSoTien(t.balance)}
              </Text>
              <Text style={[styles.tdSmall, styles.colTien, styles.num]}>
                {formatSoTien(Math.round(tt.mucPhuHopNgay / 1000) * 1000)}
              </Text>
              <View style={styles.colMood}>
                <Text style={styles.tdSmall}>
                  {muc.emoji} {muc.nhan}
                </Text>
                <Text style={styles.muted}>chỉ số {formatSo(tt.chiSo)}</Text>
              </View>
            </View>
          );
        })}
      </View>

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
          {GHI_CHU_CHI_SO} Các ngưỡng là giả định của đội. Nhân vật và số liệu là giả định; app không giữ tiền thật.
        </Text>
      </View>
      {children}
    </ScrollView>
  );
}

function lichTra(tu: number, soThang: number) {
  return soThang === 1 ? `T${tu}` : `T${tu}–T${tu + soThang - 1}`;
}

const styles = StyleSheet.create({
  trongText: { fontSize: 14, color: '#374151', lineHeight: 21 },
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
