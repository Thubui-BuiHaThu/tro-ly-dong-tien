// Gọi các hàm server trong api/. Trên web dùng cùng tên miền; có thể đặt EXPO_PUBLIC_API_URL khi chạy thử nơi khác.
import type { DauHieu, HanhDong, UuDaiNhap } from './soi_uu_dai';
import type { HoSo } from './tinh_toan';
import { ngay_iso } from './chi_ngay';
import type { ChiNgayCho, KhoanCho } from './tro_ly';
import type { BanTin, BaoCaoMoi, TongHop } from './ops';
import { lay_token } from './supabase';

const API = process.env.EXPO_PUBLIC_API_URL ?? '';

async function post<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Không kết nối được server. Bạn kiểm tra mạng rồi thử lại nhé.');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? `Server lỗi (${res.status}). Bạn thử lại nhé.`);
  return data;
}

export type KetQuaDoc = {
  status: 'ok' | 'need_more_info';
  question: string;
  missing: string[];
  /** Lãi / phí null = quảng cáo không ghi (chưa rõ), không phải 0. */
  offer: UuDaiNhap;
  interestStatus?: 'ghi_ro' | 'ghi_ro_0' | 'suy_ra' | 'chua_ro';
  interestNote?: string | null;
  monthlyPaymentStated: number;
  redFlags: DauHieu[];
  transcript: string;
  sourceText: string;
  /** Tổ chức nội dung tự xưng là bên gửi (AI ghi lại), "" nếu không có. */
  sender?: string;
  /** Nhắc về mã QR trong ảnh (code đọc nội dung QR), null nếu ảnh không có QR. */
  qrNote?: string | null;
};

export function doc_uu_dai(input: { text: string } | { imageBase64: string; mimeType: string }) {
  return post<KetQuaDoc>('/api/offer', { step: 'read', ...input });
}

export function giai_thich(facts: object) {
  return post<{ explanation: string; alternatives: string[] }>('/api/offer', { step: 'explain', facts });
}

export async function dong_y(hanhDong: HanhDong) {
  const token = await lay_token();
  return post<{ plan: unknown; reminders: unknown[] }>(
    '/api/actions-approve',
    { plan: hanhDong.plan, reminders: hanhDong.reminders },
    { Authorization: `Bearer ${token}` },
  );
}

export type TinNhan = { role: 'user' | 'model'; text: string };

export type TraLoiChat = {
  reply: string;
  history: TinNhan[];
  pendingItems: KhoanCho[];
  pendingDays: ChiNgayCho[];
  proposedAction: (HanhDong & { tieuDe: string }) | null;
  simulation: { verdict: string; balances: number[]; balancesXau?: number[]; moods: string[] } | null;
};

export function chat(message: string, history: TinNhan[], hoSo: HoSo) {
  // Gửi ngày trên máy người dùng để "hôm nay tiêu 120k" ghi đúng ngày.
  return post<TraLoiChat>('/api/chat', { message, history, hoSo, homNay: ngay_iso(new Date()) });
}

export async function xac_nhan_khoan(items: KhoanCho[]) {
  const token = await lay_token();
  return post<{ ok: true; skippedDuplicates?: number }>('/api/confirm', { items }, { Authorization: `Bearer ${token}` });
}

// ---------- Chia sẻ ẩn danh và bảng cảnh báo /ops ----------

export function chia_se_bao_cao(bc: { text: string; signals: string[]; est_yearly_rate: number | null; channel: string }) {
  return lay_token().then((token) => post<{ ok: true; report: BaoCaoMoi }>('/api/scam-report', bc, { Authorization: `Bearer ${token}` }));
}

export type DuLieuOps = TongHop & { laAdmin: boolean; banTin: BanTin | null };

/** admin: mã trong ?admin= của URL (server kiểm tra, sai thì laAdmin = false). */
export async function ops_tong_hop(admin?: string): Promise<DuLieuOps> {
  let res: Response;
  try {
    res = await fetch(`${API}/api/ops${admin ? `?admin=${encodeURIComponent(admin)}` : ''}`, { cache: 'no-store' });
  } catch {
    throw new Error('Không kết nối được server. Bạn kiểm tra mạng rồi thử lại nhé.');
  }
  const data = (await res.json().catch(() => null)) as (DuLieuOps & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? `Server lỗi (${res.status}).`);
  return data;
}

export const ops_reset = (admin: string) => post<TongHop>('/api/ops', { action: 'reset_demo', admin });
export const ops_ban_tin = () => post<BanTin>('/api/ops', { action: 'summary' });

// ---------- Sức khỏe tài chính ----------

/** Ghi ẩn danh một lượt rơi vào mức Báo động sau khi soi ưu đãi (server chỉ lưu mã băm, không lưu user id). */
export async function ghi_bao_dong(soThang: number, thangDau: number) {
  const token = await lay_token();
  return post<{ ok: true }>('/api/canh-bao', { soThang, thangDau }, { Authorization: `Bearer ${token}` });
}

const daHoiSucKhoe = new Map<string, Promise<{ action: string; nguon: 'ai' | 'code' }>>();

/** Một việc nên làm cho thẻ sức khỏe tài chính; nhớ theo hồ sơ để không gọi AI lại khi đổi tab. */
export function viec_nen_lam(hoSo: HoSo) {
  const khoa = JSON.stringify(hoSo);
  let p = daHoiSucKhoe.get(khoa);
  if (!p) {
    p = post<{ action: string; nguon: 'ai' | 'code' }>('/api/suc-khoe', { hoSo });
    p.catch(() => daHoiSucKhoe.delete(khoa));
    daHoiSucKhoe.set(khoa, p);
  }
  return p;
}
