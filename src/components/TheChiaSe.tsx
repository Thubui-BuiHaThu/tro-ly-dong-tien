import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { chia_se_bao_cao } from '../api';
import { type Kenh, NHAN_DAU_HIEU_OPS, NHAN_KENH, NHAN_KIEU, NHAN_RUI_RO, doan_kenh, tao_bao_cao } from '../ops';
import type { DauHieu } from '../soi_uu_dai';

const RED = '#c0392b';

/**
 * Sau khi có kết quả soi: hỏi có chia sẻ ẩn danh cho đội chống gian lận không. Mặc định KHÔNG gửi gì;
 * chỉ khi bấm "Đồng ý chia sẻ" mới gửi đúng phần xem trước bên dưới (đã ẩn thông tin, không ảnh, không tài khoản).
 */
export function TheChiaSe({ nguon, dauHieu, laiNam, onMoOps }: { nguon: string; dauHieu: DauHieu[]; laiNam: number; onMoOps?: () => void }) {
  const [chon, setChon] = useState<'khong' | 'xem' | 'dang' | 'xong'>('khong');
  const [kenh, setKenh] = useState<Kenh>(() => doan_kenh(nguon));
  const [loi, setLoi] = useState<string | null>(null);
  const lai = Number.isFinite(laiNam) ? laiNam : null;
  const signals = dauHieu.map((d) => d.kind);

  const xemTruoc = useMemo(() => {
    try {
      return tao_bao_cao({ text: nguon, signals, est_yearly_rate: lai, channel: kenh });
    } catch {
      return null;
    }
    // signals đổi theo dauHieu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nguon, dauHieu, lai, kenh]);

  if (!xemTruoc) return null;

  const gui = async () => {
    setChon('dang');
    setLoi(null);
    try {
      await chia_se_bao_cao({ text: nguon, signals, est_yearly_rate: lai, channel: kenh });
      setChon('xong');
    } catch (e) {
      setLoi((e as Error).message);
      setChon('xem');
    }
  };

  if (chon === 'xong') {
    return (
      <View style={styles.card}>
        <Text style={styles.xong}>✅ Đã chia sẻ ẩn danh. Cảm ơn bạn đã giúp cảnh báo người khác!</Text>
        {onMoOps && (
          <Pressable onPress={onMoOps}>
            <Text style={styles.link}>Xem bảng cảnh báo của đội chống gian lận →</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Chia sẻ ẩn danh mẫu này cho đội chống gian lận?</Text>
      <Text style={styles.muted}>
        Giúp đội vận hành phát hiện chiêu lừa mới. Mặc định là không chia sẻ. Nếu đồng ý, chỉ gửi phần dưới đây: không có tài khoản của bạn,
        không có ảnh gốc; số điện thoại, số tài khoản, tên người đã được xóa, link chỉ giữ tên miền.
      </Text>

      {chon === 'khong' ? (
        <View style={styles.row}>
          <View style={[styles.btn, styles.btnChon]}>
            <Text style={styles.btnChonText}>● Không chia sẻ</Text>
          </View>
          <Pressable style={[styles.btn, styles.btnPhu]} onPress={() => setChon('xem')}>
            <Text style={styles.btnPhuText}>Xem phần sẽ gửi</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.xemTruoc}>
            <Dong nhan="Kiểu" giaTri={NHAN_KIEU[xemTruoc.scam_type]} />
            <Dong nhan="Nguy cơ lừa đảo" giaTri={`${NHAN_RUI_RO[xemTruoc.risk_level]} (điểm ${xemTruoc.risk_score})`} />
            <Dong nhan="Dấu hiệu" giaTri={xemTruoc.signals.map((s) => NHAN_DAU_HIEU_OPS[s]).join(', ') || 'Không có'} />
            <Dong nhan="Lãi năm ước tính" giaTri={xemTruoc.est_yearly_rate == null ? 'Không rõ' : `khoảng ${Math.round(xemTruoc.est_yearly_rate * 100)}%`} />
            <Text style={styles.nhan}>Kênh nhận được</Text>
            <View style={styles.chips}>
              {(Object.keys(NHAN_KENH) as Kenh[]).map((k) => (
                <Pressable key={k} style={[styles.chip, kenh === k && styles.chipOn]} onPress={() => setKenh(k)}>
                  <Text style={[styles.chipText, kenh === k && styles.chipTextOn]}>{NHAN_KENH[k]}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.nhan}>Nội dung đã ẩn thông tin</Text>
            <Text style={styles.noiDung}>{xemTruoc.redacted_text}</Text>
          </View>
          {loi && <Text style={styles.loi}>{loi}</Text>}
          <View style={styles.row}>
            <Pressable style={[styles.btn, styles.btnPhu]} onPress={() => setChon('khong')} disabled={chon === 'dang'}>
              <Text style={styles.btnPhuText}>Không chia sẻ</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.btnChinh, chon === 'dang' && styles.tat]} onPress={gui} disabled={chon === 'dang'}>
              {chon === 'dang' ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnChinhText}>Đồng ý chia sẻ</Text>}
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

function Dong({ nhan, giaTri }: { nhan: string; giaTri: string }) {
  return (
    <View style={styles.dong}>
      <Text style={styles.nhanDong}>{nhan}</Text>
      <Text style={styles.giaTri}>{giaTri}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  title: { fontSize: 15, fontWeight: '600', color: '#111' },
  muted: { color: '#6b7280', fontSize: 13, marginTop: 6, lineHeight: 18 },
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: { flex: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  btnChon: { backgroundColor: '#eef2ff', borderWidth: 1, borderColor: '#2563eb' },
  btnChonText: { color: '#1d4ed8', fontWeight: '600' },
  btnPhu: { backgroundColor: '#eef0f3' },
  btnPhuText: { color: '#374151', fontWeight: '600' },
  btnChinh: { backgroundColor: '#2563eb' },
  btnChinhText: { color: '#fff', fontWeight: '600' },
  tat: { opacity: 0.5 },
  xemTruoc: { marginTop: 12, backgroundColor: '#f9fafb', borderRadius: 10, padding: 10 },
  dong: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 3 },
  nhanDong: { color: '#6b7280', fontSize: 13 },
  giaTri: { color: '#111', fontSize: 13, flexShrink: 1, textAlign: 'right' },
  nhan: { color: '#6b7280', fontSize: 13, marginTop: 8, marginBottom: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: '#d1d5db' },
  chipOn: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  chipText: { color: '#374151', fontSize: 13 },
  chipTextOn: { color: '#fff' },
  noiDung: { color: '#111', fontSize: 13, lineHeight: 19 },
  loi: { color: RED, marginTop: 8 },
  xong: { color: '#1a7f4b', fontWeight: '600' },
  link: { color: '#2563eb', marginTop: 8, fontWeight: '600' },
});
