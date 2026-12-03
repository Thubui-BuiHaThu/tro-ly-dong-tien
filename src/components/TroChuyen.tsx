import { type ComponentRef, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { type TinNhan, type TraLoiChat, chat, dong_y, xac_nhan_khoan } from '../api';
import { ngay_ngan, ngay_iso, tong_sau_khi_luu } from '../chi_ngay';
import type { ThayDoi } from '../thay_doi';
import { formatCacSoDu, formatSoTien, formatVND } from '../format';
import { GHI_CHU_DU_BAO_XA, thang_that } from '../thang';
import { GHI_CHU_BIEN_AN_TOAN, GHI_CHU_THAM_KHAO, type HoSo } from '../tinh_toan';
import { type ChiNgayCho, type KhoanCho, NHAN_LOAI } from '../tro_ly';

const RED = '#c0392b';
const GOI_Y = [
  'Hôm nay mình tiêu 120k',
  'Mình trả sau điện thoại 1tr5 mỗi tháng, còn 4 tháng',
  'Mua laptop 6tr, trả góp 3 tháng, lãi 3%/tháng được không?',
  'Tháng 3 mình còn bao nhiêu tiền?',
];

type Dong =
  | { id: number; loai: 'user'; text: string }
  | { id: number; loai: 'ai'; text: string; kq?: Omit<TraLoiChat, 'reply' | 'history'> }
  | { id: number; loai: 'loi'; text: string };

/** AI đôi khi vẫn dùng markdown; màn hình hiện chữ thường nên bỏ dấu ** và #. */
const bo_markdown = (s: string) => s.replace(/\*\*/g, '').replace(/^#+\s*/gm, '');

type Props = {
  /** Hồ sơ để tính (gửi cho trợ lý). */
  hoSo: HoSo;
  /** Hồ sơ gốc: chi tiêu theo ngày đã nhập, để thẻ xác nhận cho biết tổng sau khi lưu. */
  hoSoGoc: HoSo;
  onDaLuu: () => void;
  onThayDoi: (td: ThayDoi) => Promise<void>;
};

export function TroChuyen({ hoSo, hoSoGoc, onDaLuu, onThayDoi }: Props) {
  const [dong, setDong] = useState<Dong[]>([]);
  const [lichSu, setLichSu] = useState<TinNhan[]>([]);
  const [chu, setChu] = useState('');
  const [dangGui, setDangGui] = useState(false);
  const cuon = useRef<ComponentRef<typeof ScrollView>>(null);
  const id = useRef(0);

  const gui = async (noiDung = chu) => {
    const text = noiDung.trim();
    if (!text || dangGui) return;
    setChu('');
    setDong((d) => [...d, { id: ++id.current, loai: 'user', text }]);
    setDangGui(true);
    try {
      const { reply, history, ...kq } = await chat(text, lichSu, hoSo);
      setLichSu(history);
      setDong((d) => [...d, { id: ++id.current, loai: 'ai', text: bo_markdown(reply), kq }]);
    } catch (e) {
      setDong((d) => [...d, { id: ++id.current, loai: 'loi', text: (e as Error).message }]);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <View style={styles.flex1}>
      <ScrollView
        ref={cuon}
        style={styles.flex1}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => cuon.current?.scrollToEnd({ animated: true })}
      >
        {dong.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.td}>
              Kể cho mình các khoản thu, chi, nợ của bạn, hoặc hỏi “mua … được không?”. Mình hiểu cả “tr”, “k”, “củ”.
            </Text>
            <View style={styles.goiY}>
              {GOI_Y.map((g) => (
                <Pressable key={g} style={styles.chip} onPress={() => gui(g)}>
                  <Text style={styles.chipText}>{g}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        {dong.map((d) =>
          d.loai === 'user' ? (
            <Text key={d.id} style={[styles.bubble, styles.user]}>
              {d.text}
            </Text>
          ) : d.loai === 'loi' ? (
            <Text key={d.id} style={[styles.bubble, styles.loi]}>
              {d.text}
            </Text>
          ) : (
            <View key={d.id}>
              <Text style={[styles.bubble, styles.ai]}>{d.text}</Text>
              {d.kq?.simulation && <TheMoPhong sim={d.kq.simulation} soDuDau={hoSo.soDuDau} />}
              {d.kq && d.kq.pendingItems.length > 0 && <TheXacNhanKhoan items={d.kq.pendingItems} onDaLuu={onDaLuu} />}
              {d.kq && (d.kq.pendingDays ?? []).length > 0 && <TheChiNgay cac={d.kq.pendingDays} hoSoGoc={hoSoGoc} onThayDoi={onThayDoi} />}
              {d.kq?.proposedAction && <TheDeXuat hd={d.kq.proposedAction} />}
            </View>
          ),
        )}
        {dangGui && <ActivityIndicator style={styles.mt8} />}
      </ScrollView>
      <View style={styles.nhap}>
        <TextInput
          style={[styles.input, styles.flex1]}
          placeholder="Nhắn cho trợ lý…"
          value={chu}
          onChangeText={setChu}
          onSubmitEditing={() => gui()}
          returnKeyType="send"
          editable={!dangGui}
        />
        <Pressable style={[styles.btn, styles.btnChinh, (!chu.trim() || dangGui) && styles.disabled]} onPress={() => gui()} disabled={!chu.trim() || dangGui}>
          <Text style={styles.btnChinhText}>Gửi</Text>
        </Pressable>
      </View>
    </View>
  );
}

function TheMoPhong({ sim, soDuDau }: { sim: NonNullable<TraLoiChat['simulation']>; soDuDau: number }) {
  const thuong = formatCacSoDu(sim.balances, soDuDau);
  const xau = sim.balancesXau ? formatCacSoDu(sim.balancesXau, soDuDau) : null;
  const mau = sim.verdict === 'Vừa sức' ? '#1a7f4b' : sim.verdict === 'Căng' ? '#b7791f' : RED;
  return (
    <View style={styles.card}>
      <Text style={[styles.verdict, { backgroundColor: mau }]}>{sim.verdict}</Text>
      {sim.balances.map((b, i) => (
        <View key={i} style={styles.rowBetween}>
          <Text style={styles.td}>{thang_that(i + 1)}</Text>
          <View style={styles.flex1}>
            <Text style={[styles.td, styles.phai, b < 0 && styles.neg]}>{thuong[i]}</Text>
            {xau && <Text style={[styles.muted, styles.phai, (sim.balancesXau?.[i] ?? 0) < 0 && styles.neg]}>xấu: {xau[i]}</Text>}
          </View>
          <Text style={[styles.muted, styles.moodCol]}>{sim.moods[i]}</Text>
        </View>
      ))}
      {sim.balancesXau && <Text style={styles.muted}>Số dư cuối tháng (đồng). {GHI_CHU_BIEN_AN_TOAN}</Text>}
      <Text style={styles.muted}>{GHI_CHU_DU_BAO_XA}</Text>
      <Text style={styles.muted}>{GHI_CHU_THAM_KHAO}</Text>
    </View>
  );
}

const docSo = (s: string) => Number(s.replace(/[^\d]/g, '')) || 0;

/**
 * Thẻ xác nhận chi tiêu theo ngày: hiện ngày, số tiền, số đã nhập của ngày đó và tổng sau khi lưu.
 * Người dùng sửa số được; bấm Xác nhận mới lưu (dự báo và thẻ "Hôm nay" tính lại ngay).
 */
function TheChiNgay({ cac: banDau, hoSoGoc, onThayDoi }: { cac: ChiNgayCho[]; hoSoGoc: HoSo; onThayDoi: Props['onThayDoi'] }) {
  const [cac, setCac] = useState(banDau);
  const [trangThai, setTrangThai] = useState<'cho' | 'dang' | 'xong' | 'bo'>('cho');
  const [loi, setLoi] = useState<string | null>(null);
  const homNay = ngay_iso(new Date());
  const hopLe = cac.every((c) => c.soTien > 0);

  if (trangThai === 'bo') return <Text style={[styles.muted, styles.mb12]}>Đã bỏ, không lưu.</Text>;
  if (trangThai === 'xong') return <Text style={[styles.daLuu, styles.mb12]}>✅ Đã lưu chi tiêu. Tổng quan đã tính lại.</Text>;

  const luu = async () => {
    setTrangThai('dang');
    setLoi(null);
    try {
      // Lưu lần lượt; mỗi lần đọc lại tổng của ngày từ hồ sơ mới nhất nên hai thẻ cùng ngày cộng đúng.
      let goc = hoSoGoc;
      for (const c of cac) {
        const { sau } = tong_sau_khi_luu(goc, c);
        await onThayDoi({ loai: 'chi_ngay', ngay: c.ngay, soTien: sau });
        goc = { ...goc, chiNgay: [...(goc.chiNgay ?? []).filter((x) => x.ngay !== c.ngay), { ngay: c.ngay, soTien: sau }] };
      }
      setTrangThai('xong');
    } catch (e) {
      setLoi((e as Error).message);
      setTrangThai('cho');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Ghi chi tiêu theo ngày (số thật)</Text>
      {cac.map((c, i) => {
        const { truoc, sau } = tong_sau_khi_luu(hoSoGoc, c);
        return (
          <View key={i} style={styles.khoan}>
            <Text style={styles.td}>
              {c.ngay === homNay ? 'Hôm nay' : 'Ngày'} {ngay_ngan(c.ngay)}
              {c.ghiChu ? ` · ${c.ghiChu}` : ''}
            </Text>
            <Text style={styles.nhan}>{c.cach === 'cong_them' ? 'Cộng thêm (đ)' : 'Tổng cả ngày (đ)'}</Text>
            <TextInput
              style={styles.input}
              inputMode="numeric"
              value={c.soTien ? formatSoTien(c.soTien) : ''}
              onChangeText={(t) => setCac((xs) => xs.map((x, j) => (j === i ? { ...x, soTien: docSo(t) } : x)))}
            />
            <Text style={styles.muted}>
              {truoc === null ? 'Ngày này chưa nhập.' : `Ngày này đã nhập ${formatVND(truoc)}.`} Sau khi lưu: {formatVND(sau)}.
            </Text>
          </View>
        );
      })}
      {loi && <Text style={styles.loiText}>{loi}</Text>}
      <View style={styles.row}>
        <Pressable style={[styles.btn, styles.btnPhu]} onPress={() => setTrangThai('bo')}>
          <Text style={styles.btnPhuText}>Bỏ</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, styles.btnChinh, styles.flex1, (!hopLe || trangThai === 'dang') && styles.disabled]}
          disabled={!hopLe || trangThai === 'dang'}
          onPress={luu}
        >
          {trangThai === 'dang' ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnChinhText}>Xác nhận lưu</Text>}
        </Pressable>
      </View>
    </View>
  );
}

/** Thẻ xác nhận: người dùng sửa số rồi bấm Xác nhận thì mới lưu. */
function TheXacNhanKhoan({ items: ban_dau, onDaLuu }: { items: KhoanCho[]; onDaLuu: () => void }) {
  const [items, setItems] = useState(ban_dau);
  const [trangThai, setTrangThai] = useState<'cho' | 'dang' | 'xong' | 'bo'>('cho');
  const [trung, setTrung] = useState(0);
  const [loi, setLoi] = useState<string | null>(null);
  const sua = (i: number, p: Partial<KhoanCho>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const hopLe = items.every((k) => k.so_tien > 0 && (k.loai !== 'debt' || (k.so_thang ?? 0) > 0) && k.ten.trim());

  if (trangThai === 'bo') return <Text style={[styles.muted, styles.mb12]}>Đã bỏ, không lưu.</Text>;
  if (trangThai === 'xong') {
    const luuMoi = items.length - trung;
    return (
      <Text style={[styles.daLuu, styles.mb12]}>
        {luuMoi > 0 ? `✅ Đã lưu ${luuMoi} khoản.` : '✅ Không lưu thêm.'}
        {trung > 0 ? ` ${trung} khoản đã có sẵn nên không lưu trùng.` : ''}
      </Text>
    );
  }

  const luu = async () => {
    setTrangThai('dang');
    setLoi(null);
    try {
      const kq = await xac_nhan_khoan(items);
      setTrung(kq.skippedDuplicates ?? 0);
      setTrangThai('xong');
      onDaLuu();
    } catch (e) {
      setLoi((e as Error).message);
      setTrangThai('cho');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Kiểm tra trước khi lưu</Text>
      {items.map((k, i) => (
        <View key={i} style={styles.khoan}>
          <Text style={styles.nhan}>{NHAN_LOAI[k.loai]}</Text>
          <TextInput style={styles.input} value={k.ten} onChangeText={(t) => sua(i, { ten: t })} />
          <View style={styles.row}>
            <View style={styles.flex1}>
              <Text style={styles.nhan}>{k.loai === 'one_off' ? 'Số tiền (đ)' : 'Mỗi tháng (đ)'}</Text>
              <TextInput
                style={styles.input}
                inputMode="numeric"
                value={k.so_tien ? formatSoTien(k.so_tien) : ''}
                onChangeText={(t) => sua(i, { so_tien: docSo(t) })}
              />
            </View>
            {k.loai !== 'one_off' && (
              <View style={styles.flex1}>
                <Text style={styles.nhan}>{k.loai === 'debt' ? 'Còn mấy kỳ' : 'Số tháng (trống = mãi)'}</Text>
                <TextInput
                  style={styles.input}
                  inputMode="numeric"
                  value={k.so_thang ? String(k.so_thang) : ''}
                  onChangeText={(t) => sua(i, { so_thang: docSo(t) || null })}
                />
              </View>
            )}
          </View>
        </View>
      ))}
      {loi && <Text style={styles.loiText}>{loi}</Text>}
      <View style={styles.row}>
        <Pressable style={[styles.btn, styles.btnPhu]} onPress={() => setTrangThai('bo')}>
          <Text style={styles.btnPhuText}>Bỏ</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, styles.btnChinh, styles.flex1, (!hopLe || trangThai === 'dang') && styles.disabled]}
          disabled={!hopLe || trangThai === 'dang'}
          onPress={luu}
        >
          {trangThai === 'dang' ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnChinhText}>Xác nhận lưu</Text>}
        </Pressable>
      </View>
    </View>
  );
}

function TheDeXuat({ hd }: { hd: NonNullable<TraLoiChat['proposedAction']> }) {
  const [trangThai, setTrangThai] = useState<'cho' | 'dang' | 'xong'>('cho');
  const [loi, setLoi] = useState<string | null>(null);

  const bam = async () => {
    setTrangThai('dang');
    setLoi(null);
    try {
      await dong_y(hd);
      setTrangThai('xong');
    } catch (e) {
      setLoi((e as Error).message);
      setTrangThai('cho');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>{hd.tieuDe}</Text>
      {hd.plan && (
        <Text style={styles.td}>
          {hd.plan.goal}: {formatVND(hd.plan.target_amount)}, mua cuối T{hd.plan.buy_month}.
        </Text>
      )}
      {hd.reminders.map((r, i) => (
        <Text key={i} style={styles.nhac}>
          {r.due_date.split('-').reverse().join('/')} · {r.title}
        </Text>
      ))}
      {loi && <Text style={styles.loiText}>{loi}</Text>}
      {trangThai === 'xong' ? (
        <Text style={[styles.daLuu, styles.mt8]}>✅ Đã tạo.</Text>
      ) : (
        <Pressable style={[styles.btn, styles.btnChinh, styles.mt8, trangThai === 'dang' && styles.disabled]} disabled={trangThai === 'dang'} onPress={bam}>
          {trangThai === 'dang' ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnChinhText}>Đồng ý</Text>}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { padding: 16, paddingBottom: 24 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  sectionTitle: { fontSize: 15, fontWeight: '600', marginBottom: 8, color: '#111' },
  bubble: { maxWidth: '85%', padding: 12, borderRadius: 14, marginBottom: 10, fontSize: 15, lineHeight: 21, overflow: 'hidden' },
  user: { alignSelf: 'flex-end', backgroundColor: '#2563eb', color: '#fff' },
  ai: { alignSelf: 'flex-start', backgroundColor: '#fff', color: '#111' },
  loi: { alignSelf: 'flex-start', backgroundColor: '#fff4f2', color: RED },
  goiY: { marginTop: 10, gap: 8 },
  chip: { padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#d1d5db' },
  chipText: { color: '#374151', fontSize: 14 },
  nhap: { flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#d1d5db', backgroundColor: '#f4f6f8' },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, gap: 8 },
  moodCol: { width: 80, textAlign: 'right', marginTop: 0 },
  phai: { textAlign: 'right' },
  btn: { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnChinh: { backgroundColor: '#2563eb' },
  btnChinhText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  btnPhu: { backgroundColor: '#eef0f3' },
  btnPhuText: { color: '#374151', fontWeight: '600', fontSize: 16 },
  disabled: { opacity: 0.4 },
  khoan: { marginBottom: 12 },
  nhan: { fontSize: 13, color: '#6b7280', marginBottom: 4 },
  td: { fontSize: 14, color: '#111', lineHeight: 20 },
  muted: { color: '#6b7280', fontSize: 13 },
  neg: { color: RED },
  verdict: {
    alignSelf: 'flex-start',
    color: '#fff',
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 6,
  },
  nhac: { fontSize: 13, color: '#374151', marginBottom: 2 },
  daLuu: { color: '#1a7f4b', fontWeight: '600' },
  loiText: { color: RED, marginTop: 8 },
  mt8: { marginTop: 8 },
  mb12: { marginBottom: 12 },
});
