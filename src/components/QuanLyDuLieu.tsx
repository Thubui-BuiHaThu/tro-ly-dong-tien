import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { reset_demo, xoa_du_lieu_cua_toi } from '../du_lieu';

type Viec = 'reset' | 'xoa';

/** Reset demo và Xóa dữ liệu của tôi; mỗi nút phải bấm lần hai để xác nhận. */
export function QuanLyDuLieu({ onDaReset, onDaXoa }: { onDaReset: () => void; onDaXoa: () => void }) {
  const [hoi, setHoi] = useState<Viec | null>(null);
  const [dang, setDang] = useState<Viec | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [xong, setXong] = useState<string | null>(null);

  const lam = async (v: Viec) => {
    if (hoi !== v) {
      setHoi(v);
      setXong(null);
      return;
    }
    setHoi(null);
    setDang(v);
    setLoi(null);
    try {
      if (v === 'reset') {
        await reset_demo();
        setXong('Đã đưa về dữ liệu mẫu của Linh.');
        onDaReset();
      } else {
        await xoa_du_lieu_cua_toi();
        onDaXoa();
      }
    } catch (e) {
      setLoi((e as Error).message);
    } finally {
      setDang(null);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Dữ liệu của bạn</Text>
      <Text style={styles.muted}>
        Dữ liệu lưu theo phiên ẩn danh của trình duyệt này; chỉ bạn đọc được (Row Level Security theo user_id).
      </Text>
      <View style={styles.row}>
        <Pressable style={[styles.btn, styles.phu, dang !== null && styles.tat]} disabled={dang !== null} onPress={() => lam('reset')}>
          {dang === 'reset' ? (
            <ActivityIndicator />
          ) : (
            <Text style={styles.phuText}>{hoi === 'reset' ? 'Bấm lần nữa để reset' : 'Reset demo'}</Text>
          )}
        </Pressable>
        <Pressable style={[styles.btn, styles.xoa, dang !== null && styles.tat]} disabled={dang !== null} onPress={() => lam('xoa')}>
          {dang === 'xoa' ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.xoaText}>{hoi === 'xoa' ? 'Bấm lần nữa để xóa hẳn' : 'Xóa dữ liệu của tôi'}</Text>
          )}
        </Pressable>
      </View>
      {hoi === 'reset' && <Text style={styles.muted}>Xóa mọi khoản, kế hoạch, lời nhắc bạn đã lưu và nạp lại dữ liệu của Linh.</Text>}
      {hoi === 'xoa' && <Text style={styles.muted}>Xóa vĩnh viễn toàn bộ dữ liệu và phiên dùng thử này, quay về màn đầu.</Text>}
      {xong && <Text style={styles.xong}>{xong}</Text>}
      {loi && <Text style={styles.loi}>{loi}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginTop: 12 },
  title: { fontSize: 15, fontWeight: '600', color: '#111', marginBottom: 4 },
  muted: { color: '#6b7280', fontSize: 13, marginTop: 6, lineHeight: 18 },
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: { flex: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  phu: { backgroundColor: '#eef0f3' },
  phuText: { color: '#374151', fontWeight: '600', textAlign: 'center' },
  xoa: { backgroundColor: '#c0392b' },
  xoaText: { color: '#fff', fontWeight: '600', textAlign: 'center' },
  tat: { opacity: 0.5 },
  xong: { color: '#1a7f4b', marginTop: 8, fontWeight: '600' },
  loi: { color: '#c0392b', marginTop: 8 },
});
