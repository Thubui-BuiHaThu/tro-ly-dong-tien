import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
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
import type { PhanThieu } from './src/tinh_toan';
import { useHoSo } from './src/useHoSo';

type Tab = 'soi' | 'chat' | 'tong_quan';
const TABS: { id: Tab; nhan: string }[] = [
  { id: 'soi', nhan: 'Soi ưu đãi' },
  { id: 'chat', nhan: 'Trò chuyện' },
  { id: 'tong_quan', nhan: 'Tổng quan' },
];

export default function App() {
  const [trang, diToi] = useTrang();
  const [tab, setTab] = useState<Tab>('soi');
  const { trangThai, hoSo, hoSoGoc, tinh, coBangChiNgay, soKhoan, loi, taiLai, thayDoi } = useHoSo();
  // Luồng khởi đầu 3 bước: mở ngay sau khi bấm Bắt đầu (đủ 3 bước), hoặc từ nút nhập nhanh (chỉ phần còn thiếu).
  const [khoiDau, setKhoiDau] = useState<{ chiHoi?: PhanThieu[] } | null>(null);
  const moNhapNhanh = (thieu: PhanThieu[]) => setKhoiDau({ chiHoi: thieu });

  if (trang === 'ops' || trang === 'developers') {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe}>
          <StatusBar style="dark" />
          {trang === 'ops' ? <BangCanhBao onVe={() => diToi('app')} /> : <TrangNhaPhatTrien onVe={() => diToi('app')} />}
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (trangThai !== 'san_sang') {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe}>
          <StatusBar style="dark" />
          {trangThai === 'dang_tai' ? (
            <ActivityIndicator style={styles.flex1} size="large" />
          ) : (
            <ManDau
              onVao={() => {
                setKhoiDau({});
                taiLai();
              }}
              onMoOps={() => diToi('ops')} onMoDev={() => diToi('developers')} loiTai={trangThai === 'loi' ? loi : null} />
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (khoiDau) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe}>
          <StatusBar style="dark" />
          <KhoiDau
            chiHoi={khoiDau.chiHoi}
            onXong={() => {
              setKhoiDau(null);
              setTab('tong_quan');
              taiLai();
            }}
            onBoQua={() => setKhoiDau(null)}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Text style={styles.appName}>MeMe FinGuard</Text>
          <View style={styles.tabs}>
            {TABS.map((t) => (
              <Pressable key={t.id} onPress={() => setTab(t.id)} style={[styles.tab, tab === t.id && styles.tabOn]}>
                <Text style={[styles.tabText, tab === t.id && styles.tabTextOn]}>{t.nhan}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        {/* Giữ cả hai màn để không mất dữ liệu đang nhập khi đổi tab. */}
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
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f4f6f8' },
  flex1: { flex: 1 },
  hidden: { display: 'none' },
  header: { paddingHorizontal: 16, paddingTop: 12 },
  appName: { fontSize: 24, fontWeight: '700', color: '#111' },
  tabs: { flexDirection: 'row', backgroundColor: '#e5e7eb', borderRadius: 10, padding: 3, marginTop: 10 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  tabOn: { backgroundColor: '#fff' },
  tabText: { fontWeight: '600', color: '#6b7280' },
  tabTextOn: { color: '#111' },
});
