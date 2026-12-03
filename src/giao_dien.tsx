// Giao diện chung theo bản demo docs/meme-finguard-demo.html: nền be, điểm nhấn hồng, thẻ kính mờ, chữ tiêu đề Baloo 2, sáng / tối.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, type TextStyle, type ViewStyle, useColorScheme } from 'react-native';

export type Mau = {
  toi: boolean;
  be: string;
  be2: string;
  hong: string;
  hongChu: string;
  hongNhat: string;
  hongDam: string;
  chu: string;
  phu: string;
  kinh: string;
  vien: string;
  vach: string;
  thu: string;
  thuNhat: string;
  chi: string;
  chiNhat: string;
  vang: string;
  vangNhat: string;
  fill: string;
  bong: string;
  trenNen: string;
};

export const MAU_SANG: Mau = {
  toi: false,
  be: '#F5EDE3',
  be2: '#EADCC9',
  hong: '#E72D6C',
  hongChu: '#C4205A',
  hongNhat: 'rgba(231,45,108,0.12)',
  hongDam: 'rgba(231,45,108,0.22)',
  chu: '#5A2A3C',
  phu: '#7B5A66',
  kinh: 'rgba(255,251,246,0.58)',
  vien: 'rgba(255,255,255,0.7)',
  vach: 'rgba(120,80,60,0.16)',
  thu: '#2F7D4F',
  thuNhat: 'rgba(47,125,79,0.15)',
  chi: '#B3261E',
  chiNhat: 'rgba(179,38,30,0.14)',
  vang: '#9A5B0B',
  vangNhat: 'rgba(183,121,31,0.16)',
  fill: 'rgba(120,80,60,0.09)',
  bong: '0px 8px 32px rgba(120,60,50,0.10)',
  trenNen: '#FFFFFF',
};

export const MAU_TOI: Mau = {
  toi: true,
  be: '#1E1519',
  be2: '#2A1C22',
  hong: '#FF4F86',
  hongChu: '#FF7BA5',
  hongNhat: 'rgba(255,79,134,0.16)',
  hongDam: 'rgba(255,79,134,0.28)',
  chu: '#F7EDE6',
  phu: '#BFAAA9',
  kinh: 'rgba(48,32,38,0.55)',
  vien: 'rgba(255,255,255,0.12)',
  vach: 'rgba(255,255,255,0.10)',
  thu: '#5BD08A',
  thuNhat: 'rgba(91,208,138,0.16)',
  chi: '#FF8A80',
  chiNhat: 'rgba(255,138,128,0.16)',
  vang: '#F2C46B',
  vangNhat: 'rgba(242,196,107,0.16)',
  fill: 'rgba(255,255,255,0.08)',
  bong: '0px 8px 32px rgba(0,0,0,0.35)',
  trenNen: '#FFFFFF',
};

const laWeb = Platform.OS === 'web';

/** Chữ tiêu đề: Baloo 2 trên web (nạp từ Google Fonts), font hệ thống trên điện thoại. */
export const FONT_TIEU_DE: TextStyle = laWeb ? { fontFamily: '"Baloo 2", "Nunito", system-ui, sans-serif' } : {};
/** Chữ thân: phông hệ thống kiểu iOS. */
export const FONT_THAN: TextStyle = laWeb ? { fontFamily: '-apple-system, "SF Pro Text", "Segoe UI", system-ui, sans-serif' } : {};

/** Lớp kính mờ: nền trong, viền sáng, bóng mềm (web có thêm làm mờ phía sau). */
export const kinh = (m: Mau): ViewStyle =>
  ({
    backgroundColor: m.kinh,
    borderWidth: 1,
    borderColor: m.vien,
    boxShadow: m.bong,
    ...(laWeb ? { backdropFilter: 'blur(24px) saturate(1.4)', WebkitBackdropFilter: 'blur(24px) saturate(1.4)' } : {}),
  }) as ViewStyle;

/** Nhãn mức (ổn / cần cân nhắc / nguy): nền nhạt, chữ đậm màu, đọc rõ ở cả sáng lẫn tối. */
export type MucMau = 'thu' | 'vang' | 'chi';
export const mauMuc = (m: Mau, k: MucMau): TextStyle => ({
  backgroundColor: { thu: m.thuNhat, vang: m.vangNhat, chi: m.chiNhat }[k],
  color: m[k],
});

/** Các khối hay dùng lại, để mọi màn trông như một bộ. */
export const khoi = (m: Mau) =>
  StyleSheet.create({
    the: { ...kinh(m), borderRadius: 24, padding: 20, marginBottom: 16 },
    tieuDe: { ...FONT_TIEU_DE, fontSize: 17, lineHeight: 22, fontWeight: '700', color: m.hongChu, marginBottom: 8 },
    muted: { ...FONT_THAN, color: m.phu, fontSize: 13, lineHeight: 18 },
    soLon: { ...FONT_TIEU_DE, fontSize: 40, lineHeight: 46, fontWeight: '700', color: m.hongChu, fontVariant: ['tabular-nums'] },
    canhBao: { backgroundColor: m.hongNhat, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, color: m.hongChu, fontSize: 15, lineHeight: 20, fontWeight: '600', marginVertical: 12, overflow: 'hidden' },
    chip: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1, borderColor: m.vach, backgroundColor: m.fill, alignItems: 'center', justifyContent: 'center' },
    chipOn: { backgroundColor: m.hong, borderColor: m.hong },
    chipText: { ...FONT_THAN, color: m.chu, fontSize: 15 },
    chipTextOn: { color: '#fff', fontWeight: '600' },
    input: { ...FONT_THAN, minHeight: 44, borderWidth: 1, borderColor: m.vach, borderRadius: 16, backgroundColor: m.fill, color: m.chu, fontSize: 17, paddingHorizontal: 14, paddingVertical: 10 },
    nutChinh: { minHeight: 50, borderRadius: 16, backgroundColor: m.hong, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, boxShadow: '0px 6px 18px rgba(231,45,108,0.32)' } as ViewStyle,
    nutChinhNho: { minHeight: 44, borderRadius: 16, backgroundColor: m.hong, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
    nutChinhText: { ...FONT_THAN, color: '#fff', fontWeight: '600', fontSize: 17, textAlign: 'center' },
    nutPhu: { minHeight: 44, borderRadius: 16, backgroundColor: m.fill, borderWidth: 1, borderColor: m.vach, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
    nutPhuText: { ...FONT_THAN, color: m.chu, fontWeight: '600', fontSize: 15, textAlign: 'center' },
    link: { ...FONT_THAN, color: m.hongChu, fontWeight: '600' },
    td: { ...FONT_THAN, fontSize: 15, lineHeight: 21, color: m.chu },
    vach: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: m.vach },
    loi: { ...FONT_THAN, color: m.chi, fontSize: 14, marginTop: 8 },
    xong: { ...FONT_THAN, color: m.thu, fontWeight: '600' },
    tat: { opacity: 0.45 },
  });

/**
 * Tạo hook styles theo giao diện đang dùng. Mỗi bảng màu chỉ tạo styles một lần.
 * Dùng: const useStyles = taoStyles((m) => StyleSheet.create({...})); rồi trong component: const styles = useStyles();
 */
export function taoStyles<T>(tao: (m: Mau, k: ReturnType<typeof khoi>) => T): () => T {
  const nho = new Map<Mau, T>();
  return function useStyles() {
    const { mau } = useGiaoDien();
    let s = nho.get(mau);
    if (!s) {
      s = tao(mau, khoi(mau));
      nho.set(mau, s);
    }
    return s;
  };
}

type CheDo = 'tu_dong' | 'sang' | 'toi';
type GiaTri = { mau: Mau; doiGiaoDien: () => void };

const NguCanh = createContext<GiaTri>({ mau: MAU_SANG, doiGiaoDien: () => {} });
const KHOA = 'meme_giao_dien';

export function GiaoDienProvider({ children }: { children: ReactNode }) {
  const heThong = useColorScheme();
  const [cheDo, setCheDo] = useState<CheDo>('tu_dong');

  useEffect(() => {
    AsyncStorage.getItem(KHOA)
      .then((v) => (v === 'sang' || v === 'toi') && setCheDo(v))
      .catch(() => {});
  }, []);

  const toi = cheDo === 'tu_dong' ? heThong === 'dark' : cheDo === 'toi';
  const mau = toi ? MAU_TOI : MAU_SANG;

  useEffect(() => {
    if (laWeb) cai_css_web(toi);
  }, [toi]);

  const giaTri = useMemo<GiaTri>(
    () => ({
      mau,
      doiGiaoDien: () => {
        const moi: CheDo = toi ? 'sang' : 'toi';
        setCheDo(moi);
        AsyncStorage.setItem(KHOA, moi).catch(() => {});
      },
    }),
    [mau, toi],
  );

  return <NguCanh.Provider value={giaTri}>{children}</NguCanh.Provider>;
}

export const useGiaoDien = () => useContext(NguCanh);

/** Web: nạp Baloo 2, nền gradient hồng cố định, viền focus hồng, màu chữ gợi ý. */
function cai_css_web(toi: boolean) {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('meme-font')) {
    const l = document.createElement('link');
    l.id = 'meme-font';
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&display=swap';
    document.head.appendChild(l);
  }
  let s = document.getElementById('meme-css') as HTMLStyleElement | null;
  if (!s) {
    s = document.createElement('style');
    s.id = 'meme-css';
    document.head.appendChild(s);
  }
  const m = toi ? MAU_TOI : MAU_SANG;
  const a = toi ? 'rgba(255,79,134,.22)' : 'rgba(231,45,108,.28)';
  const b = toi ? 'rgba(255,79,134,.12)' : 'rgba(231,45,108,.16)';
  s.textContent = `
html,body{background:radial-gradient(60vmax 60vmax at 90% -10%,${a},transparent 60%),radial-gradient(50vmax 50vmax at -10% 110%,${b},transparent 60%),${m.be};background-attachment:fixed;color-scheme:${toi ? 'dark' : 'light'};-webkit-font-smoothing:antialiased}
input::placeholder,textarea::placeholder{color:${m.phu}!important;opacity:.55}
[role=button]:focus-visible,[role=tab]:focus-visible,[role=checkbox]:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid ${m.hong}!important;outline-offset:2px}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;
}
