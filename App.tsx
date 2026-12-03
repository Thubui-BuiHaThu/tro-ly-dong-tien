import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { BangCanhBao } from './src/components/BangCanhBao';
import { KhoiDau } from './src/components/KhoiDau';
import { ManDau } from './src/components/ManDau';
import { QuanLyDuLieu } from './src/components/QuanLyDuLieu';
import { SoiUuDai } from './src/components/SoiUuDai';
import { TongQuan } from './src/components/TongQuan';
import { TrangNhaPhatTrien } from './src/components/TrangNhaPhatTrien';
import { TroChuyen } from './src/components/TroChuyen';
import { useTrang } from './src/duong_dan';
import { FONT_TIEU_DE, GiaoDienProvider, kinh, taoStyles, useGiaoDien } from './src/giao_dien';
import type { PhanThieu } from './src/tinh_toan';
import { useHoSo } from './src/useHoSo';

type Tab = 'soi' | 'chat' | 'tong_quan';
const TABS: { id: Tab; nhan: string; bieuTuong: string }[] = [
  { id: 'soi', nhan: 'An toàn trả góp', bieuTuong: '🛡️' },
  { id: 'chat', nhan: 'Trò chuyện', bieuTuong: '💬' },
  { id: 'tong_quan', nhan: 'Thống kê', bieuTuong: '📊' },
];
/** Từ bề rộng này trở lên: thanh bên trái; hẹp hơn: thanh tab nổi ở đáy. */
const RONG_THANH_BEN = 860;

export default function App() {
  return (
    <SafeAreaProvider>
      <GiaoDienProvider>
        <ManHinh />
      </GiaoDienProvider>
    </SafeAreaProvider>
  );
}

/** Nền be + thanh trạng thái theo sáng / tối. */
function Khung({ children, canDuoi = true }: { children: ReactNode; canDuoi?: boolean }) {
  const styles = useStyles();
  const { mau } = useGiaoDien();
  return (
    <SafeAreaView style={styles.safe} edges={canDuoi ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}>
      <StatusBar style={mau.toi ? 'light' : 'dark'} />
      {children}
    </SafeAreaView>
  );
}

function NutGiaoDien() {
  const styles = useStyles();
  const { doiGiaoDien } = useGiaoDien();
  return (
    <Pressable style={styles.mode} onPress={doiGiaoDien} aria-label="Đổi giao diện sáng/tối" role="button">
      <Text style={styles.modeText}>🌓</Text>
    </Pressable>
  );
}

function ManHinh() {
  const styles = useStyles();
  const { mau } = useGiaoDien();
  const { width } = useWindowDimensions();
  const rong = width >= RONG_THANH_BEN;
  const [trang, diToi] = useTrang();
  const [tab, setTab] = useState<Tab>('soi');
  const { trangThai, hoSo, hoSoGoc, tinh, coBangChiNgay, soKhoan, loi, taiLai, thayDoi } = useHoSo();
  // Luồng khởi đầu 3 bước: mở ngay sau khi bấm Bắt đầu (đủ 3 bước), hoặc từ nút nhập nhanh (chỉ phần còn thiếu).
  const [khoiDau, setKhoiDau] = useState<{ chiHoi?: PhanThieu[] } | null>(null);
  const moNhapNhanh = (thieu: PhanThieu[]) => setKhoiDau({ chiHoi: thieu });

  if (trang === 'ops' || trang === 'developers') {
    return (
      <Khung>
        <View style={styles.goc}>
          <NutGiaoDien />
        </View>
        {trang === 'ops' ? <BangCanhBao onVe={() => diToi('app')} /> : <TrangNhaPhatTrien onVe={() => diToi('app')} />}
      </Khung>
    );
  }

  if (trangThai !== 'san_sang') {
    return (
      <Khung>
        <View style={styles.goc}>
          <NutGiaoDien />
        </View>
        {trangThai === 'dang_tai' ? (
          <ActivityIndicator style={styles.flex1} size="large" color={mau.hong} />
        ) : (
          <ManDau
            onVao={() => {
              setKhoiDau({});
              taiLai();
            }}
            onMoOps={() => diToi('ops')}
            onMoDev={() => diToi('developers')}
            loiTai={trangThai === 'loi' ? loi : null}
          />
        )}
      </Khung>
    );
  }

  if (khoiDau) {
    return (
      <Khung>
        <KhoiDau
          chiHoi={khoiDau.chiHoi}
          onXong={() => {
            setKhoiDau(null);
            setTab('tong_quan');
            taiLai();
          }}
          onBoQua={() => setKhoiDau(null)}
        />
      </Khung>
    );
  }

  const nutTab = (t: (typeof TABS)[number], kieu: 'ben' | 'day') => {
    const on = tab === t.id;
    return (
      <Pressable
        key={t.id}
        role="tab"
        aria-selected={on}
        onPress={() => setTab(t.id)}
        // hovered chỉ có trên web (react-native-web).
        style={(st) => [kieu === 'ben' ? styles.benNut : styles.dayNut, (st as { hovered?: boolean }).hovered && !on && styles.hover, on && styles.nutOn]}
      >
        <Text style={kieu === 'ben' ? styles.benIcon : styles.dayIcon}>{t.bieuTuong}</Text>
        <Text style={[kieu === 'ben' ? styles.benText : styles.dayText, on && styles.nutOnText]}>{t.nhan}</Text>
      </Pressable>
    );
  };

  return (
    <Khung canDuoi={rong}>
      <View style={styles.ngang}>
        {rong && (
          <View style={styles.ben} role="tablist">
            <View style={styles.logo}>
              <View style={styles.logoO}>
                <Text style={styles.logoIcon}>🛡</Text>
              </View>
              <Text style={styles.logoText}>MeMe FinGuard</Text>
            </View>
            {TABS.map((t) => nutTab(t, 'ben'))}
          </View>
        )}
        <View style={[styles.wrap, rong && styles.wrapRong]}>
          <View style={styles.in}>
            <View style={styles.header}>
              <Text style={styles.h1}>{TABS.find((t) => t.id === tab)?.nhan}</Text>
              <NutGiaoDien />
            </View>
            {/* Giữ cả ba màn để không mất dữ liệu đang nhập khi đổi tab. */}
            <View style={[styles.flex1, tab !== 'soi' && styles.hidden]}>
              <SoiUuDai hoSo={hoSo} onMoOps={() => diToi('ops')} onNhapNhanh={moNhapNhanh} />
            </View>
            <View style={[styles.flex1, tab !== 'chat' && styles.hidden]}>
              <TroChuyen hoSo={hoSo} hoSoGoc={hoSoGoc} onDaLuu={taiLai} onThayDoi={thayDoi} />
            </View>
            <View style={[styles.flex1, tab !== 'tong_quan' && styles.hidden]}>
              <TongQuan
                hoSo={hoSo}
                hoSoGoc={hoSoGoc}
                tinh={tinh}
                coBangChiNgay={coBangChiNgay}
                ten={`bạn (${soKhoan} khoản)`}
                onNhapNhanh={moNhapNhanh}
                onThayDoi={thayDoi}
              >
                <QuanLyDuLieu
                  hoSo={hoSoGoc}
                  onDaReset={taiLai}
                  onDaXoa={() => {
                    setTab('soi');
                    taiLai();
                  }}
                />
              </TongQuan>
            </View>
          </View>
        </View>
      </View>
      {!rong && (
        <SafeAreaView edges={['bottom']} style={styles.dayKhung}>
          <View style={styles.day} role="tablist">
            {TABS.map((t) => nutTab(t, 'day'))}
          </View>
        </SafeAreaView>
      )}
    </Khung>
  );
}

const useStyles = taoStyles((m) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: Platform.OS === 'web' ? 'transparent' : m.be },
    flex1: { flex: 1 },
    hidden: { display: 'none' },
    goc: { position: 'absolute', top: 12, right: 16, zIndex: 10 },
    ngang: { flex: 1, flexDirection: 'row' },
    // Thanh bên (màn rộng)
    ben: { ...kinh(m), width: 248, margin: 16, borderRadius: 24, paddingVertical: 20, paddingHorizontal: 12, gap: 4 },
    logo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4, paddingHorizontal: 12, paddingBottom: 20 },
    logoO: { width: 34, height: 34, borderRadius: 11, backgroundColor: m.hong, alignItems: 'center', justifyContent: 'center' },
    logoIcon: { color: '#fff', fontSize: 17 },
    logoText: { ...FONT_TIEU_DE, fontSize: 20, fontWeight: '700', color: m.hongChu },
    benNut: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 12, borderRadius: 12 },
    benIcon: { fontSize: 17 },
    benText: { ...FONT_TIEU_DE, fontSize: 17, lineHeight: 22, fontWeight: '600', color: m.chu },
    hover: { backgroundColor: m.fill },
    nutOn: { backgroundColor: m.hongNhat },
    nutOnText: { color: m.hongChu },
    // Nội dung
    wrap: { flex: 1, minWidth: 0, paddingTop: 8 },
    wrapRong: { paddingTop: 16, paddingRight: 24, paddingLeft: 8 },
    in: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, paddingHorizontal: 20, paddingBottom: 8 },
    h1: { ...FONT_TIEU_DE, flex: 1, fontSize: 34, lineHeight: 42, fontWeight: '800', color: m.hongChu },
    mode: { ...kinh(m), minWidth: 44, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    modeText: { fontSize: 18 },
    // Thanh tab nổi (màn hẹp)
    dayKhung: { paddingHorizontal: 12, paddingBottom: 12, paddingTop: 4 },
    day: { ...kinh(m), flexDirection: 'row', borderRadius: 28, padding: 4 },
    dayNut: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 22 },
    dayIcon: { fontSize: 22, lineHeight: 26 },
    dayText: { ...FONT_TIEU_DE, fontSize: 11, lineHeight: 13, fontWeight: '600', color: m.phu, textAlign: 'center' },
  }),
);
