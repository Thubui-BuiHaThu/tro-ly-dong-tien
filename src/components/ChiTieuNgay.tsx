// Chi tiêu thật theo ngày trên Tổng quan:
// - TheHomNay: "Hôm nay bạn còn tiêu được X", nhập nhanh (có bước xác nhận trước khi lưu), cảnh báo tốc độ tiêu.
// - TheChiSinhHoat: mức ước tính lấy từ đâu, phần thật / phần ước tính của tháng này, 14 ngày gần nhất (sửa, xóa, nhập bù).
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  type KetQuaTinh,
  NHAN_NGUON,
  SO_NGAY_TOI_THIEU,
  cac_ngay_gan_day,
  cau_canh_bao,
  hom_nay,
  ngay_ngan,
  ngay_truoc,
  tong_sau_khi_luu,
} from '../chi_ngay';
import { formatVND } from '../format';
import { type Mau, taoStyles } from '../giao_dien';
import { doc_so_tien } from '../nhap_nhanh';
import type { ThayDoi } from '../thay_doi';
import type { HoSo } from '../tinh_toan';

const CHON_TIEN = [30_000, 50_000, 100_000, 200_000];

type LuuThayDoi = (td: ThayDoi) => Promise<void>;

const ten_ngay = (homNay: Date, ngay: string) =>
  ngay === ngay_truoc(homNay, 0) ? `Hôm nay ${ngay_ngan(ngay)}` : ngay === ngay_truoc(homNay, 1) ? `Hôm qua ${ngay_ngan(ngay)}` : ngay_ngan(ngay);

/** Thẻ đầu Tổng quan. Mọi số tính lại ngay từ hồ sơ gốc mỗi lần nhập. */
export function TheHomNay({ hoSoGoc, coBang, onThayDoi }: { hoSoGoc: HoSo; coBang: boolean; onThayDoi: LuuThayDoi }) {
  const styles = useStyles();
  const homNay = new Date();
  const h = hom_nay(hoSoGoc, homNay);
  return (
    <View style={styles.card}>
      {h.conTieuDuoc !== null ? (
        <>
          <Text style={styles.nhanNho}>Hôm nay bạn còn tiêu được</Text>
          <Text style={[styles.soLon, h.conTieuDuoc === 0 && styles.neg]}>{formatVND(h.conTieuDuoc)}</Text>
          <Text style={styles.muted}>
            {h.daNhapHomNay ? `Đã tiêu hôm nay: ${formatVND(h.daTieuHomNay)} (số thật bạn nhập).` : 'Hôm nay chưa nhập chi tiêu.'} Mức mỗi ngày tới cuối tháng
            để không thiếu: {formatVND(h.mucMoiNgay ?? 0)}.
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.nhanNho}>Hôm nay bạn còn tiêu được</Text>
          <Text style={styles.soLon}>Cần thêm dữ liệu</Text>
          <Text style={styles.muted}>
            Nhập chi tiêu ít nhất {SO_NGAY_TOI_THIEU} ngày, hoặc khai mức chi sinh hoạt ước tính, để app tính được.
            {h.daNhapHomNay ? ` Đã tiêu hôm nay: ${formatVND(h.daTieuHomNay)}.` : ''}
          </Text>
        </>
      )}
      {h.canhBao && <Text style={styles.canhBao}>{cau_canh_bao(h.canhBao, homNay)}</Text>}
      {coBang ? (
        <NhapNhanh hoSoGoc={hoSoGoc} homNay={homNay} onThayDoi={onThayDoi} />
      ) : (
        <Text style={styles.loi}>Chưa nhập chi tiêu theo ngày được: server chưa có bảng lưu (cần chạy migration daily_spending).</Text>
      )}
    </View>
  );
}

/** Nhập nhanh: chọn ngày + số tiền → thẻ xác nhận (đã nhập bao nhiêu, tổng sau khi lưu) → Xác nhận mới lưu. */
function NhapNhanh({ hoSoGoc, homNay, onThayDoi }: { hoSoGoc: HoSo; homNay: Date; onThayDoi: LuuThayDoi }) {
  const styles = useStyles();
  const [truoc, setTruoc] = useState(0);
  const [go, setGo] = useState('');
  const [cho, setCho] = useState<number | null>(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [vuaLuu, setVuaLuu] = useState<string | null>(null);
  const ngay = ngay_truoc(homNay, truoc);
  const so = doc_so_tien(go);

  if (cho !== null) {
    const { truoc: daNhap, sau } = tong_sau_khi_luu(hoSoGoc, { ngay, soTien: cho, cach: 'cong_them' });
    return (
      <View style={styles.xacNhan}>
        <Text style={styles.td}>
          Ghi thêm <Text style={styles.dam}>{formatVND(cho)}</Text> cho {ten_ngay(homNay, ngay).toLowerCase()}?
        </Text>
        <Text style={styles.muted}>
          {daNhap === null ? 'Ngày này chưa nhập.' : `Ngày này đã nhập ${formatVND(daNhap)}.`} Tổng sau khi lưu: {formatVND(sau)}.
        </Text>
        {loi && <Text style={styles.loi}>{loi}</Text>}
        <View style={styles.hang}>
          <Pressable
            style={[styles.nutChinh, dang && styles.tat]}
            disabled={dang}
            onPress={async () => {
              setDang(true);
              setLoi(null);
              try {
                await onThayDoi({ loai: 'chi_ngay', ngay, soTien: sau });
                setVuaLuu(`Đã lưu ${formatVND(sau)} cho ${ten_ngay(homNay, ngay).toLowerCase()}.`);
                setCho(null);
                setGo('');
              } catch (e) {
                setLoi((e as Error).message);
              }
              setDang(false);
            }}
          >
            <Text style={styles.nutChinhText}>Xác nhận lưu</Text>
          </Pressable>
          <Pressable style={styles.nutPhu} onPress={() => setCho(null)} disabled={dang}>
            <Text style={styles.nutPhuText}>Sửa</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.nhap}>
      <Text style={styles.nhanNho}>Nhập chi tiêu</Text>
      <View style={styles.hang}>
        {['Hôm nay', 'Hôm qua', 'Hôm kia'].map((t, i) => (
          <Pressable key={t} style={[styles.chip, truoc === i && styles.chipOn]} onPress={() => setTruoc(i)}>
            <Text style={[styles.chipText, truoc === i && styles.chipTextOn]}>{t}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.hang}>
        {CHON_TIEN.map((v) => (
          <Pressable key={v} style={styles.chip} onPress={() => setCho(v)}>
            <Text style={styles.chipText}>{v / 1000}k</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.hang}>
        <TextInput style={styles.input} placeholder="Số khác, ví dụ 120k" value={go} onChangeText={setGo} aria-label="Số khác" />
        <Pressable style={[styles.nutChinh, so === null && styles.tat]} disabled={so === null} onPress={() => so !== null && setCho(so)}>
          <Text style={styles.nutChinhText}>Tiếp</Text>
        </Pressable>
      </View>
      {go.trim() !== '' && so === null && <Text style={styles.loi}>Chưa đọc được số này (ví dụ 120k, 1tr2, 85000).</Text>}
      {vuaLuu && <Text style={styles.daLuu}>✅ {vuaLuu}</Text>}
    </View>
  );
}

/** Mức ước tính lấy từ đâu, tháng này bao nhiêu là thật / ước tính, và 14 ngày gần nhất. */
export function TheChiSinhHoat({
  hoSoGoc,
  tinh,
  coBang,
  onThayDoi,
  onKhaiUocTinh,
}: {
  hoSoGoc: HoSo;
  tinh: KetQuaTinh;
  coBang: boolean;
  onThayDoi: LuuThayDoi;
  onKhaiUocTinh: () => void;
}) {
  const styles = useStyles();
  const homNay = new Date();
  const [dangSua, setDangSua] = useState<string | null>(null);
  const [xemHet, setXemHet] = useState(false);
  const ngay = cac_ngay_gan_day(hoSoGoc, homNay, 14);
  const tn = tinh.thangNay;

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Chi sinh hoạt: số thật và ước tính</Text>
      {tinh.nguon ? (
        <Text style={styles.td}>
          Mức ước tính: <Text style={styles.dam}>{formatVND(Math.round(tinh.uocTinhNgay ?? 0))}/ngày</Text>, theo {NHAN_NGUON[tinh.nguon]}
          {tinh.nguon === 'trung_binh' ? ` (${tinh.trungBinh.soNgay} ngày)` : ''}. Dùng cho ngày quên nhập và các ngày tới.
        </Text>
      ) : (
        <Text style={styles.td}>
          Chưa có mức ước tính: đã nhập {tinh.trungBinh.soNgay}/{SO_NGAY_TOI_THIEU} ngày. Nhập thêm{' '}
          {SO_NGAY_TOI_THIEU - tinh.trungBinh.soNgay} ngày, hoặc khai mức chi sinh hoạt ước tính (không bắt buộc).
        </Text>
      )}
      {tn && (
        <View style={styles.hang}>
          <Text style={[styles.the, styles.theThat]}>
            Thật: {formatVND(tn.thucTe)} ({tn.soNgayDaNhap} ngày đã nhập)
          </Text>
          <Text style={[styles.the, styles.theUoc]}>
            Ước tính: {formatVND(tn.uocTinh)}
            {tn.soNgayQuenNhap > 0 ? ` (gồm ${tn.soNgayQuenNhap} ngày quên nhập)` : ''}
          </Text>
        </View>
      )}
      {tinh.nguon === 'tu_khai' ? (
        <Text style={styles.muted}>Sửa hoặc xóa mức tự khai ở danh sách “Dòng tiền hằng tháng” bên dưới; xóa thì app dùng trung bình các ngày đã nhập.</Text>
      ) : (
        <Pressable onPress={onKhaiUocTinh}>
          <Text style={styles.link}>Khai mức chi sinh hoạt ước tính (không bắt buộc)</Text>
        </Pressable>
      )}

      <Text style={[styles.nhanNho, styles.mt12]}>Các ngày gần đây</Text>
      {(xemHet ? ngay : ngay.slice(0, 7)).map((d) => (
        <View key={d.ngay} style={styles.dongNgay}>
          <View style={styles.hangGiua}>
            <Text style={[styles.td, styles.colNgay]}>{ten_ngay(homNay, d.ngay)}</Text>
            {d.soTien !== null ? (
              <Text style={[styles.the, styles.theThat]}>thật</Text>
            ) : (
              <Text style={[styles.the, styles.theUoc]}>{d.ngay === ngay_truoc(homNay, 0) ? 'chưa nhập' : 'quên nhập · ước tính'}</Text>
            )}
            <Text style={[styles.td, styles.so, d.soTien === null && styles.nghieng]}>
              {d.soTien !== null ? formatVND(d.soTien) : d.uocTinh !== null ? `≈ ${formatVND(d.uocTinh)}` : '—'}
            </Text>
            {coBang && dangSua !== d.ngay && (
              <Pressable onPress={() => setDangSua(d.ngay)}>
                <Text style={styles.link}>{d.soTien !== null ? 'Sửa' : 'Nhập'}</Text>
              </Pressable>
            )}
          </View>
          {dangSua === d.ngay && (
            <SuaNgay
              ngay={d.ngay}
              giaTri={d.soTien}
              onHuy={() => setDangSua(null)}
              onLuu={async (v) => {
                await onThayDoi({ loai: 'chi_ngay', ngay: d.ngay, soTien: v });
                setDangSua(null);
              }}
            />
          )}
        </View>
      ))}
      <Pressable onPress={() => setXemHet(!xemHet)}>
        <Text style={styles.link}>{xemHet ? 'Thu gọn' : 'Xem 14 ngày'}</Text>
      </Pressable>
      <Text style={styles.muted}>
        Ngày đã qua có nhập: dùng số thật. Ngày quên nhập và các ngày tới: dùng mức ước tính. Hôm nay chưa hết ngày: tính số lớn hơn giữa
        số đã nhập và mức ước tính. App không tự thêm khoản nào vào dữ liệu của bạn.
      </Text>
    </View>
  );
}

/** Sửa tổng chi của một ngày (đã có) hoặc nhập bù ngày quên; bấm Lưu là xác nhận. null = xóa ngày đó. */
function SuaNgay({ ngay, giaTri, onLuu, onHuy }: { ngay: string; giaTri: number | null; onLuu: (v: number | null) => Promise<void>; onHuy: () => void }) {
  const styles = useStyles();
  const [go, setGo] = useState(giaTri !== null ? String(giaTri) : '');
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const so = go.trim() === '0' ? 0 : doc_so_tien(go);
  const chay = async (v: number | null) => {
    setDang(true);
    setLoi(null);
    try {
      await onLuu(v);
    } catch (e) {
      setLoi((e as Error).message);
    }
    setDang(false);
  };
  return (
    <View style={styles.suaNgay}>
      <Text style={styles.muted}>Tổng đã tiêu ngày {ngay_ngan(ngay)} (đ)</Text>
      <View style={styles.hangGiua}>
        <TextInput style={styles.input} value={go} onChangeText={setGo} placeholder="ví dụ 150k" />
        <Pressable style={[styles.nutChinh, (so === null || dang) && styles.tat]} disabled={so === null || dang} onPress={() => so !== null && chay(so)}>
          <Text style={styles.nutChinhText}>Lưu</Text>
        </Pressable>
        {giaTri !== null && (
          <Pressable onPress={() => chay(null)} disabled={dang}>
            <Text style={[styles.link, styles.neg]}>Xóa</Text>
          </Pressable>
        )}
        <Pressable onPress={onHuy}>
          <Text style={styles.link}>Hủy</Text>
        </Pressable>
      </View>
      {loi && <Text style={styles.loi}>{loi}</Text>}
    </View>
  );
}

const useStyles = taoStyles((m: Mau, k) =>
  StyleSheet.create({
    card: k.the,
    sectionTitle: k.tieuDe,
    nhanNho: k.muted,
    soLon: { ...k.soLon, marginVertical: 2 },
    td: k.td,
    dam: { fontWeight: '700' },
    muted: { ...k.muted, marginTop: 4 },
    neg: { color: m.chi },
    canhBao: k.canhBao,
    loi: { ...k.loi, fontSize: 13, marginTop: 6 },
    daLuu: { ...k.xong, marginTop: 8 },
    nhap: { marginTop: 12 },
    xacNhan: { marginTop: 12, padding: 14, borderRadius: 16, backgroundColor: m.fill, borderWidth: 1, borderColor: m.vach },
    hang: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, alignItems: 'center' },
    hangGiua: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    chip: k.chip,
    chipOn: k.chipOn,
    chipText: k.chipText,
    chipTextOn: k.chipTextOn,
    input: { ...k.input, flex: 1, minWidth: 110 },
    nutChinh: k.nutChinhNho,
    nutChinhText: { ...k.nutChinhText, fontSize: 15 },
    nutPhu: k.nutPhu,
    nutPhuText: k.nutPhuText,
    tat: k.tat,
    link: { ...k.link, fontSize: 14, marginTop: 6, paddingVertical: 4 },
    the: { fontSize: 12, fontWeight: '600', paddingVertical: 3, paddingHorizontal: 10, borderRadius: 10, overflow: 'hidden' },
    theThat: { backgroundColor: m.thuNhat, color: m.thu },
    theUoc: { backgroundColor: m.fill, color: m.phu, fontStyle: 'italic' },
    mt12: { marginTop: 12 },
    dongNgay: { paddingVertical: 8, ...k.vach },
    colNgay: { width: 110 },
    so: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
    nghieng: { fontStyle: 'italic', color: m.phu },
    suaNgay: { paddingTop: 6 },
  }),
);
