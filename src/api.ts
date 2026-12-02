// Gọi các hàm server trong api/. Trên web dùng cùng tên miền; có thể đặt EXPO_PUBLIC_API_URL khi chạy thử nơi khác.
import type { DauHieu, HanhDong, UuDai } from './soi_uu_dai';
import type { HoSo } from './tinh_toan';
import type { KhoanCho } from './tro_ly';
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
  offer: UuDai;
  monthlyPaymentStated: number;
  redFlags: DauHieu[];
  transcript: string;
  sourceText: string;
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
  proposedAction: (HanhDong & { tieuDe: string }) | null;
  simulation: { verdict: string; balances: number[]; moods: string[] } | null;
};

export function chat(message: string, history: TinNhan[], hoSo: HoSo) {
  return post<TraLoiChat>('/api/chat', { message, history, hoSo });
}

export async function xac_nhan_khoan(items: KhoanCho[]) {
  const token = await lay_token();
  return post<{ ok: true }>('/api/confirm', { items }, { Authorization: `Bearer ${token}` });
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
