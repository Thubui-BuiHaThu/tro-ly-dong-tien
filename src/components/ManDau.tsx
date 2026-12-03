import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { dung_thu_ngay } from '../du_lieu';
import { FONT_TIEU_DE, type Mau, taoStyles } from '../giao_dien';

/** Màn đầu: giới thiệu, xin đồng ý xử lý dữ liệu, nút "Dùng thử ngay". */
export function ManDau({ onVao, onMoOps, onMoDev, loiTai }: { onVao: () => void; onMoOps: () => void; onMoDev: () => void; loiTai?: string | null }) {
  const [dongY, setDongY] = useState(false);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const styles = useStyles();

  const vao = async () => {
    setDang(true);
    setLoi(null);
    try {
      await dung_thu_ngay();
      onVao();
    } catch (e) {
      setLoi((e as Error).message);
      setDang(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.logoO}>
        <Text style={styles.logo}>🛡</Text>
      </View>
      <Text style={styles.ten}>MeMe FinGuard</Text>
      <Text style={styles.slogan}>Soi ưu đãi trả góp, xem lãi thật và dòng tiền 12 tháng trước khi xuống tiền.</Text>

      <View style={styles.card}>
        <Text style={styles.y}>• Dán quảng cáo hoặc chụp ảnh: app tính lãi thật theo năm và tìm dấu hiệu lừa đảo.</Text>
        <Text style={styles.y}>• Hỏi “mua … được không?”: app mô phỏng số dư và sức khỏe tài chính từng tháng.</Text>
        <Text style={styles.y}>
          • Bắt đầu với dữ liệu của chính bạn: 3 bước bấm chọn nhanh (thu nhập, chi sinh hoạt, các khoản nợ), bỏ qua được. Không có dữ
          liệu mẫu nào được nạp sẵn.
        </Text>
      </View>

      <Pressable style={styles.dongY} onPress={() => setDongY((x) => !x)} role="checkbox" aria-checked={dongY}>
        <View style={[styles.o, dongY && styles.oOn]}>{dongY && <Text style={styles.tick}>✓</Text>}</View>
        <Text style={styles.dongYText}>
          Tôi đồng ý cho MeMe FinGuard xử lý dữ liệu tôi nhập (khoản thu chi, nợ, ảnh và chữ quảng cáo): lưu trên Supabase theo một
          phiên ẩn danh, và gửi nội dung tôi hỏi tới Google Gemini để phân tích. Không cần tên, email hay số điện thoại. Tôi có thể xóa
          toàn bộ dữ liệu bất cứ lúc nào bằng nút “Xóa dữ liệu của tôi”. Khi một ưu đãi làm sức khỏe tài chính xuống mức Báo động, app đếm ẩn danh lượt đó cho đội vận hành (không lưu tài khoản).
        </Text>
      </Pressable>
      <Text style={styles.canhBao}>Đừng nhập mật khẩu, mã OTP hay số tài khoản ngân hàng.</Text>

      {(loi ?? loiTai) && <Text style={styles.loi}>{loi ?? loiTai}</Text>}

      <Pressable style={[styles.nut, (!dongY || dang) && styles.tat]} disabled={!dongY || dang} onPress={vao}>
        {dang ? <ActivityIndicator color="#fff" /> : <Text style={styles.nutText}>Bắt đầu</Text>}
      </Pressable>
      {!dongY && <Text style={styles.goiY}>Đánh dấu ô đồng ý ở trên để bắt đầu.</Text>}
      <Pressable style={styles.nutOps} onPress={onMoOps}>
        <Text style={styles.nutOpsText}>🛡️ Góc nhìn đội vận hành: Bảng cảnh báo chống gian lận →</Text>
      </Pressable>
      <Pressable style={[styles.nutOps, styles.nutDev]} onPress={onMoDev}>
        <Text style={styles.nutOpsText}>🔌 Cho nhà phát triển: API soi ưu đãi và tin nhắn →</Text>
      </Pressable>
      <Text style={styles.chuY}>Thông tin tham khảo, không phải tư vấn tài chính.</Text>
    </ScrollView>
  );
}

const useStyles = taoStyles((m: Mau, k) =>
  StyleSheet.create({
    page: { padding: 20, paddingTop: 40, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' },
    logoO: { width: 64, height: 64, borderRadius: 20, backgroundColor: m.hong, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', boxShadow: '0px 6px 18px rgba(231,45,108,0.32)' },
    logo: { fontSize: 32, color: '#fff' },
    ten: { ...FONT_TIEU_DE, fontSize: 34, lineHeight: 42, fontWeight: '800', textAlign: 'center', color: m.hongChu, marginTop: 12 },
    slogan: { ...k.td, fontSize: 17, textAlign: 'center', marginTop: 6, lineHeight: 23 },
    card: { ...k.the, marginTop: 20, gap: 8 },
    y: { ...k.td },
    dongY: { flexDirection: 'row', gap: 12, marginTop: 4, alignItems: 'flex-start' },
    o: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: m.hong, alignItems: 'center', justifyContent: 'center', marginTop: 1, backgroundColor: m.fill },
    oOn: { backgroundColor: m.hong, borderColor: m.hong },
    tick: { color: '#fff', fontWeight: '800', fontSize: 14, lineHeight: 16 },
    dongYText: { ...k.muted, flex: 1, fontSize: 13, lineHeight: 19 },
    canhBao: { ...k.canhBao, fontSize: 14 },
    loi: { ...k.loi, marginTop: 12 },
    nut: { ...k.nutChinh, marginTop: 4 },
    tat: k.tat,
    nutText: k.nutChinhText,
    goiY: { ...k.muted, textAlign: 'center', marginTop: 8 },
    nutDev: { marginTop: 10 },
    nutOps: { ...k.nutPhu, marginTop: 24, paddingVertical: 10 },
    nutOpsText: { ...k.link, textAlign: 'center' },
    chuY: { ...k.muted, fontSize: 12, textAlign: 'center', marginTop: 20 },
  }),
);
