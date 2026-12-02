import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

export type Trang = 'app' | 'ops';

const tu_duong_dan = (p: string): Trang => (p.replace(/\/+$/, '') === '/ops' ? 'ops' : 'app');
const hien_tai = (): Trang => (Platform.OS === 'web' && typeof window !== 'undefined' ? tu_duong_dan(window.location.pathname) : 'app');

/** Đường dẫn trên web: "/" là app, "/ops" là bảng cảnh báo cho đội chống gian lận. Nút Back của trình duyệt vẫn dùng được. */
export function useTrang(): [Trang, (t: Trang) => void] {
  const [trang, setTrang] = useState<Trang>(hien_tai);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const nghe = () => setTrang(hien_tai());
    window.addEventListener('popstate', nghe);
    return () => window.removeEventListener('popstate', nghe);
  }, []);

  const di = useCallback((t: Trang) => {
    if (Platform.OS === 'web') {
      window.history.pushState({}, '', t === 'ops' ? '/ops' : '/');
      window.scrollTo(0, 0);
    }
    setTrang(t);
  }, []);

  return [trang, di];
}
