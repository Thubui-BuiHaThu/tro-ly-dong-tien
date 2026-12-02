// CHỈ dùng ở server (api/): đọc/ghi bảng scam_reports bằng secret key (vai trò service_role).
// App không bao giờ import file này; bảng scam_reports không có policy nào cho anon/authenticated.
import type { DongBaoCao } from './ops';

function cau_hinh() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const pub = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !pub || !secret) throw new Error('Server thiếu cấu hình Supabase.');
  return { url, pub, secret };
}

const COT = 'created_at,scam_type,signals,risk_level,risk_score,est_yearly_rate,channel,redacted_text,domains,is_demo';

async function rest(path: string, init: RequestInit = {}): Promise<unknown> {
  const { url, secret } = cau_hinh();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: secret, Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    console.error('scam_reports', init.method ?? 'GET', res.status, JSON.stringify(body)?.slice(0, 300));
    throw new Error(res.status === 404 ? 'Chưa tạo bảng scam_reports trên Supabase.' : 'Không đọc/ghi được dữ liệu báo cáo.');
  }
  return body;
}

/** Token có phải phiên dùng thử hợp lệ của app không (chống gửi rác). Không giữ lại user id. */
export async function la_phien_hop_le(token: string): Promise<boolean> {
  const { url, pub } = cau_hinh();
  const res = await fetch(`${url}/auth/v1/user`, { headers: { apikey: pub, Authorization: `Bearer ${token}` } });
  return res.ok;
}

export async function doc_bao_cao(tu: Date): Promise<DongBaoCao[]> {
  const rows = (await rest(`scam_reports?select=${COT}&created_at=gte.${encodeURIComponent(tu.toISOString())}&order=created_at.desc&limit=5000`)) as DongBaoCao[];
  return rows.map((r) => ({ ...r, est_yearly_rate: r.est_yearly_rate == null ? null : Number(r.est_yearly_rate) }));
}

export async function dem_minh_hoa(): Promise<number> {
  const rows = (await rest('scam_reports?select=id&is_demo=eq.true&limit=1')) as unknown[];
  return rows.length;
}

export async function them_bao_cao(rows: Omit<DongBaoCao, 'created_at' | 'is_demo'>[] | DongBaoCao[]): Promise<void> {
  if (rows.length === 0) return;
  await rest('scam_reports', { method: 'POST', body: JSON.stringify(rows), headers: { Prefer: 'return=minimal' } });
}

export async function xoa_minh_hoa(): Promise<void> {
  await rest('scam_reports?is_demo=eq.true', { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}

export async function ban_tin_gan_nhat(): Promise<{ lines: string[]; created_at: string } | null> {
  const rows = (await rest('ops_bulletins?select=lines,created_at&order=created_at.desc&limit=1')) as { lines: string[]; created_at: string }[];
  return rows[0] ?? null;
}

export async function luu_ban_tin(lines: string[], facts: unknown): Promise<string> {
  const rows = (await rest('ops_bulletins', {
    method: 'POST',
    body: JSON.stringify({ lines, facts }),
    headers: { Prefer: 'return=representation' },
  })) as { created_at: string }[];
  return rows[0].created_at;
}

/** Ai đang gọi (id trong phiên). Chỉ dùng để băm, không lưu. */
export async function id_phien(token: string): Promise<string | null> {
  const { url, pub } = cau_hinh();
  const res = await fetch(`${url}/auth/v1/user`, { headers: { apikey: pub, Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const u = (await res.json().catch(() => null)) as { id?: string } | null;
  return u?.id ?? null;
}

/** HMAC-SHA256(user_id) bằng khóa bí mật của server: đếm được số người khác nhau mà không lưu user_id. */
export async function bam_nguoi(id: string): Promise<string> {
  const { secret } = cau_hinh();
  const enc = new TextEncoder();
  const khoa = await crypto.subtle.importKey('raw', enc.encode(`health-alerts:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', khoa, enc.encode(id)));
  return [...sig.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function them_bao_dong(row: { nguoi: string; so_thang: number; thang_dau: number }): Promise<void> {
  await rest('health_alerts', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } });
}

export async function doc_bao_dong(tu: Date): Promise<{ created_at: string; nguoi: string }[]> {
  return (await rest(
    `health_alerts?select=created_at,nguoi&created_at=gte.${encodeURIComponent(tu.toISOString())}&order=created_at.desc&limit=10000`,
  )) as { created_at: string; nguoi: string }[];
}
