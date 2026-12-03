import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { type KhoiDau as DuLieuKhoiDau, luu_khoi_dau } from '../du_lieu';
import { formatVND } from '../format';
import { CHON_SO_DU, CHON_SO_KY, CHON_THU_NHAP, CHON_TRA_NO, KHOANG_SINH_HOAT, TEN_NO, cau_tam_tinh, doc_so_tien } from '../nhap_nhanh';
import type { PhanThieu } from '../tinh_toan';

type Buoc = 'so_du' | 'thu_nhap' | 'sinh_hoat' | 'no';

const trieu = (n: number) => {
  const t = n / 1_000_000;
  return n >= 1_000_000 ? `${Number.isInteger(t) ? t : t.toLocaleString('vi-VN')} triệu` : `${n / 1000}k`;
};

/**
 * Luồng khởi đầu 4 bước, có nút chọn nhanh: số tiền đang có, thu nhập tháng, chi sinh hoạt theo khoảng, các khoản nợ (bỏ qua được).
 * chiHoi: chỉ hỏi các bước còn thiếu (mở từ thẻ "Cần thêm thông tin"); không truyền thì hỏi đủ 4 bước.
 */
export function KhoiDau({ chiHoi, onXong, onBoQua }: { chiHoi?: PhanThieu[]; onXong: () => void; onBoQua: () => void }) {
  const cacBuoc: Buoc[] = chiHoi ? chiHoi : ['so_du', 'thu_nhap', 'sinh_hoat', 'no'];
  const [i, setI] = useState(0);
  // Chỉ hỏi phần còn thiếu thì không đụng tới số dư đã có (soDu: undefined = giữ nguyên).
  const [kq, setKq] = useState<DuLieuKhoiDau>({ soDu: chiHoi ? undefined : null, thuNhap: null, sinhHoat: null, no: [] });
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const buoc = cacBuoc[i];

  const tiep = async (moi: DuLieuKhoiDau) => {
    setKq(moi);
    if (i < cacBuoc.length - 1) {
      setI(i + 1);
      return;
    }
    setDang(true);
    setLoi(null);
    try {
      await luu_khoi_dau(moi);
      onXong();
    } catch (e) {
      setLoi((e as Error).message);
      setDang(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.buoc}>
        Bước {i + 1}/{cacBuoc.length}
      </Text>
      {buoc === 'so_du' && (
        <BuocSoTien
          tieuDe="Hiện bạn đang có bao nhiêu tiền?"
          giaiThich="Tiền mặt và tiền trong tài khoản, dùng làm số dư đầu kỳ của dự báo. App không giữ tiền thật."
          chon={CHON_SO_DU.map((v) => ({ nhan: trieu(v), giaTri: v }))}
          onChon={(v) => tiep({ ...kq, soDu: v })}
          nutKhong={{ nhan: 'Không có / chưa muốn nhập', ghiChu: 'App sẽ tính từ số dư 0đ; bạn sửa lại được ở Tổng quan.', onBam: () => tiep({ ...kq, soDu: null }) }}
        />
      )}
      {buoc === 'thu_nhap' && (
        <BuocSoTien
          tieuDe="Thu nhập mỗi tháng của bạn khoảng bao nhiêu?"
          giaiThich="Lương, việc làm thêm, tiền gia đình gửi… cộng lại."
          chon={CHON_THU_NHAP.map((v) => ({ nhan: trieu(v), giaTri: v }))}
          onChon={(v) => tiep({ ...kq, thuNhap: v })}
        />
      )}
      {buoc === 'sinh_hoat' && <BuocSinhHoat onXong={(v, khoang) => tiep({ ...kq, sinhHoat: v, khoangSinhHoat: khoang })} />}
      {buoc === 'no' && <BuocNo dang={dang} onXong={(no) => tiep({ ...kq, no })} />}

      {loi && <Text style={styles.loi}>{loi}</Text>}
      {dang && <ActivityIndicator style={styles.mt12} />}

      <View style={styles.hang}>
        {i > 0 && (
          <Pressable style={styles.nutPhu} onPress={() => setI(i - 1)} disabled={dang}>
            <Text style={styles.nutPhuText}>← Quay lại</Text>
          </Pressable>
        )}
        {buoc !== 'no' && (
          <Pressable
            style={styles.nutPhu}
            disabled={dang}
            onPress={() => (i < cacBuoc.length - 1 ? setI(i + 1) : tiep(kq))}
          >
            <Text style={styles.nutPhuText}>Bỏ qua bước này</Text>
          </Pressable>
        )}
      </View>
      <Pressable onPress={onBoQua} disabled={dang}>
        <Text style={styles.link}>Để sau, vào app luôn (soi ưu đãi vẫn dùng được)</Text>
      </Pressable>
    </ScrollView>
  );
}

function BuocSoTien({
  tieuDe,
  giaiThich,
  chon,
  onChon,
  nutKhong,
  goSan = '',
}: {
  tieuDe: string;
  giaiThich: string;
  chon: { nhan: string; giaTri: number }[];
  onChon: (v: number) => void;
  nutKhong?: { nhan: string; ghiChu: string; onBam: () => void };
  goSan?: string;
}) {
  const [go, setGo] = useState(goSan);
  const so = doc_so_tien(go);
  return (
    <View style={styles.card}>
      <Text style={styles.tieuDe}>{tieuDe}</Text>
      <Text style={styles.muted}>{giaiThich}</Text>
      <View style={styles.chips}>
        {chon.map((c) => (
          <Pressable key={c.nhan} style={styles.chip} onPress={() => onChon(c.giaTri)}>
            <Text style={styles.chipText}>{c.nhan}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.muted, styles.mt12]}>Hoặc gõ số khác (ví dụ 8tr5, 800k):</Text>
      <View style={styles.hang}>
        <TextInput style={styles.input} value={go} onChangeText={setGo} placeholder="8tr5" inputMode="text" />
        <Pressable style={[styles.nutChinh, !so && styles.tat]} disabled={!so} onPress={() => so && onChon(so)}>
          <Text style={styles.nutChinhText}>{so ? `Dùng ${formatVND(so)}` : 'Dùng số này'}</Text>
        </Pressable>
      </View>
      {go.trim() !== '' && !so && <Text style={styles.loi}>Chưa đọc được số này. Thử dạng 8tr5, 800k hoặc 8500000.</Text>}
      {nutKhong && (
        <>
          <Pressable style={[styles.nutPhu, styles.mt12]} onPress={nutKhong.onBam}>
            <Text style={styles.nutPhuText}>{nutKhong.nhan}</Text>
          </Pressable>
          <Text style={styles.muted}>{nutKhong.ghiChu}</Text>
        </>
      )}
    </View>
  );
}

/** Chi sinh hoạt: chọn theo khoảng thì hiện rõ số app tạm tính, kèm nút "Đúng" và "Sửa số". */
function BuocSinhHoat({ onXong }: { onXong: (v: number, khoang: string | null) => void }) {
  const [khoang, setKhoang] = useState<{ nhan: string; giua: number } | null>(null);
  const [dangSua, setDangSua] = useState(false);

  if (khoang && !dangSua) {
    return (
      <View style={styles.card}>
        <Text style={styles.tieuDe}>Chi sinh hoạt mỗi tháng</Text>
        <Text style={styles.tamTinh}>{cau_tam_tinh(khoang.nhan, khoang.giua)}</Text>
        <Text style={styles.muted}>Đây là số giữa khoảng bạn chọn. Biết số cụ thể hơn thì bấm Sửa số.</Text>
        <View style={styles.hang}>
          <Pressable style={styles.nutChinh} onPress={() => onXong(khoang.giua, khoang.nhan)}>
            <Text style={styles.nutChinhText}>Đúng, tiếp tục</Text>
          </Pressable>
          <Pressable style={styles.nutPhu} onPress={() => setDangSua(true)}>
            <Text style={styles.nutPhuText}>Sửa số</Text>
          </Pressable>
          <Pressable style={styles.nutPhu} onPress={() => setKhoang(null)}>
            <Text style={styles.nutPhuText}>Chọn khoảng khác</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  return (
    <BuocSoTien
      tieuDe={dangSua ? 'Sửa mức chi sinh hoạt ước tính' : 'Mức chi sinh hoạt ước tính mỗi tháng (không bắt buộc)'}
      giaiThich="Ăn uống, đi lại, mua sắm hằng ngày; không gồm tiền nhà và trả nợ. Không muốn ước tính thì bấm Bỏ qua: nhập chi tiêu từng ngày ở Tổng quan, đủ 3 ngày app tự lấy trung bình."
      chon={dangSua ? [] : KHOANG_SINH_HOAT.map((k) => ({ nhan: k.nhan, giaTri: k.giua }))}
      goSan={dangSua && khoang ? String(khoang.giua) : ''}
      onChon={(v) => {
        const k = KHOANG_SINH_HOAT.find((x) => x.giua === v);
        // Bấm nút khoảng thì sang màn xác nhận số tạm tính; gõ số thì dùng luôn số đó.
        if (!dangSua && k) setKhoang(k);
        else onXong(v, null);
      }}
    />
  );
}

function Chips<T extends string | number>({ cac, chon, nhan, onChon }: { cac: T[]; chon: T | null; nhan: (x: T) => string; onChon: (x: T) => void }) {
  return (
    <View style={styles.chips}>
      {cac.map((c) => (
        <Pressable key={nhan(c)} style={[styles.chip, chon === c && styles.chipOn]} onPress={() => onChon(c)}>
          <Text style={[styles.chipText, chon === c && styles.chipTextOn]}>{nhan(c)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function BuocNo({ dang, onXong }: { dang: boolean; onXong: (no: DuLieuKhoiDau['no']) => void }) {
  const [ds, setDs] = useState<DuLieuKhoiDau['no']>([]);
  const [ten, setTen] = useState<string | null>(null);
  const [moiThang, setMoiThang] = useState<number | null>(null);
  const [soKy, setSoKy] = useState<number | null>(null);

  const them = () => {
    if (!ten || !moiThang || !soKy) return;
    setDs([...ds, { ten, moiThang, soKy }]);
    setTen(null);
    setMoiThang(null);
    setSoKy(null);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.tieuDe}>Bạn đang trả khoản nợ hay trả góp nào không?</Text>
      <Text style={styles.muted}>Không có thì bấm “Không có nợ”. App chỉ trừ đúng số kỳ còn lại.</Text>
      {ds.map((n, k) => (
        <Text key={k} style={styles.daThem}>
          ✓ {n.ten}: {formatVND(n.moiThang)}/tháng, còn {n.soKy} kỳ
        </Text>
      ))}
      <Text style={[styles.nhan, styles.mt12]}>Loại</Text>
      <Chips cac={TEN_NO} chon={ten} nhan={(x) => x} onChon={setTen} />
      <Text style={styles.nhan}>Trả mỗi tháng</Text>
      <Chips cac={CHON_TRA_NO} chon={moiThang} nhan={trieu} onChon={setMoiThang} />
      <Text style={styles.nhan}>Còn mấy kỳ</Text>
      <Chips cac={CHON_SO_KY} chon={soKy} nhan={(x) => `${x} kỳ`} onChon={setSoKy} />
      <Pressable style={[styles.nutPhu, styles.mt12, !(ten && moiThang && soKy) && styles.tat]} disabled={!(ten && moiThang && soKy)} onPress={them}>
        <Text style={styles.nutPhuText}>+ Thêm khoản nợ này</Text>
      </Pressable>
      <Pressable style={[styles.nutChinh, styles.mt12, dang && styles.tat]} disabled={dang} onPress={() => onXong(ds)}>
        <Text style={styles.nutChinhText}>{ds.length ? `Lưu ${ds.length} khoản nợ và xem Tổng quan` : 'Không có nợ, xem Tổng quan'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  buoc: { color: '#2563eb', fontWeight: '700', marginBottom: 8 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16 },
  tieuDe: { fontSize: 18, fontWeight: '800', color: '#111' },
  muted: { color: '#6b7280', fontSize: 13, marginTop: 6, lineHeight: 18 },
  nhan: { fontSize: 13, fontWeight: '700', color: '#374151', marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { borderWidth: 1, borderColor: '#93c5fd', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14, backgroundColor: '#eff6ff' },
  chipOn: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  chipText: { color: '#1d4ed8', fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  hang: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  input: { flex: 1, minWidth: 120, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  nutChinh: { backgroundColor: '#2563eb', borderRadius: 10, paddingVertical: 11, paddingHorizontal: 14, alignItems: 'center' },
  nutChinhText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  nutPhu: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', backgroundColor: '#fff' },
  nutPhuText: { color: '#374151', fontWeight: '600' },
  link: { color: '#2563eb', marginTop: 16, textAlign: 'center' },
  tamTinh: { fontSize: 16, fontWeight: '700', color: '#1e3a8a', marginTop: 10, lineHeight: 22 },
  daThem: { color: '#15803d', marginTop: 6, fontWeight: '600' },
  loi: { color: '#c0392b', marginTop: 8 },
  tat: { opacity: 0.5 },
  mt12: { marginTop: 12 },
});
