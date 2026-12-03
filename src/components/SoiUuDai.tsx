import * as ImagePicker from 'expo-image-picker';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { type KetQuaDoc, doc_uu_dai, dong_y, ghi_bao_dong, giai_thich } from '../api';
import { formatCacSoDu, formatSo, formatSoDu, formatSoTien, formatVND } from '../format';
import { FONT_TIEU_DE, type Mau, type MucMau, mauMuc, taoStyles, useGiaoDien } from '../giao_dien';
import { GHI_CHU_DU_BAO_XA, thang_that } from '../thang';
import {
  type CachTinhLai,
  type DauHieu,
  NHAN_DAU_HIEU,
  type PhanTich,
  type UuDai,
  type UuDaiNhap,
  CHUA_RO_LAI,
  co_trong_chu,
  du_so,
  lai_tu_tien_thang,
  de_xuat_hanh_dong,
  gop_dau_hieu,
  kiem_tra_uu_dai,
  phan_tich,
  soi_dau_hieu,
} from '../soi_uu_dai';
import {
  GHI_CHU_BIEN_AN_TOAN,
  GHI_CHU_THAM_KHAO,
  type HoSo,
  type KetLuan,
  NHAN_KET_LUAN,
  NHAN_PHAN_THIEU,
  type PhanThieu,
  TAM_TRANG,
  phan_thieu,
} from '../tinh_toan';
import { kiem_tra_gia_danh } from '../gia_danh';
import { GHI_CHU_CHI_PHI_VAY, type MucChiPhiVay, type MucRuiRo, hai_nhan } from '../ops';
import { GHI_CHU_CHI_SO, cau_bao_dong, thang_bao_dong } from '../suc_khoe';
import { cac_thang_xau } from '../tro_ly';
import { TheChiaSe } from './TheChiaSe';

const VI_DU = 'Laptop 6tr, trả góp 6 tháng lãi 0%, phí 80k/tháng';
const MAU_KET_LUAN: Record<KetLuan, MucMau> = { buy: 'thu', consider: 'vang', not_yet: 'chi' };
const NHAN_CACH_TINH: Record<CachTinhLai, string> = {
  none: 'Không lãi',
  flat: 'Trên gốc ban đầu',
  reducing: 'Dư nợ giảm dần',
};

type Anh = { base64: string; mimeType: string; uri: string; ten?: string };

/** Data URL → base64 + kiểu ảnh; null nếu không phải ảnh. */
const tach_data_url = (uri: string) => {
  const m = uri.match(/^data:(image\/[^;]+);base64,(.*)$/);
  return m ? { mimeType: m[1], base64: m[2] } : null;
};

export function SoiUuDai({ hoSo, onMoOps, onNhapNhanh }: { hoSo: HoSo; onMoOps?: () => void; onNhapNhanh: (thieu: PhanThieu[]) => void }) {
  const [chu, setChu] = useState('');
  const [anh, setAnh] = useState<Anh | null>(null);
  const [traLoi, setTraLoi] = useState('');
  const [dangDoc, setDangDoc] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [doc, setDoc] = useState<KetQuaDoc | null>(null);
  const [uuDai, setUuDai] = useState<UuDaiNhap | null>(null);
  const [daXacNhan, setDaXacNhan] = useState<UuDai | null>(null);
  const [keo, setKeo] = useState(false);
  const vungTha = useRef<ComponentRef<typeof View>>(null);
  const styles = useStyles();
  const { mau } = useGiaoDien();

  // Web: kéo thả ảnh vào khung tải ảnh.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = vungTha.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    const vao = (e: DragEvent) => {
      e.preventDefault();
      setKeo(true);
    };
    const ra = (e: DragEvent) => {
      e.preventDefault();
      setKeo(false);
    };
    const tha = (e: DragEvent) => {
      e.preventDefault();
      setKeo(false);
      const f = e.dataTransfer?.files?.[0];
      if (!f) return;
      if (!f.type.startsWith('image/')) {
        setLoi('Tệp này không phải ảnh. Bạn thả ảnh PNG hoặc JPG nhé.');
        return;
      }
      const r = new FileReader();
      r.onload = () => {
        const uri = String(r.result);
        const d = tach_data_url(uri);
        if (!d) return setLoi('Không đọc được ảnh này. Bạn thử ảnh khác nhé.');
        setDoc(null);
        setUuDai(null);
        setDaXacNhan(null);
        setLoi(null);
        setTraLoi('');
        setAnh({ ...d, uri, ten: f.name });
      };
      r.readAsDataURL(f);
    };
    el.addEventListener('dragenter', vao);
    el.addEventListener('dragover', vao);
    el.addEventListener('dragleave', ra);
    el.addEventListener('drop', tha);
    return () => {
      el.removeEventListener('dragenter', vao);
      el.removeEventListener('dragover', vao);
      el.removeEventListener('dragleave', ra);
      el.removeEventListener('drop', tha);
    };
  }, []);

  const batDauLai = () => {
    setDoc(null);
    setUuDai(null);
    setDaXacNhan(null);
    setLoi(null);
    setTraLoi('');
  };

  const chonAnh = async () => {
    setLoi(null);
    const kq = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.7 });
    if (kq.canceled || !kq.assets?.[0]) return;
    const a = kq.assets[0];
    // Trên web base64 có thể trống; khi đó uri là data URL.
    const tuUri = tach_data_url(a.uri);
    const base64 = a.base64 ?? tuUri?.base64;
    if (!base64) {
      setLoi('Không đọc được ảnh này. Bạn thử ảnh khác nhé.');
      return;
    }
    batDauLai();
    setAnh({ base64, mimeType: a.mimeType ?? tuUri?.mimeType ?? 'image/jpeg', uri: a.uri, ten: a.fileName ?? undefined });
  };

  const gui = async () => {
    const noiDung = [chu.trim(), traLoi.trim() && `Trả lời thêm: ${traLoi.trim()}`].filter(Boolean).join('\n');
    if (!noiDung && !anh) {
      setLoi('Bạn dán chữ quảng cáo hoặc chọn ảnh trước nhé.');
      return;
    }
    setDangDoc(true);
    setLoi(null);
    setDaXacNhan(null);
    try {
      const kq = await doc_uu_dai(
        anh ? { imageBase64: anh.base64, mimeType: anh.mimeType, ...(noiDung ? { text: noiDung } : {}) } : { text: noiDung },
      );
      setDoc(kq);
      setUuDai(kq.offer);
      if (kq.status === 'ok') setTraLoi('');
    } catch (e) {
      setLoi((e as Error).message);
    } finally {
      setDangDoc(false);
    }
  };

  return (
    <ScrollView style={styles.flex1} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {phan_thieu(hoSo).length > 0 && (
        <View style={[styles.card, styles.goiYTrong]}>
          <Text style={styles.goiYTrongText}>
            Soi ưu đãi dùng được ngay: lãi năm thật và dấu hiệu lừa đảo không cần dòng tiền. Muốn biết có Vừa sức / Căng / Vượt sức
            không, cần thêm {phan_thieu(hoSo).map((t) => NHAN_PHAN_THIEU[t]).join(' và ')}.
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Dán quảng cáo hoặc chụp ảnh ưu đãi</Text>
        <Text style={[styles.muted, styles.mb12]}>
          Biết ngay lãi thật theo năm và dấu hiệu lừa đảo trước khi xuống tiền. AI đọc số, code tính lãi thật trên dòng tiền của bạn.
        </Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          multiline
          aria-label="Nội dung quảng cáo"
          placeholder={`Ví dụ: ${VI_DU}`}
          placeholderTextColor={mau.phu}
          value={chu}
          onChangeText={setChu}
        />
        <Pressable
          ref={vungTha}
          role="button"
          aria-label="Tải ảnh quảng cáo lên"
          style={[styles.upload, keo && styles.uploadKeo]}
          onPress={chonAnh}
        >
          {anh ? (
            <View style={styles.anhRow}>
              <Image source={{ uri: anh.uri }} style={styles.anh} accessibilityLabel="Ảnh đã chọn" />
              <View style={styles.flex1}>
                <Text style={styles.uploadTitle}>Đã chọn 1 ảnh</Text>
                <Text style={styles.uploadSub} numberOfLines={1}>
                  {anh.ten ?? 'Chạm để chọn ảnh khác'}
                </Text>
              </View>
              <Pressable onPress={() => setAnh(null)} style={styles.nutBo} role="button">
                <Text style={styles.link}>Bỏ</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.giua}>
              <Text style={styles.uploadIcon}>🖼️</Text>
              <Text style={styles.uploadTitle}>Tải ảnh quảng cáo lên</Text>
              <Text style={styles.uploadSub}>
                {Platform.OS === 'web' ? 'Chạm hoặc kéo thả ảnh vào đây · PNG, JPG' : 'Chạm để chọn ảnh từ thư viện · PNG, JPG'}
              </Text>
            </View>
          )}
        </Pressable>
        <Pressable style={[styles.btnChinh, styles.mt12, dangDoc && styles.disabled]} onPress={gui} disabled={dangDoc}>
          {dangDoc ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnChinhText}>Kiểm tra ngay</Text>}
        </Pressable>
        {!chu && !anh && (
          <Pressable onPress={() => setChu(VI_DU)} style={styles.viDu}>
            <Text style={styles.link}>Chưa có quảng cáo? Dùng ví dụ</Text>
          </Pressable>
        )}
        {loi && <Text style={styles.loi}>{loi}</Text>}
      </View>

      {doc?.status === 'need_more_info' && (
        <View style={styles.card}>
          {/* Chưa đủ số vẫn hiện được nguy cơ lừa đảo (theo dấu hiệu); lãi chưa rõ thì Chi phí vay "Chưa rõ", không coi là 0%. */}
          {doc.offer.interestRate === null && (
            <Dong nhan="Lãi thật" giaTri={CHUA_RO_LAI} dam />
          )}
          <HaiNhan dauHieu={gop_dau_hieu(doc.redFlags, soi_dau_hieu(doc.sourceText, doc.sender))} laiNam={null} ghiChuNguon={[kiem_tra_gia_danh(doc.sourceText, doc.sender).ghiChu, doc.qrNote].filter(Boolean).join(' ') || null} />
          <DanhSachDauHieu dauHieu={gop_dau_hieu(doc.redFlags, soi_dau_hieu(doc.sourceText, doc.sender))} />
          <Text style={[styles.ai, styles.mt12]}>🤖 {doc.question}</Text>
          <TextInput style={styles.input} placeholder="Trả lời ở đây" placeholderTextColor={mau.phu} value={traLoi} onChangeText={setTraLoi} />
          <Pressable style={[styles.btnChinh, styles.mt8, (dangDoc || !traLoi.trim()) && styles.disabled]} onPress={gui} disabled={dangDoc || !traLoi.trim()}>
            <Text style={styles.btnChinhText}>Gửi trả lời</Text>
          </Pressable>
          <Pressable onPress={() => setDoc({ ...doc, status: 'ok' })}>
            <Text style={[styles.link, styles.mt8]}>Hoặc tự điền số vào thẻ</Text>
          </Pressable>
        </View>
      )}

      {doc?.status === 'ok' && uuDai && !daXacNhan && (
        <TheXacNhan
          uuDai={uuDai}
          setUuDai={setUuDai}
          monthlyStated={co_trong_chu(doc.sourceText, doc.monthlyPaymentStated) ? doc.monthlyPaymentStated : 0}
          onXacNhan={() => du_so(uuDai) && setDaXacNhan(uuDai)}
        />
      )}

      {daXacNhan && doc && (
        <KetQua
          hoSo={hoSo}
          uuDai={daXacNhan}
          dauHieu={gop_dau_hieu(doc.redFlags, soi_dau_hieu(doc.sourceText, doc.sender))}
          nguon={doc.sourceText}
          ghiChuNguon={[kiem_tra_gia_danh(doc.sourceText, doc.sender).ghiChu, doc.qrNote].filter(Boolean).join(' ') || null}
          onMoOps={onMoOps}
          onSua={() => setDaXacNhan(null)}
          onNhapNhanh={onNhapNhanh}
        />
      )}
    </ScrollView>
  );
}

// ---------- Thẻ xác nhận số đã đọc ----------

const docSo = (s: string) => Number(s.replace(/[^\d]/g, '')) || 0;
/** Ô để trống = chưa rõ (null), không phải 0. */
const docSoHoacNull = (s: string) => (s.replace(/[^\d]/g, '') === '' ? null : docSo(s));
const docPhanTram = (s: string) => {
  const t = s.replace(',', '.').replace(/[^\d.]/g, '');
  const n = Number(t);
  return t === '' || !Number.isFinite(n) ? null : n / 100;
};

function TheXacNhan({
  uuDai,
  setUuDai,
  monthlyStated,
  onXacNhan,
}: {
  uuDai: UuDaiNhap;
  setUuDai: (u: UuDaiNhap) => void;
  monthlyStated: number;
  onXacNhan: () => void;
}) {
  const styles = useStyles();
  const { mau } = useGiaoDien();
  const [laiText, setLaiText] = useState(uuDai.interestRate === null ? '' : formatSo(uuDai.interestRate * 100, 2).replace(/,00$/, ''));
  const [moiThangText, setMoiThangText] = useState('');
  const loiNhap = kiem_tra_uu_dai(uuDai);
  const sua = (p: Partial<UuDaiNhap>) => setUuDai({ ...uuDai, ...p });

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Số AI đọc được, bạn kiểm tra giúp</Text>
      <O nhan="Món hàng / khoản vay">
        <TextInput style={styles.input} value={uuDai.product} onChangeText={(t) => sua({ product: t })} />
      </O>
      <O nhan="Giá (đồng)">
        <TextInput
          style={styles.input}
          inputMode="numeric"
          value={uuDai.price ? formatSoTien(uuDai.price) : ''}
          onChangeText={(t) => sua({ price: docSo(t) })}
        />
      </O>
      <O nhan="Số kỳ (tháng)">
        <TextInput
          style={styles.input}
          inputMode="numeric"
          value={uuDai.months ? String(uuDai.months) : ''}
          onChangeText={(t) => sua({ months: docSo(t) })}
        />
      </O>
      <O nhan="Lãi mỗi tháng (%)">
        <TextInput
          style={styles.input}
          inputMode="decimal"
          value={laiText}
          placeholder="Chưa rõ, quảng cáo không ghi"
          placeholderTextColor={mau.phu}
          onChangeText={(t) => {
            setLaiText(t);
            setMoiThangText('');
            const r = docPhanTram(t);
            sua({ interestRate: r, interestBasis: r === 0 ? 'none' : uuDai.interestBasis === 'none' ? 'flat' : uuDai.interestBasis });
          }}
        />
        {uuDai.interestRate === null && <Text style={styles.loi}>{CHUA_RO_LAI}. Nhập lãi mỗi tháng, hoặc số tiền trả mỗi tháng ở ô dưới.</Text>}
      </O>
      <O nhan="Hoặc: số tiền trả mỗi tháng (đồng), app tự tính lãi">
        <TextInput
          style={styles.input}
          inputMode="numeric"
          value={moiThangText}
          placeholder="ví dụ 520.000"
          onChangeText={(t) => {
            setMoiThangText(t);
            const m = docSoHoacNull(t);
            if (m === null || !(uuDai.price > 0) || !(uuDai.months > 0)) return;
            const r = lai_tu_tien_thang(uuDai.price, uuDai.months, m, uuDai.monthlyFee ?? 0);
            setLaiText(formatSo(r * 100, 2).replace(/,00$/, ''));
            sua({ interestRate: r, interestBasis: r === 0 ? 'none' : 'flat' });
          }}
        />
      </O>
      {(uuDai.interestRate ?? 0) > 0 && (
        <O nhan="Cách tính lãi">
          <View style={styles.chips}>
            {(['flat', 'reducing'] as const).map((c) => (
              <Pressable
                key={c}
                style={[styles.chip, uuDai.interestBasis === c && styles.chipOn]}
                onPress={() => sua({ interestBasis: c })}
              >
                <Text style={[styles.chipText, uuDai.interestBasis === c && styles.chipTextOn]}>{NHAN_CACH_TINH[c]}</Text>
              </Pressable>
            ))}
          </View>
        </O>
      )}
      <O nhan="Phí mỗi tháng (đồng)">
        <TextInput
          style={styles.input}
          inputMode="numeric"
          value={uuDai.monthlyFee === null ? '' : formatSoTien(uuDai.monthlyFee)}
          placeholder="Chưa rõ"
          onChangeText={(t) => sua({ monthlyFee: docSoHoacNull(t) })}
        />
      </O>
      <O nhan="Phí trả trước (đồng)">
        <TextInput
          style={styles.input}
          inputMode="numeric"
          value={uuDai.upfrontFee === null ? '' : formatSoTien(uuDai.upfrontFee)}
          placeholder="Chưa rõ"
          onChangeText={(t) => sua({ upfrontFee: docSoHoacNull(t) })}
        />
      </O>
      {uuDai.promises.length > 0 && (
        <Text style={styles.muted}>Lời hứa trong quảng cáo: {uuDai.promises.map((p) => `“${p}”`).join(', ')}</Text>
      )}
      {monthlyStated > 0 && (
        <Text style={styles.muted}>Quảng cáo ghi trả mỗi tháng: {formatVND(monthlyStated)}</Text>
      )}
      {loiNhap && <Text style={styles.loi}>{loiNhap}</Text>}
      <Pressable style={[styles.btnChinh, styles.mt12, !!loiNhap && styles.disabled]} disabled={!!loiNhap} onPress={onXacNhan}>
        <Text style={styles.btnChinhText}>Đúng rồi, tính giúp mình</Text>
      </Pressable>
    </View>
  );
}

function O({ nhan, children }: { nhan: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.o}>
      <Text style={styles.nhan}>{nhan}</Text>
      {children}
    </View>
  );
}

// ---------- Kết quả, giải thích, hành động ----------

function KetQua({
  hoSo,
  uuDai,
  dauHieu,
  nguon,
  ghiChuNguon,
  onMoOps,
  onSua,
  onNhapNhanh,
}: {
  hoSo: HoSo;
  uuDai: UuDai;
  dauHieu: DauHieu[];
  nguon: string;
  ghiChuNguon: string | null;
  onMoOps?: () => void;
  onSua: () => void;
  onNhapNhanh: (thieu: PhanThieu[]) => void;
}) {
  const styles = useStyles();
  const { mau } = useGiaoDien();
  const pt = useMemo(() => phan_tich(hoSo, uuDai), [hoSo, uuDai]);
  const v = pt.ketQua.verdict;
  // Thiếu thu nhập hoặc chi sinh hoạt: chỉ hiện lãi thật và dấu hiệu, không kết luận theo dòng tiền.
  const thieu = phan_thieu(hoSo);
  const duDuLieu = thieu.length === 0;
  const baoDong = useMemo(() => (duDuLieu ? thang_bao_dong(hoSo, pt) : []), [duDuLieu, hoSo, pt]);

  // Đếm ẩn danh cho trang /ops: mỗi ưu đãi đã xác nhận chỉ ghi một lần; lỗi mạng thì bỏ qua.
  const daGhi = useRef<string | null>(null);
  useEffect(() => {
    const khoa = JSON.stringify(uuDai);
    if (baoDong.length === 0 || daGhi.current === khoa) return;
    daGhi.current = khoa;
    ghi_bao_dong(baoDong.length, baoDong[0].thang).catch(() => {});
  }, [baoDong, uuDai]);

  return (
    <>
      {baoDong.length > 0 && (
        <View style={[styles.card, styles.baoDong]}>
          <Text style={styles.baoDongTitle}>
            ⛈️ Sức khỏe tài chính xuống mức Báo động ở {baoDong.map((b) => thang_that(b.thang)).join(', ')} nếu mua theo ưu đãi này
          </Text>
          {baoDong.map((b) => (
            <Text key={b.thang} style={styles.baoDongText}>
              • {cau_bao_dong(b, uuDai.product)}
            </Text>
          ))}
          <Text style={styles.muted}>{GHI_CHU_CHI_SO}</Text>
        </View>
      )}
      <DanhSachDauHieu dauHieu={dauHieu} />

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>{uuDai.product || 'Ưu đãi'}</Text>
          <Pressable onPress={onSua}>
            <Text style={styles.link}>Sửa số</Text>
          </Pressable>
        </View>
        <Text style={styles.muted}>Lãi thật theo năm</Text>
        <Text style={styles.soLon}>khoảng {Math.round(pt.laiNam * 100)}%/năm</Text>
        {duDuLieu && <Text style={[styles.verdict, mauMuc(mau, MAU_KET_LUAN[v])]}>{NHAN_KET_LUAN[v]}</Text>}
        <Dong nhan="Trả mỗi tháng" giaTri={formatVND(pt.moiThang)} />
        <Dong nhan="Tốn thêm so với giá" giaTri={formatVND(pt.tonThem)} />
        <HaiNhan dauHieu={dauHieu} laiNam={pt.laiNam} ghiChuNguon={ghiChuNguon} />
        {uuDai.promises.length > 0 && <Text style={styles.muted}>Quảng cáo hứa: {uuDai.promises.join(', ')}</Text>}

        {duDuLieu ? (
          <>
            <Text style={[styles.sectionTitle, styles.mt12]}>Dòng tiền 12 tháng nếu mua theo ưu đãi này</Text>
            <View style={[styles.tr, styles.thead]}>
              <Text style={[styles.th, styles.colThang]}>Tháng</Text>
              <Text style={[styles.th, styles.colTien]}>Còn lại cuối tháng, thường – xấu (đ)</Text>
              <Text style={[styles.th, styles.colMood]}>Sức khỏe tài chính</Text>
            </View>
            {pt.ketQua.balances.map((b, i) => {
              const tt = pt.tamTrang[i];
              const muc = TAM_TRANG[tt.muc];
              const xau = pt.ketQua.balancesXau[i];
              return (
                <View key={i} style={[styles.tr, styles.rowLine]}>
                  <Text style={[styles.td, styles.colThang, styles.bold]}>{thang_that(i + 1)}</Text>
                  <View style={styles.colTien}>
                    <Text style={[styles.td, styles.num, b < 0 && styles.neg]}>
                      {formatSoDu(b, i === 0 ? hoSo.soDuDau : pt.ketQua.balances[i - 1])}
                    </Text>
                    <Text style={[styles.muted, styles.num, xau < 0 && styles.neg]}>
                      xấu: {formatSoDu(xau, i === 0 ? hoSo.soDuDau : pt.ketQua.balancesXau[i - 1])}
                    </Text>
                  </View>
                  <Text style={[styles.td, styles.colMood]}>
                    {muc.emoji} {muc.nhan}{' '}
                    <Text style={styles.muted}>({tt.thieuThang > 0 ? `thiếu ${formatSoTien(tt.thieuThang)} đ/tháng` : formatSo(tt.chiSo)})</Text>
                  </Text>
                </View>
              );
            })}
            <Text style={styles.muted}>{GHI_CHU_BIEN_AN_TOAN} Vừa sức chỉ khi trường hợp xấu không tháng nào âm. {GHI_CHU_DU_BAO_XA}
            </Text>
          </>
        ) : (
          <View style={[styles.goiYTrong, styles.moiNhap]}>
            <Text style={styles.goiYTrongText}>
              Chưa kết luận Vừa sức / Căng / Vượt sức vì app chưa có {thieu.map((t) => NHAN_PHAN_THIEU[t]).join(' và ')} của bạn.
            </Text>
            <Pressable style={styles.nutMoiNhap} onPress={() => onNhapNhanh(thieu)}>
              <Text style={styles.nutMoiNhapText}>Nhập nhanh {thieu.map((t) => NHAN_PHAN_THIEU[t]).join(' và ')}</Text>
            </Pressable>
          </View>
        )}
        <Text style={styles.muted}>{GHI_CHU_THAM_KHAO}</Text>
      </View>

      <GiaiThich uuDai={uuDai} pt={pt} dauHieu={dauHieu} duDuLieu={duDuLieu} soDuDau={hoSo.soDuDau} />
      {duDuLieu && <TheDongY hoSo={hoSo} uuDai={uuDai} pt={pt} />}
      <TheChiaSe nguon={nguon} dauHieu={dauHieu} laiNam={pt.laiNam} onMoOps={onMoOps} />
    </>
  );
}

function DanhSachDauHieu({ dauHieu }: { dauHieu: DauHieu[] }) {
  const styles = useStyles();
  if (!dauHieu.length) return null;
  return (
    <View style={[styles.card, styles.canhBao]}>
      <Text style={styles.canhBaoTitle}>⚠️ Dấu hiệu lừa đảo cần chú ý</Text>
      {dauHieu.map((d, i) => (
        <Text key={i} style={styles.canhBaoText}>
          • {NHAN_DAU_HIEU[d.kind]}: {d.detail}
        </Text>
      ))}
      <Text style={styles.muted}>Đây chỉ là gợi ý. Không chuyển tiền trước, không đưa OTP hay mật khẩu cho ai.</Text>
    </View>
  );
}

function Dong({ nhan, giaTri, dam }: { nhan: string; giaTri: string; dam?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.rowBetween}>
      <Text style={styles.td}>{nhan}</Text>
      <Text style={[styles.td, dam && styles.bold]}>{giaTri}</Text>
    </View>
  );
}

/** Số liệu code đã tính, gửi cho AI để giải thích (AI không được tự tính thêm). */
const MAU_MUC: Record<MucRuiRo | MucChiPhiVay, MucMau> = { thap: 'thu', trung_binh: 'vang', cao: 'chi' };

/** Hai nhãn riêng: Nguy cơ lừa đảo (dấu hiệu, như trước) và Chi phí vay (lãi năm thật, ngưỡng do đội đặt). */
function HaiNhan({ dauHieu, laiNam, ghiChuNguon }: { dauHieu: DauHieu[]; laiNam: number | null; ghiChuNguon?: string | null }) {
  const styles = useStyles();
  const { mau } = useGiaoDien();
  const n = hai_nhan(dauHieu.map((d) => d.kind), laiNam);
  return (
    <View style={styles.mt12}>
      <View style={styles.haiNhan}>
        <View style={styles.nhanO}>
          <Text style={styles.nhanTieuDe}>Nguy cơ lừa đảo</Text>
          <Text style={[styles.nhanGiaTri, mauMuc(mau, MAU_MUC[n.luaDao.muc])]}>{n.luaDao.nhan}</Text>
          <Text style={styles.nhanChu}>
            Theo dấu hiệu: đòi phí trước, hỏi OTP/mật khẩu, giả danh ngân hàng, link lạ, lãi bất thường (điểm {n.luaDao.diem}).
          </Text>
        </View>
        <View style={styles.nhanO}>
          <Text style={styles.nhanTieuDe}>Chi phí vay</Text>
          {n.chiPhi ? (
            <Text style={[styles.nhanGiaTri, mauMuc(mau, MAU_MUC[n.chiPhi.muc])]}>{n.chiPhi.nhan}</Text>
          ) : (
            <Text style={[styles.nhanGiaTri, styles.nhanXam]}>Chưa rõ</Text>
          )}
          <Text style={styles.nhanChu}>{n.chiPhi ? `Lãi năm thật khoảng ${n.chiPhi.phanTram}%.` : `${CHUA_RO_LAI} nên chưa tính được lãi năm thật.`}</Text>
        </View>
      </View>
      {n.luaDao.loiNhac && <Text style={styles.nhacGiayPhep}>ℹ️ {n.luaDao.loiNhac}</Text>}
      {ghiChuNguon && <Text style={styles.nhacGiayPhep}>ℹ️ {ghiChuNguon}</Text>}
      <Text style={styles.muted}>{GHI_CHU_CHI_PHI_VAY}</Text>
    </View>
  );
}

function facts(uuDai: UuDai, pt: PhanTich, dauHieu: DauHieu[], duDuLieu: boolean, soDuDau: number) {
  // Chưa có thu nhập / chi sinh hoạt: không gửi kết luận và dòng tiền (AI chỉ giải thích lãi, phí, dấu hiệu).
  if (!duDuLieu) {
    const nhan = hai_nhan(dauHieu.map((d) => d.kind), pt.laiNam);
    return {
      product: uuDai.product,
      price: uuDai.price,
      months: uuDai.months,
      promises: uuDai.promises,
      monthlyFee: uuDai.monthlyFee,
      upfrontFee: uuDai.upfrontFee,
      monthlyPayment: Math.round(pt.moiThang),
      totalPaid: Math.round(pt.tongTra),
      extraCost: Math.round(pt.tonThem),
      realYearlyRatePercent: Math.round(pt.laiNam * 100),
      redFlags: dauHieu.map((d) => d.detail),
      scamRiskLabel: nhan.luaDao.nhan,
      licenseReminder: nhan.luaDao.loiNhac,
      borrowingCostLabel: nhan.chiPhi?.nhan ?? null,
      verdictLabel: null,
      missingForVerdict: 'thu nhập hoặc chi sinh hoạt',
    };
  }
  return {
    product: uuDai.product,
    price: uuDai.price,
    months: uuDai.months,
    promises: uuDai.promises,
    statedInterestPercentPerMonth: Math.round(uuDai.interestRate * 10000) / 100,
    interestBasis: NHAN_CACH_TINH[uuDai.interestBasis],
    monthlyFee: uuDai.monthlyFee,
    upfrontFee: uuDai.upfrontFee,
    monthlyPayment: Math.round(pt.moiThang),
    totalPaid: Math.round(pt.tongTra),
    extraCost: Math.round(pt.tonThem),
    realYearlyRatePercent: Math.round(pt.laiNam * 100),
    verdictLabel: NHAN_KET_LUAN[pt.ketQua.verdict],
    ...cac_thang_xau(pt.ketQua.balances, pt.tamTrang.map((t) => t.muc), soDuDau),
    worstCaseNote: GHI_CHU_BIEN_AN_TOAN,
    forecastNote: GHI_CHU_DU_BAO_XA,
    // Số dư đã định dạng: âm thì "Thiếu X (cộng dồn Y)", để AI không chép số âm.
    months12: pt.ketQua.balances.map((b, i) => ({
      month: thang_that(i + 1),
      balanceEnd: formatCacSoDu(pt.ketQua.balances, soDuDau)[i],
      balanceEndWorstCase: formatCacSoDu(pt.ketQua.balancesXau, soDuDau)[i],
      mood: TAM_TRANG[pt.tamTrang[i].muc].nhan,
    })),
    waitAndPayCash: pt.choMua
      ? {
          buyAtEndOfMonth: thang_that(pt.choMua.thangMua),
          verdictLabel: NHAN_KET_LUAN[pt.choMua.verdict],
          balancesAfter: formatCacSoDu(pt.choMua.balances, soDuDau),
        }
      : null,
    redFlags: dauHieu.map((d) => d.detail),
    scamRiskLabel: hai_nhan(dauHieu.map((d) => d.kind), pt.laiNam).luaDao.nhan,
    licenseReminder: hai_nhan(dauHieu.map((d) => d.kind), pt.laiNam).luaDao.loiNhac,
    borrowingCostLabel: hai_nhan(dauHieu.map((d) => d.kind), pt.laiNam).chiPhi?.nhan ?? null,
  };
}

function GiaiThich({ uuDai, pt, dauHieu, duDuLieu, soDuDau }: { uuDai: UuDai; pt: PhanTich; dauHieu: DauHieu[]; duDuLieu: boolean; soDuDau: number }) {
  const styles = useStyles();
  const { mau } = useGiaoDien();
  const [kq, setKq] = useState<{ explanation: string; alternatives: string[] } | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const khoa = JSON.stringify(facts(uuDai, pt, dauHieu, duDuLieu, soDuDau));
  const [daGoi, setDaGoi] = useState<string | null>(null);

  const goi = async () => {
    setDaGoi(khoa);
    setDang(true);
    setLoi(null);
    try {
      setKq(await giai_thich(JSON.parse(khoa)));
    } catch (e) {
      setLoi((e as Error).message);
    } finally {
      setDang(false);
    }
  };
  if (daGoi !== khoa && !dang) void goi();

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>🤖 Trợ lý giải thích</Text>
      {dang && <ActivityIndicator color={mau.hong} />}
      {loi && (
        <>
          <Text style={styles.loi}>{loi}</Text>
          <Pressable onPress={goi}>
            <Text style={styles.link}>Thử lại</Text>
          </Pressable>
        </>
      )}
      {kq && <Text style={styles.ai}>{kq.explanation}</Text>}
      <Text style={[styles.nhan, styles.mt12]}>Cách khác</Text>
      {pt.choMua && (
        <Text style={styles.td}>
          • Chờ mua bằng tiền mặt cuối T{pt.choMua.thangMua}: {NHAN_KET_LUAN[pt.choMua.verdict]}, không tốn{' '}
          {formatVND(pt.tonThem)} lãi và phí.
        </Text>
      )}
      {kq?.alternatives.map((a, i) => (
        <Text key={i} style={styles.td}>
          • {a}
        </Text>
      ))}
    </View>
  );
}

function TheDongY({ hoSo, uuDai, pt }: { hoSo: HoSo; uuDai: UuDai; pt: PhanTich }) {
  const styles = useStyles();
  const { mau } = useGiaoDien();
  const [ngayText, setNgayText] = useState('');
  const [trangThai, setTrangThai] = useState<'cho' | 'dang' | 'xong'>('cho');
  const [loi, setLoi] = useState<string | null>(null);
  const [soNhac, setSoNhac] = useState(0);

  const ngay = Number(ngayText);
  const ngayHopLe = Number.isInteger(ngay) && ngay >= 1 && ngay <= 31;
  const hd = useMemo(
    () => de_xuat_hanh_dong(hoSo, uuDai, pt, new Date(), ngayHopLe ? ngay : null),
    [hoSo, uuDai, pt, ngayHopLe, ngay],
  );
  const coGi = hd.plan !== null || hd.reminders.length > 0;

  const bam = async () => {
    setTrangThai('dang');
    setLoi(null);
    try {
      const kq = await dong_y(hd);
      setSoNhac(kq.reminders.length);
      setTrangThai('xong');
    } catch (e) {
      setLoi((e as Error).message);
      setTrangThai('cho');
    }
  };

  if (trangThai === 'xong') {
    return (
      <View style={[styles.card, styles.xong]}>
        <Text style={styles.sectionTitle}>✅ Đã lưu</Text>
        <Text style={styles.td}>
          {hd.plan ? 'Đã tạo kế hoạch để dành và ' : 'Đã tạo '}
          {soNhac} lịch nhắc.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>
        {hd.type === 'saving_plan' ? 'Đề xuất: kế hoạch để dành' : 'Đề xuất: lịch nhắc trả góp'}
      </Text>
      {hd.plan && (
        <>
          <Text style={styles.td}>
            {hd.plan.goal}: {formatVND(hd.plan.target_amount)}, mua cuối T{hd.plan.buy_month}.
          </Text>
          <Text style={styles.muted}>
            Để dành:{' '}
            {hd.plan.monthly_saving.map((s, i) => `${thang_that(i + 1)}: ${formatSoTien(s)}`).join(' · ')}
          </Text>
        </>
      )}
      <O nhan="Ngày trả nợ hằng tháng (để tạo nhắc hạn nợ)">
        <TextInput
          style={styles.input}
          inputMode="numeric"
          placeholder="Ví dụ 5"
          placeholderTextColor={mau.phu}
          value={ngayText}
          onChangeText={(t) => setNgayText(t.replace(/\D/g, '').slice(0, 2))}
        />
      </O>
      {!ngayHopLe && <Text style={styles.muted}>Chưa nhập ngày thì chưa tạo nhắc hạn nợ.</Text>}
      {hd.reminders.length > 0 && (
        <View style={styles.mt8}>
          {hd.reminders.map((r, i) => (
            <Text key={i} style={styles.nhac}>
              {r.due_date.split('-').reverse().join('/')} · {r.title}
            </Text>
          ))}
        </View>
      )}
      <Text style={[styles.muted, styles.mt8]}>App chỉ lưu khi bạn bấm Đồng ý.</Text>
      {loi && <Text style={styles.loi}>{loi}</Text>}
      <Pressable
        style={[styles.btnChinh, styles.mt12, (!coGi || trangThai === 'dang') && styles.disabled]}
        disabled={!coGi || trangThai === 'dang'}
        onPress={bam}
      >
        {trangThai === 'dang' ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnChinhText}>Đồng ý</Text>}
      </Pressable>
    </View>
  );
}

const useStyles = taoStyles((m: Mau, k) =>
  StyleSheet.create({
    goiYTrong: { backgroundColor: m.hongNhat },
    goiYTrongText: { ...k.td, fontSize: 14, lineHeight: 20, color: m.hongChu },
    moiNhap: { marginTop: 12, borderRadius: 16, padding: 14 },
    nutMoiNhap: { ...k.nutChinhNho, marginTop: 10 },
    nutMoiNhapText: { ...k.nutChinhText, fontSize: 15 },
    haiNhan: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
    nhanO: { flex: 1, minWidth: 150, backgroundColor: m.fill, borderRadius: 16, padding: 12 },
    nhanTieuDe: { ...k.muted, fontSize: 12, fontWeight: '700' },
    nhanGiaTri: { alignSelf: 'flex-start', fontWeight: '700', fontSize: 15, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, overflow: 'hidden', marginTop: 6 },
    nhanXam: { backgroundColor: m.fill, color: m.phu },
    nhacGiayPhep: { ...k.td, fontSize: 14, marginTop: 8, lineHeight: 20 },
    nhanChu: { ...k.muted, fontSize: 12, marginTop: 6, lineHeight: 17 },
    baoDong: { backgroundColor: m.hongNhat },
    baoDongTitle: { ...FONT_TIEU_DE, fontSize: 17, lineHeight: 23, fontWeight: '700', color: m.hongChu, marginBottom: 6 },
    baoDongText: { ...k.td, marginBottom: 4 },
    flex1: { flex: 1 },
    page: { padding: 16, paddingBottom: 48 },
    card: k.the,
    cardTitle: { ...k.tieuDe, marginBottom: 4 },
    sectionTitle: { ...k.tieuDe, flexShrink: 1 },
    soLon: { ...k.soLon, marginBottom: 10 },
    input: k.input,
    multiline: { minHeight: 104, textAlignVertical: 'top' },
    upload: { marginTop: 12, minHeight: 112, padding: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: m.hong, borderRadius: 20, backgroundColor: m.hongNhat, alignItems: 'stretch', justifyContent: 'center' },
    uploadKeo: { backgroundColor: m.hongDam },
    giua: { alignItems: 'center' },
    uploadIcon: { fontSize: 30, lineHeight: 36 },
    uploadTitle: { ...FONT_TIEU_DE, fontSize: 17, lineHeight: 24, fontWeight: '700', color: m.hongChu },
    uploadSub: { ...k.muted, textAlign: 'auto' },
    nutBo: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    viDu: { alignSelf: 'center', paddingVertical: 10 },
    row: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, gap: 8 },
    btnChinh: k.nutChinh,
    btnChinhText: k.nutChinhText,
    disabled: k.tat,
    link: k.link,
    loi: { ...k.loi, marginTop: 10 },
    ai: { ...k.td, fontSize: 16, lineHeight: 23 },
    anhRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    anh: { width: 64, height: 64, borderRadius: 14, backgroundColor: m.fill },
    o: { marginBottom: 12 },
    nhan: { ...k.muted, marginBottom: 6 },
    chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    chip: k.chip,
    chipOn: k.chipOn,
    chipText: k.chipText,
    chipTextOn: k.chipTextOn,
    muted: { ...k.muted, marginTop: 4 },
    mb12: { marginBottom: 12 },
    verdict: { alignSelf: 'flex-start', fontWeight: '700', fontSize: 16, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10, overflow: 'hidden', marginBottom: 8 },
    canhBao: { backgroundColor: m.hongNhat },
    canhBaoTitle: { ...FONT_TIEU_DE, fontSize: 17, lineHeight: 23, fontWeight: '700', color: m.hongChu, marginBottom: 6 },
    canhBaoText: { ...k.td, marginBottom: 4 },
    xong: { backgroundColor: m.thuNhat },
    tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 6 },
    thead: { borderBottomWidth: 1, borderBottomColor: m.vach, paddingTop: 0 },
    rowLine: k.vach,
    th: { ...k.muted, fontSize: 12, fontWeight: '600' },
    td: k.td,
    num: { textAlign: 'right', fontVariant: ['tabular-nums'] },
    bold: { fontWeight: '700' },
    neg: { color: m.chi },
    colThang: { width: 72 },
    colTien: { flex: 1, textAlign: 'right' },
    colMood: { width: 130, paddingLeft: 6 },
    nhac: { ...k.td, fontSize: 14, marginBottom: 2 },
    mt8: { marginTop: 8 },
    mt12: { marginTop: 12 },
  }),
);
