import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Chỉ dùng URL và publishable key (an toàn khi lộ ra trình duyệt); Row Level Security bảo vệ dữ liệu.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

export const supabase = createClient(url, publishableKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** Lấy token phiên hiện có, chưa có thì tạo phiên ẩn danh (mỗi trình duyệt một phiên). */
export async function lay_token(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.access_token;
  const { data: moi, error } = await supabase.auth.signInAnonymously();
  if (error || !moi.session) throw new Error('Không tạo được phiên dùng thử. Bạn tải lại trang rồi thử lại nhé.');
  return moi.session.access_token;
}
