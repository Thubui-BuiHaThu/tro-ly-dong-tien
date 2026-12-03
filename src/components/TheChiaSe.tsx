import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { chia_se_bao_cao } from '../api';
import { type Kenh, NHAN_DAU_HIEU_OPS, NHAN_KENH, NHAN_KIEU, NHAN_RUI_RO, doan_kenh, tao_bao_cao } from '../ops';
import { type Mau, taoStyles } from '../giao_dien';
import type { DauHieu } from '../soi_uu_dai';


/**
 * Sau khi có kết quả soi: hỏi có chia sẻ ẩn danh cho đội chống gian lận không. Mặc định KHÔNG gửi gì;
 * chỉ khi bấm "Đồng ý chia sẻ" mới gửi đúng phần xem trước bên dưới (đã ẩn thông tin, không ảnh, không tài khoản).
 */
export function TheChiaSe({ nguon, dauHieu, laiNam, onMoOps }: { nguon: string; dauHieu: DauHieu[]; laiNam: number; onMoOps?: () => void }) {
  const [chon, setChon] = useState<'khong' | 'xem' | 'dang' | 'xong'>('khong');
  const [kenh, setKenh] = useState<Kenh>(() => doan_kenh(nguon));
  const [loi, setLoi] = useState<string | null>(null);
  const styles = useStyles();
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
  const styles = useStyles();
  return (
    <View style={styles.dong}>
      <Text style={styles.nhanDong}>{nhan}</Text>
      <Text style={styles.giaTri}>{giaTri}</Text>
    </View>
  );
}

const useStyles = taoStyles((m: Mau, k) =>
  StyleSheet.create({
    card: k.the,
    title: k.tieuDe,
    muted: { ...k.muted, marginTop: 2 },
    row: { flexDirection: 'row', gap: 8, marginTop: 12 },
    btn: { flex: 1, minHeight: 44, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
    btnChon: { backgroundColor: m.hongNhat, borderWidth: 1, borderColor: m.hong },
    btnChonText: { ...k.nutPhuText, color: m.hongChu },
    btnPhu: { backgroundColor: m.fill, borderWidth: 1, borderColor: m.vach },
    btnPhuText: k.nutPhuText,
    btnChinh: { backgroundColor: m.hong },
    btnChinhText: { ...k.nutPhuText, color: '#fff' },
    tat: k.tat,
    xemTruoc: { marginTop: 12, backgroundColor: m.fill, borderRadius: 16, padding: 12 },
    dong: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 3 },
    nhanDong: k.muted,
    giaTri: { ...k.td, fontSize: 13, lineHeight: 18, flexShrink: 1, textAlign: 'right' },
    nhan: { ...k.muted, marginTop: 10, marginBottom: 6 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { ...k.chip, minHeight: 36, paddingHorizontal: 12 },
    chipOn: k.chipOn,
    chipText: { ...k.chipText, fontSize: 13 },
    chipTextOn: k.chipTextOn,
    noiDung: { ...k.td, fontSize: 13, lineHeight: 19 },
    loi: k.loi,
    xong: k.xong,
    link: { ...k.link, marginTop: 8 },
  }),
);
