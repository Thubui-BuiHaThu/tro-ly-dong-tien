import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { reset_du_lieu, xoa_du_lieu_cua_toi, xoa_du_lieu_mau } from '../du_lieu';
import { co_du_lieu_mau } from '../nhap_nhanh';
import type { HoSo } from '../tinh_toan';

type Viec = 'xoa_mau' | 'reset' | 'xoa';

const NUT: { viec: Viec; nhan: string; giaiThich: string; nguy?: boolean }[] = [
  { viec: 'xoa_mau', nhan: 'Xóa dữ liệu mẫu cũ (Linh)', giaiThich: 'Phiên này còn khoản mẫu của Linh từ bản cũ. Chỉ xóa các khoản đó, giữ khoản của bạn.' },
  { viec: 'reset', nhan: 'Reset', giaiThich: 'Xóa mọi khoản, kế hoạch, lời nhắc bạn đã lưu để nhập lại từ đầu. Không nạp dữ liệu mẫu nào; phiên vẫn giữ.' },
  { viec: 'xoa', nhan: 'Xóa dữ liệu của tôi', giaiThich: 'Xóa vĩnh viễn toàn bộ dữ liệu và phiên dùng thử này, quay về màn đầu.', nguy: true },
];

/** Quản lý dữ liệu; mỗi nút phải bấm lần hai để xác nhận. */
export function QuanLyDuLieu({ hoSo, onDaReset, onDaXoa }: { hoSo: HoSo; onDaReset: () => void; onDaXoa: () => void }) {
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
      if (v === 'xoa_mau') {
        const n = await xoa_du_lieu_mau();
        setXong(n > 0 ? `Đã xóa ${n} khoản mẫu của Linh; các khoản của bạn vẫn giữ.` : 'Không còn khoản mẫu nào của Linh.');
        onDaReset();
      } else if (v === 'reset') {
        await reset_du_lieu();
        setXong('Đã xóa dữ liệu của bạn. Bấm “Nhập nhanh” ở trên hoặc kể ở tab Trò chuyện để nhập lại.');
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

  const dangHoi = NUT.find((n) => n.viec === hoi);
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Dữ liệu của bạn</Text>
      <Text style={styles.muted}>
        Dữ liệu lưu theo phiên ẩn danh của trình duyệt này; chỉ bạn đọc được (Row Level Security theo user_id).
      </Text>
      <View style={styles.luoi}>
        {NUT.filter((n) => n.viec !== 'xoa_mau' || co_du_lieu_mau(hoSo)).map((n) => (
          <Pressable
            key={n.viec}
            style={[styles.btn, n.nguy ? styles.xoa : styles.phu, dang !== null && styles.tat]}
            disabled={dang !== null}
            onPress={() => lam(n.viec)}
          >
            {dang === n.viec ? (
              <ActivityIndicator color={n.nguy ? '#fff' : undefined} />
            ) : (
              <Text style={n.nguy ? styles.xoaText : styles.phuText}>{hoi === n.viec ? 'Bấm lần nữa để xác nhận' : n.nhan}</Text>
            )}
          </Pressable>
        ))}
      </View>
      {dangHoi && <Text style={styles.muted}>{dangHoi.giaiThich}</Text>}
      {xong && <Text style={styles.xong}>{xong}</Text>}
      {loi && <Text style={styles.loi}>{loi}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginTop: 12 },
  title: { fontSize: 15, fontWeight: '600', color: '#111', marginBottom: 4 },
  muted: { color: '#6b7280', fontSize: 13, marginTop: 6, lineHeight: 18 },
  luoi: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  btn: { flexGrow: 1, flexBasis: '45%', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  phu: { backgroundColor: '#eef0f3' },
  phuText: { color: '#374151', fontWeight: '600', textAlign: 'center' },
  xoa: { backgroundColor: '#c0392b' },
  xoaText: { color: '#fff', fontWeight: '600', textAlign: 'center' },
  tat: { opacity: 0.5 },
  xong: { color: '#1a7f4b', marginTop: 8, fontWeight: '600' },
  loi: { color: '#c0392b', marginTop: 8 },
});
