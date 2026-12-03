import { type ComponentRef, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { type TinNhan, type TraLoiChat, chat, dong_y, xac_nhan_khoan } from '../api';
import { ngay_ngan, ngay_iso, tong_sau_khi_luu } from '../chi_ngay';
import type { ThayDoi } from '../thay_doi';
import { formatCacSoDu, formatSoTien, formatVND } from '../format';
import { type Mau, type MucMau, kinh, mauMuc, taoStyles, useGiaoDien } from '../giao_dien';
import { GHI_CHU_DU_BAO_XA, thang_that } from '../thang';
import { GHI_CHU_BIEN_AN_TOAN, GHI_CHU_THAM_KHAO, type HoSo } from '../tinh_toan';
import { type ChiNgayCho, type KhoanCho, NHAN_LOAI } from '../tro_ly';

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
  const styles = useStyles();
  const { mau } = useGiaoDien();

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
            <View key={d.id} style={[styles.bubble, styles.user]}>
              <Text style={styles.userText}>{d.text}</Text>
            </View>
          ) : d.loai === 'loi' ? (
            <View key={d.id} style={[styles.bubble, styles.loi]}>
              <Text style={styles.loiChu}>{d.text}</Text>
            </View>
          ) : (
            <View key={d.id}>
              <View style={[styles.bubble, styles.ai]}>
                <Text style={styles.aiText}>{d.text}</Text>
              </View>
              {d.kq?.simulation && <TheMoPhong sim={d.kq.simulation} soDuDau={hoSo.soDuDau} />}
              {d.kq && d.kq.pendingItems.length > 0 && <TheXacNhanKhoan items={d.kq.pendingItems} onDaLuu={onDaLuu} />}
              {d.kq && (d.kq.pendingDays ?? []).length > 0 && <TheChiNgay cac={d.kq.pendingDays} hoSoGoc={hoSoGoc} onThayDoi={onThayDoi} />}
              {d.kq?.proposedAction && <TheDeXuat hd={d.kq.proposedAction} />}
            </View>
          ),
        )}
        {dangGui && <ActivityIndicator style={styles.mt8} color={mau.hong} />}
      </ScrollView>
      <View style={styles.nhap}>
        <TextInput
          style={[styles.input, styles.flex1]}
          placeholder="Nhắn cho MeMe…"
          placeholderTextColor={mau.phu}
          aria-label="Tin nhắn"
          value={chu}
          onChangeText={setChu}
          onSubmitEditing={() => gui()}
          returnKeyType="send"
          editable={!dangGui}
        />
        <Pressable style={[styles.btnNho, (!chu.trim() || dangGui) && styles.disabled]} onPress={() => gui()} disabled={!chu.trim() || dangGui}>
          <Text style={styles.btnChinhText}>Gửi</Text>
        </Pressable>
      </View>
    </View>
  );
}

function TheMoPhong({ sim, soDuDau }: { sim: NonNullable<TraLoiChat['simulation']>; soDuDau: number }) {
  const thuong = formatCacSoDu(sim.balances, soDuDau);
  const xau = sim.balancesXau ? formatCacSoDu(sim.balancesXau, soDuDau) : null;
  const styles = useStyles();
  const { mau } = useGiaoDien();
  const muc: MucMau = sim.verdict === 'Vừa sức' ? 'thu' : sim.verdict === 'Căng' ? 'vang' : 'chi';
  return (
    <View style={styles.card}>
      <Text style={[styles.verdict, mauMuc(mau, muc)]}>{sim.verdict}</Text>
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
  const styles = useStyles();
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
        <Pressable style={styles.btnPhu} onPress={() => setTrangThai('bo')}>
          <Text style={styles.btnPhuText}>Bỏ</Text>
        </Pressable>
        <Pressable
          style={[styles.btnChinh, styles.flex1, (!hopLe || trangThai === 'dang') && styles.disabled]}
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
  const styles = useStyles();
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
        <Pressable style={styles.btnPhu} onPress={() => setTrangThai('bo')}>
          <Text style={styles.btnPhuText}>Bỏ</Text>
        </Pressable>
        <Pressable
          style={[styles.btnChinh, styles.flex1, (!hopLe || trangThai === 'dang') && styles.disabled]}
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
  const styles = useStyles();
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
        <Pressable style={[styles.btnChinh, styles.mt8, trangThai === 'dang' && styles.disabled]} disabled={trangThai === 'dang'} onPress={bam}>
          {trangThai === 'dang' ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnChinhText}>Đồng ý</Text>}
        </Pressable>
      )}
    </View>
  );
}

const useStyles = taoStyles((m: Mau, k) =>
  StyleSheet.create({
    flex1: { flex: 1 },
    page: { padding: 16, paddingBottom: 24 },
    card: k.the,
    sectionTitle: k.tieuDe,
    bubble: { maxWidth: '78%', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 22, marginVertical: 6 },
    user: { alignSelf: 'flex-end', backgroundColor: m.hong, borderBottomRightRadius: 8 },
    userText: { ...k.td, color: '#fff', fontSize: 17, lineHeight: 22 },
    ai: { ...kinh(m), alignSelf: 'flex-start', borderBottomLeftRadius: 8 },
    aiText: { ...k.td, fontSize: 17, lineHeight: 22 },
    loi: { alignSelf: 'flex-start', backgroundColor: m.chiNhat, borderBottomLeftRadius: 8 },
    loiChu: { ...k.td, color: m.chi },
    goiY: { marginTop: 12, gap: 8 },
    chip: { ...k.chip, alignItems: 'flex-start', paddingVertical: 10, borderRadius: 18 },
    chipText: k.chipText,
    nhap: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
    input: k.input,
    row: { flexDirection: 'row', gap: 8, marginTop: 8 },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, gap: 8 },
    moodCol: { width: 80, textAlign: 'right', marginTop: 0 },
    phai: { textAlign: 'right' },
    btnNho: k.nutChinhNho,
    btnChinh: k.nutChinh,
    btnChinhText: k.nutChinhText,
    btnPhu: k.nutPhu,
    btnPhuText: k.nutPhuText,
    disabled: k.tat,
    khoan: { marginBottom: 12 },
    nhan: { ...k.muted, marginBottom: 6, marginTop: 4 },
    td: k.td,
    muted: k.muted,
    neg: { color: m.chi },
    verdict: { alignSelf: 'flex-start', fontWeight: '700', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10, overflow: 'hidden', marginBottom: 8 },
    nhac: { ...k.td, fontSize: 14, marginBottom: 2 },
    daLuu: k.xong,
    loiText: { ...k.loi },
    mt8: { marginTop: 8 },
    mb12: { marginBottom: 12 },
  }),
);
