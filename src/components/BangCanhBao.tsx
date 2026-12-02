import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ops_ban_tin, ops_reset, ops_tong_hop } from '../api';
import type { TongHop } from '../ops';

const RED = '#c0392b';
const MAU_RUI_RO: Record<string, string> = { Cao: RED, 'Trung bình': '#b7791f', Thấp: '#1a7f4b' };

const ngay = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const chenh = (n: number) => (n > 0 ? `+${n}` : String(n));

/** Trang /ops: bảng cảnh báo cho đội chống gian lận. Chỉ dùng số tổng hợp và mẫu đã ẩn thông tin từ api/ops. */
export function BangCanhBao({ onVe }: { onVe: () => void }) {
  const [th, setTh] = useState<TongHop | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState<'tai' | 'reset' | null>('tai');
  const [hoiReset, setHoiReset] = useState(false);
  const [banTin, setBanTin] = useState<string[] | null>(null);
  const [dangAI, setDangAI] = useState(false);
  const [loiAI, setLoiAI] = useState<string | null>(null);

  const tai = useCallback(async () => {
    try {
      const kq = await ops_tong_hop();
      setTh(kq);
      setLoi(null);
    } catch (e) {
      setLoi((e as Error).message);
    } finally {
      setDang(null);
    }
  }, []);

  useEffect(() => {
    let conDung = true;
    ops_tong_hop()
      .then((kq) => conDung && setTh(kq))
      .catch((e: Error) => conDung && setLoi(e.message))
      .finally(() => conDung && setDang(null));
    return () => {
      conDung = false;
    };
  }, []);

  const lamMoi = () => {
    setDang('tai');
    void tai();
  };

  const reset = async () => {
    if (!hoiReset) {
      setHoiReset(true);
      return;
    }
    setHoiReset(false);
    setDang('reset');
    setBanTin(null);
    try {
      setTh(await ops_reset());
      setLoi(null);
    } catch (e) {
      setLoi((e as Error).message);
    } finally {
      setDang(null);
    }
  };

  const tomTat = async () => {
    setDangAI(true);
    setLoiAI(null);
    try {
      setBanTin((await ops_ban_tin()).lines);
    } catch (e) {
      setLoiAI((e as Error).message);
    } finally {
      setDangAI(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Pressable onPress={onVe}>
        <Text style={styles.link}>← Về app MeMe FinGuard</Text>
      </Pressable>
      <Text style={styles.h1}>Bảng cảnh báo cho đội chống gian lận</Text>
      <Text style={styles.muted}>
        Tổng hợp từ các mẫu người dùng đồng ý chia sẻ ẩn danh sau khi soi ưu đãi. Không có tài khoản người dùng, không có ảnh gốc; nội
        dung đã xóa số điện thoại, số tài khoản, tên người.
      </Text>

      <View style={styles.minhHoa}>
        <Text style={styles.minhHoaText}>
          ⚠️ Dữ liệu minh họa: {th ? `${th.soMinhHoa} trên ${th.soMinhHoa + th.soThat} báo cáo trong 14 ngày là giả lập` : 'phần lớn báo cáo là giả lập'}
          {th && th.soThat > 0 ? `; ${th.soThat} báo cáo do người dùng thật chia sẻ (đánh dấu “thật”).` : '.'}
        </Text>
        <View style={styles.row}>
          <Pressable style={[styles.btn, styles.btnPhu, dang !== null && styles.tat]} onPress={lamMoi} disabled={dang !== null}>
            {dang === 'tai' ? <ActivityIndicator /> : <Text style={styles.btnPhuText}>Làm mới</Text>}
          </Pressable>
          <Pressable style={[styles.btn, styles.btnPhu, dang !== null && styles.tat]} onPress={reset} disabled={dang !== null}>
            {dang === 'reset' ? (
              <ActivityIndicator />
            ) : (
              <Text style={styles.btnPhuText}>{hoiReset ? 'Bấm lần nữa để reset' : 'Reset dữ liệu minh họa'}</Text>
            )}
          </Pressable>
        </View>
        {hoiReset && <Text style={styles.muted}>Xóa và nạp lại 40 báo cáo minh họa trong 14 ngày gần nhất. Báo cáo thật giữ nguyên.</Text>}
      </View>

      {loi && <Text style={styles.loi}>{loi}</Text>}
      {!th && !loi && <ActivityIndicator style={styles.mt16} />}

      {th && (
        <>
          <Bang tieuDe="Tổng quan" cot={['Chỉ số', 'Giá trị']} rong={[2, 1]}>
            <Hang o={['Báo cáo 7 ngày qua', String(th.tuanNay)]} rong={[2, 1]} dam />
            <Hang o={['7 ngày trước đó', String(th.tuanTruoc)]} rong={[2, 1]} />
            <Hang o={['Chênh lệch', chenh(th.tuanNay - th.tuanTruoc)]} rong={[2, 1]} />
            <Hang
              o={[
                'Kiểu tăng nhanh nhất',
                th.tangNhanh ? `${th.tangNhanh.nhan} (${th.tangNhanh.tuanTruoc} → ${th.tangNhanh.tuanNay}, ${chenh(th.tangNhanh.chenh)})` : 'Không kiểu nào tăng',
              ]}
              rong={[2, 1]}
              dam
            />
          </Bang>

          <Bang tieuDe="Theo kiểu lừa đảo" cot={['Kiểu', '7 ngày qua', 'Trước đó', 'Chênh']} rong={[3, 1, 1, 1]}>
            {th.theoKieu.map((k) => (
              <Hang key={k.kieu} o={[k.nhan, String(k.tuanNay), String(k.tuanTruoc), chenh(k.chenh)]} rong={[3, 1, 1, 1]} dam={k.kieu === th.tangNhanh?.kieu} />
            ))}
          </Bang>

          <Bang tieuDe="Mẫu tiêu biểu 7 ngày qua (xếp theo mức rủi ro)" cot={['Rủi ro', 'Kiểu · kênh · lãi năm · ngày', 'Nội dung đã ẩn thông tin']} rong={[1, 2, 4]}>
            {th.mauTieuBieu.length === 0 && <Text style={styles.muted}>Chưa có báo cáo.</Text>}
            {th.mauTieuBieu.map((m, i) => (
              <View key={i} style={styles.hang}>
                <View style={[styles.o, { flex: 1 }]}>
                  <Text style={[styles.nhanRuiRo, { backgroundColor: MAU_RUI_RO[m.rui_ro] ?? '#6b7280' }]}>{m.rui_ro}</Text>
                  <Text style={styles.nho}>điểm {m.diem}</Text>
                </View>
                <View style={[styles.o, { flex: 2 }]}>
                  <Text style={styles.td}>{m.kieu}</Text>
                  <Text style={styles.nho}>
                    {m.kenh} · {m.lai_nam_phan_tram == null ? 'lãi —' : `~${m.lai_nam_phan_tram}%/năm`} · {ngay(m.ngay)}
                  </Text>
                  <Text style={[styles.the, m.minh_hoa ? styles.theMinhHoa : styles.theThat]}>{m.minh_hoa ? 'minh họa' : 'thật'}</Text>
                </View>
                <View style={[styles.o, { flex: 4 }]}>
                  <Text style={styles.noiDung}>{m.noi_dung}</Text>
                  {m.dau_hieu.length > 0 && <Text style={styles.nho}>Dấu hiệu: {m.dau_hieu.join(', ')}</Text>}
                </View>
              </View>
            ))}
          </Bang>

          <Bang tieuDe="Tên miền xuất hiện nhiều nhất" cot={['Tên miền', '7 ngày qua', 'Trước đó']} rong={[3, 1, 1]}>
            {th.tenMien.length === 0 && <Text style={styles.muted}>Chưa có tên miền nào.</Text>}
            {th.tenMien.map((d) => (
              <Hang key={d.mien} o={[d.mien, String(d.tuanNay), String(d.tuanTruoc)]} rong={[3, 1, 1]} />
            ))}
          </Bang>

          <Bang tieuDe="Theo kênh, 7 ngày qua" cot={['Kênh', 'Số báo cáo']} rong={[2, 1]}>
            {th.theoKenh.map((k) => (
              <Hang key={k.kenh} o={[k.nhan, String(k.tuanNay)]} rong={[2, 1]} />
            ))}
          </Bang>

          <View style={styles.card}>
            <Text style={styles.h2}>Bản tin cho đội vận hành</Text>
            <Text style={styles.muted}>AI viết 5 dòng: xu hướng chính và việc nên làm. AI chỉ được dùng số trong các bảng trên; code kiểm tra và loại bản tin có số lạ.</Text>
            <Pressable style={[styles.btn, styles.btnChinh, styles.mt8, dangAI && styles.tat]} onPress={tomTat} disabled={dangAI}>
              {dangAI ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnChinhText}>🤖 AI tóm tắt xu hướng</Text>}
            </Pressable>
            {loiAI && <Text style={styles.loi}>{loiAI}</Text>}
            {banTin && (
              <View style={styles.banTin}>
                {banTin.map((l, i) => (
                  <Text key={i} style={styles.dongTin}>
                    {i + 1}. {l}
                  </Text>
                ))}
              </View>
            )}
          </View>
          <Text style={styles.chan}>Cập nhật lúc {new Date(th.capNhat).toLocaleString('vi-VN')}</Text>
        </>
      )}
    </ScrollView>
  );
}

function Bang({ tieuDe, cot, rong, children }: { tieuDe: string; cot: string[]; rong: number[]; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.h2}>{tieuDe}</Text>
      <View style={[styles.hang, styles.hangDau]}>
        {cot.map((c, i) => (
          <Text key={c} style={[styles.o, styles.th, { flex: rong[i] }]}>
            {c}
          </Text>
        ))}
      </View>
      {children}
    </View>
  );
}

function Hang({ o, rong, dam }: { o: string[]; rong: number[]; dam?: boolean }) {
  return (
    <View style={styles.hang}>
      {o.map((x, i) => (
        <Text key={i} style={[styles.o, styles.td, dam && styles.dam, { flex: rong[i] }, i > 0 && styles.so]}>
          {x}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, maxWidth: 960, width: '100%', alignSelf: 'center' },
  link: { color: '#2563eb', fontWeight: '600', marginBottom: 8 },
  h1: { fontSize: 22, fontWeight: '800', color: '#111' },
  h2: { fontSize: 15, fontWeight: '700', color: '#111', marginBottom: 6 },
  muted: { color: '#6b7280', fontSize: 13, marginTop: 6, lineHeight: 18 },
  minhHoa: { backgroundColor: '#fff7e6', borderColor: '#f5c26b', borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 12 },
  minhHoaText: { color: '#8a5a00', fontWeight: '600', lineHeight: 19 },
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: { flex: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  btnPhu: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db' },
  btnPhuText: { color: '#374151', fontWeight: '600', textAlign: 'center' },
  btnChinh: { backgroundColor: '#2563eb', flex: 0, flexBasis: 'auto', paddingVertical: 12 },
  btnChinhText: { color: '#fff', fontWeight: '700' },
  tat: { opacity: 0.5 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginTop: 12 },
  hang: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e7eb', paddingVertical: 7, gap: 8 },
  hangDau: { borderBottomColor: '#9ca3af' },
  o: { minWidth: 0 },
  th: { fontSize: 12, fontWeight: '700', color: '#6b7280' },
  td: { fontSize: 13, color: '#111' },
  so: { fontVariant: ['tabular-nums'] },
  dam: { fontWeight: '700' },
  nho: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  noiDung: { fontSize: 13, color: '#111', lineHeight: 18 },
  nhanRuiRo: { alignSelf: 'flex-start', color: '#fff', fontWeight: '700', fontSize: 12, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  the: { alignSelf: 'flex-start', fontSize: 11, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, marginTop: 4, overflow: 'hidden' },
  theMinhHoa: { backgroundColor: '#f3f4f6', color: '#6b7280' },
  theThat: { backgroundColor: '#dcfce7', color: '#166534', fontWeight: '700' },
  banTin: { marginTop: 10, backgroundColor: '#f9fafb', borderRadius: 10, padding: 10, gap: 4 },
  dongTin: { fontSize: 14, color: '#111', lineHeight: 20 },
  loi: { color: RED, marginTop: 10 },
  mt8: { marginTop: 8 },
  mt16: { marginTop: 16 },
  chan: { color: '#9ca3af', fontSize: 12, textAlign: 'center', marginTop: 16 },
});
