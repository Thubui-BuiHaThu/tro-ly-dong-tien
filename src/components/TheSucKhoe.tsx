import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { dong_y, viec_nen_lam } from '../api';
import { formatVND } from '../format';
import { GHI_CHU_DU_BAO_XA, thang_that } from '../thang';
import { GHI_CHU_CHI_SO, goi_y_de_danh, ly_do, thang_te_nhat, viec_nen_lam_du_phong } from '../suc_khoe';
import { type HoSo, type MucTamTrang, TAM_TRANG } from '../tinh_toan';

const MAU: Record<MucTamTrang, { nen: string; vien: string; chu: string }> = {
  comfortable: { nen: '#ecfdf3', vien: '#a6e3bf', chu: '#14532d' },
  ok: { nen: '#eff6ff', vien: '#bfdbfe', chu: '#1e3a8a' },
  tight: { nen: '#fff7e6', vien: '#f5c26b', chu: '#7c4a03' },
  alert: { nen: '#fdecea', vien: '#f5b7b1', chu: '#922b21' },
};

/** Thẻ đầu Tổng quan: tháng tệ nhất trong 12 tháng, lý do (code), một việc nên làm (AI viết từ số của code). */
export function TheSucKhoe({ hoSo }: { hoSo: HoSo }) {
  const te = useMemo(() => thang_te_nhat(hoSo), [hoSo]);
  const [viec, setViec] = useState<{ khoa: HoSo; action: string; nguon: 'ai' | 'code' } | null>(null);

  useEffect(() => {
    let conDung = true;
    viec_nen_lam(hoSo)
      .then((kq) => conDung && setViec({ khoa: hoSo, ...kq }))
      // Mất mạng hoặc server lỗi: dùng câu do code viết.
      .catch(() => conDung && setViec({ khoa: hoSo, action: viec_nen_lam_du_phong(thang_te_nhat(hoSo)), nguon: 'code' }));
    return () => {
      conDung = false;
    };
  }, [hoSo]);

  const mau = MAU[te.muc];
  const muc = TAM_TRANG[te.muc];
  const hienViec = viec && viec.khoa === hoSo ? viec : null;

  return (
    <View style={[styles.card, { backgroundColor: mau.nen, borderColor: mau.vien }]}>
      <Text style={styles.nhan}>Sức khỏe tài chính 12 tháng tới</Text>
      <Text style={[styles.tieuDe, { color: mau.chu }]}>
        Tháng tệ nhất: {thang_that(te.thang)} · {muc.emoji} {muc.nhan}
      </Text>
      <Text style={styles.dong}>
        <Text style={styles.dam}>Lý do: </Text>
        {ly_do(te)}
      </Text>
      <View style={styles.viec}>
        <Text style={styles.dam}>Việc nên làm{hienViec?.nguon === 'ai' ? ' (AI gợi ý)' : ''}: </Text>
        {hienViec ? <Text style={styles.dong}>{hienViec.action}</Text> : <ActivityIndicator style={styles.trai} />}
      </View>
      <GoiYDeDanh hoSo={hoSo} />
      <Text style={styles.ghiChu}>
        {GHI_CHU_CHI_SO} {GHI_CHU_DU_BAO_XA}
      </Text>
    </View>
  );
}

/** Dư nhiều (12 tháng đều Thoải mái): gợi ý để dành, số do code tính; chỉ tạo kế hoạch và lời nhắc khi bấm Đồng ý. */
function GoiYDeDanh({ hoSo }: { hoSo: HoSo }) {
  const goiY = useMemo(() => goi_y_de_danh(hoSo), [hoSo]);
  const [trangThai, setTrangThai] = useState<'cho' | 'dang' | 'xong' | 'bo'>('cho');
  const [loi, setLoi] = useState<string | null>(null);
  if (!goiY || trangThai === 'bo') return null;
  if (trangThai === 'xong') return <Text style={[styles.dong, styles.xong]}>✅ Đã tạo kế hoạch để dành và {goiY.reminders.length} lời nhắc cuối tháng.</Text>;
  const dongY = async () => {
    setTrangThai('dang');
    setLoi(null);
    try {
      await dong_y(goiY);
      setTrangThai('xong');
    } catch (e) {
      setLoi((e as Error).message);
      setTrangThai('cho');
    }
  };
  return (
    <View style={styles.goiY}>
      <Text style={styles.dong}>
        <Text style={styles.dam}>Gợi ý để dành: </Text>
        mỗi tháng {formatVND(goiY.moiThang)} vào quỹ dự phòng, {goiY.soThang} tháng được {formatVND(goiY.moiThang * goiY.soThang)}. Đây là
        một nửa phần dư ít nhất trong trường hợp xấu.
      </Text>
      {loi && <Text style={styles.loi}>{loi}</Text>}
      <View style={styles.hang}>
        <Pressable style={[styles.nut, trangThai === 'dang' && styles.tat]} disabled={trangThai === 'dang'} onPress={dongY}>
          {trangThai === 'dang' ? <ActivityIndicator color="#fff" /> : <Text style={styles.nutText}>Đồng ý</Text>}
        </Pressable>
        <Pressable onPress={() => setTrangThai('bo')}>
          <Text style={styles.boQua}>Để sau</Text>
        </Pressable>
      </View>
      <Text style={styles.ghiChu}>App chỉ tạo kế hoạch và lời nhắc khi bạn bấm Đồng ý.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1 },
  nhan: { fontSize: 12, color: '#6b7280', fontWeight: '600', textTransform: 'uppercase' },
  tieuDe: { fontSize: 18, fontWeight: '800', marginTop: 4, marginBottom: 8 },
  dong: { fontSize: 14, color: '#111', lineHeight: 20 },
  dam: { fontWeight: '700', fontSize: 14, color: '#111' },
  viec: { marginTop: 8 },
  trai: { alignSelf: 'flex-start', marginTop: 4 },
  ghiChu: { fontSize: 12, color: '#6b7280', marginTop: 10, fontStyle: 'italic' },
  goiY: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#a6e3bf' },
  hang: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 10 },
  nut: { backgroundColor: '#1a7f4b', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 22, minWidth: 110, alignItems: 'center' },
  tat: { opacity: 0.6 },
  nutText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  boQua: { color: '#374151', fontSize: 14, textDecorationLine: 'underline' },
  loi: { color: '#c0392b', marginTop: 6, fontSize: 13 },
  xong: { marginTop: 10, color: '#14532d', fontWeight: '600' },
});
