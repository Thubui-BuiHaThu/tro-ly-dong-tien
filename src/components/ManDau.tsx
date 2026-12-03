import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { dung_thu_ngay } from '../du_lieu';

/** Màn đầu: giới thiệu, xin đồng ý xử lý dữ liệu, nút "Dùng thử ngay". */
export function ManDau({ onVao, onMoOps, onMoDev, loiTai }: { onVao: () => void; onMoOps: () => void; onMoDev: () => void; loiTai?: string | null }) {
  const [dongY, setDongY] = useState(false);
  const [dang, setDang] = useState<'mau' | 'trong' | null>(null);
  const [loi, setLoi] = useState<string | null>(null);

  const vao = async (cach: 'mau' | 'trong') => {
    setDang(cach);
    setLoi(null);
    try {
      await dung_thu_ngay(cach === 'mau');
      onVao();
    } catch (e) {
      setLoi((e as Error).message);
      setDang(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.logo}>🛡️</Text>
      <Text style={styles.ten}>MeMe FinGuard</Text>
      <Text style={styles.slogan}>Soi ưu đãi trả góp, xem lãi thật và dòng tiền 6 tháng trước khi xuống tiền.</Text>

      <View style={styles.card}>
        <Text style={styles.y}>• Dán quảng cáo hoặc chụp ảnh: app tính lãi thật theo năm và tìm dấu hiệu lừa đảo.</Text>
        <Text style={styles.y}>• Hỏi “mua … được không?”: app mô phỏng số dư và sức khỏe tài chính từng tháng.</Text>
        <Text style={styles.y}>
          • Chọn dùng thử với dữ liệu mẫu của Linh (24 tuổi, lương 10 triệu), hoặc bắt đầu trống rồi kể thu nhập, chi phí, nợ của bạn ở
          tab Trò chuyện. Hai loại dữ liệu không trộn nhau nếu bạn bắt đầu trống.
        </Text>
      </View>

      <Pressable style={styles.dongY} onPress={() => setDongY((x) => !x)} accessibilityRole="checkbox" accessibilityState={{ checked: dongY }}>
        <View style={[styles.o, dongY && styles.oOn]}>{dongY && <Text style={styles.tick}>✓</Text>}</View>
        <Text style={styles.dongYText}>
          Tôi đồng ý cho MeMe FinGuard xử lý dữ liệu tôi nhập (khoản thu chi, nợ, ảnh và chữ quảng cáo): lưu trên Supabase theo một
          phiên ẩn danh, và gửi nội dung tôi hỏi tới Google Gemini để phân tích. Không cần tên, email hay số điện thoại. Tôi có thể xóa
          toàn bộ dữ liệu bất cứ lúc nào bằng nút “Xóa dữ liệu của tôi”. Khi một ưu đãi làm sức khỏe tài chính xuống mức Báo động, app đếm ẩn danh lượt đó cho đội vận hành (không lưu tài khoản).
        </Text>
      </Pressable>
      <Text style={styles.canhBao}>Đừng nhập mật khẩu, mã OTP hay số tài khoản ngân hàng.</Text>

      {(loi ?? loiTai) && <Text style={styles.loi}>{loi ?? loiTai}</Text>}

      <Pressable style={[styles.nut, (!dongY || dang !== null) && styles.tat]} disabled={!dongY || dang !== null} onPress={() => vao('mau')}>
        {dang === 'mau' ? <ActivityIndicator color="#fff" /> : <Text style={styles.nutText}>Dùng thử ngay với dữ liệu mẫu của Linh</Text>}
      </Pressable>
      <Pressable style={[styles.nutTrong, (!dongY || dang !== null) && styles.tat]} disabled={!dongY || dang !== null} onPress={() => vao('trong')}>
        {dang === 'trong' ? <ActivityIndicator color="#2563eb" /> : <Text style={styles.nutTrongText}>Bắt đầu trống với dữ liệu của tôi</Text>}
      </Pressable>
      {!dongY && <Text style={styles.goiY}>Đánh dấu ô đồng ý ở trên để bắt đầu.</Text>}
      <Pressable style={styles.nutOps} onPress={onMoOps}>
        <Text style={styles.nutOpsText}>🛡️ Góc nhìn đội vận hành: Bảng cảnh báo chống gian lận →</Text>
      </Pressable>
      <Pressable style={[styles.nutOps, styles.nutDev]} onPress={onMoDev}>
        <Text style={styles.nutOpsText}>🔌 Cho nhà phát triển: API soi ưu đãi và tin nhắn →</Text>
      </Pressable>
      <Text style={styles.chuY}>Thông tin chỉ để tham khảo, không phải lời khuyên đầu tư.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingTop: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  logo: { fontSize: 48, textAlign: 'center' },
  ten: { fontSize: 28, fontWeight: '800', textAlign: 'center', color: '#111', marginTop: 4 },
  slogan: { fontSize: 16, textAlign: 'center', color: '#374151', marginTop: 8, lineHeight: 22 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginTop: 20, gap: 8 },
  y: { fontSize: 14, color: '#111', lineHeight: 20 },
  dongY: { flexDirection: 'row', gap: 10, marginTop: 20, alignItems: 'flex-start' },
  o: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#9ca3af',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    backgroundColor: '#fff',
  },
  oOn: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  tick: { color: '#fff', fontWeight: '800', fontSize: 14, lineHeight: 16 },
  dongYText: { flex: 1, fontSize: 13, color: '#374151', lineHeight: 19 },
  canhBao: { fontSize: 13, color: '#b7791f', marginTop: 10 },
  loi: { color: '#c0392b', marginTop: 12 },
  nut: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  tat: { opacity: 0.4 },
  nutText: { color: '#fff', fontWeight: '700', fontSize: 17 },
  goiY: { color: '#6b7280', fontSize: 13, textAlign: 'center', marginTop: 8 },
  nutDev: { marginTop: 10 },
  nutTrong: { marginTop: 10, borderWidth: 1.5, borderColor: '#2563eb', borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#fff' },
  nutTrongText: { color: '#2563eb', fontWeight: '700', fontSize: 15 },
  nutOps: { marginTop: 24, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 12, alignItems: 'center', backgroundColor: '#fff' },
  nutOpsText: { color: '#1d4ed8', fontWeight: '600', textAlign: 'center' },
  chuY: { color: '#9ca3af', fontSize: 12, textAlign: 'center', marginTop: 20 },
});
