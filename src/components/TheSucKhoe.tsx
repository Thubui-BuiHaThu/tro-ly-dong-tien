import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { dong_y, viec_nen_lam } from '../api';
import { formatVND } from '../format';
import { FONT_TIEU_DE, type Mau, kinh, taoStyles, useGiaoDien } from '../giao_dien';
import { GHI_CHU_DU_BAO_XA, thang_that } from '../thang';
import { GHI_CHU_CHI_SO, goi_y_de_danh, ly_do, thang_te_nhat, viec_nen_lam_du_phong } from '../suc_khoe';
import { type HoSo, TAM_TRANG } from '../tinh_toan';


/** Thẻ đầu Tổng quan: tháng tệ nhất trong 12 tháng, lý do (code), một việc nên làm (AI viết từ số của code). */
export function TheSucKhoe({ hoSo }: { hoSo: HoSo }) {
  const styles = useStyles();
  const { mau } = useGiaoDien();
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

  const muc = TAM_TRANG[te.muc];
  const hienViec = viec && viec.khoa === hoSo ? viec : null;

  return (
    <View style={styles.card}>
      {/* Lớp màu hồng chéo phủ trên nền kính, như khối .health của bản demo. */}
      <View style={[styles.phu, { backgroundImage: `linear-gradient(135deg, ${mau.toi ? 'rgba(255,79,134,0.18)' : 'rgba(231,45,108,0.16)'}, transparent)` }]} pointerEvents="none" />
      <Text style={styles.nhan}>Sức khỏe tài chính 12 tháng tới</Text>
      <Text style={[styles.tieuDe, te.muc === 'alert' && styles.baoDong]}>
        Tháng tệ nhất: {thang_that(te.thang)} · {muc.emoji} {muc.nhan}
      </Text>
      <Text style={styles.dong}>
        <Text style={styles.dam}>Lý do: </Text>
        {ly_do(te)}
      </Text>
      <View style={styles.viec}>
        <Text style={styles.dam}>Việc nên làm{hienViec?.nguon === 'ai' ? ' (AI gợi ý)' : ''}: </Text>
        {hienViec ? <Text style={styles.dong}>{hienViec.action}</Text> : <ActivityIndicator style={styles.trai} color={mau.hong} />}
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
  const styles = useStyles();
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

const useStyles = taoStyles((m: Mau, k) =>
  StyleSheet.create({
    card: { ...kinh(m), borderRadius: 24, padding: 20, marginBottom: 16, overflow: 'hidden' },
    phu: StyleSheet.absoluteFill,
    nhan: k.muted,
    tieuDe: { ...FONT_TIEU_DE, fontSize: 22, lineHeight: 28, fontWeight: '800', color: m.hongChu, marginTop: 4, marginBottom: 8 },
    baoDong: { color: m.hongChu },
    dong: { ...k.td, fontSize: 15, lineHeight: 20 },
    dam: { ...k.td, fontWeight: '700', fontSize: 15 },
    viec: { marginTop: 8 },
    trai: { alignSelf: 'flex-start', marginTop: 4 },
    ghiChu: { ...k.muted, fontSize: 12, marginTop: 10, fontStyle: 'italic' },
    goiY: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: m.vach },
    hang: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 10 },
    nut: { ...k.nutChinhNho, minWidth: 110 },
    tat: k.tat,
    nutText: { ...k.nutChinhText, fontSize: 15 },
    boQua: { ...k.link, fontSize: 15, paddingVertical: 8 },
    loi: { ...k.loi, marginTop: 6, fontSize: 13 },
    xong: { ...k.xong, marginTop: 10 },
  }),
);
