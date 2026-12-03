import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { viec_nen_lam } from '../api';
import { GHI_CHU_DU_BAO_XA, thang_that } from '../thang';
import { GHI_CHU_CHI_SO, ly_do, thang_te_nhat, viec_nen_lam_du_phong } from '../suc_khoe';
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
      <Text style={styles.ghiChu}>
        {GHI_CHU_CHI_SO} {GHI_CHU_DU_BAO_XA}
      </Text>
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
});
