// CHỈ dùng ở server: giới hạn số lần gọi API công khai mỗi phút, đếm trên bảng api_calls (Supabase).

export const GIOI_HAN_MOI_PHUT = 10;

function cau_hinh() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error('Thiếu cấu hình Supabase ở server.');
  return { url, h: { apikey: secret, Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' } };
}

/** SHA-256 rút gọn của key: đếm theo key mà không lưu key. */
export async function bam_key(key: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`api-key:${key}`)));
  return [...d.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Số giây chờ để lượt gọi kế tiếp được nhận. cacLuot: thời điểm các lượt trong 60 giây qua, cũ trước.
 * Cần đủ lượt cũ hết hạn để (còn lại + 1) <= giới hạn, tức lượt thứ (n - giới hạn) tính từ 0 phải hết hạn.
 */
export function giay_cho(cacLuot: string[], now: Date, gioiHan = GIOI_HAN_MOI_PHUT): number {
  const moc = new Date(cacLuot[Math.max(0, cacLuot.length - gioiHan)]).getTime();
  return Math.max(1, Math.ceil((moc + 60_000 - now.getTime()) / 1000));
}

/**
 * Ghi một lượt rồi đếm các lượt trong 60 giây qua (gồm lượt này).
 * Vượt giới hạn: trả số giây nên chờ. Lượt bị từ chối vẫn được đếm, để gọi dồn liên tục không lách được.
 */
export async function lay_luot(keyHash: string, now = new Date()): Promise<{ conLai: number; choGiay: number | null }> {
  const { url, h } = cau_hinh();
  const ghi = await fetch(`${url}/rest/v1/api_calls`, { method: 'POST', headers: { ...h, Prefer: 'return=minimal' }, body: JSON.stringify({ key_hash: keyHash }) });
  if (!ghi.ok) throw new Error(`api_calls insert ${ghi.status}`);
  const tu = new Date(now.getTime() - 60_000).toISOString();
  const doc = await fetch(`${url}/rest/v1/api_calls?select=created_at&key_hash=eq.${keyHash}&created_at=gte.${encodeURIComponent(tu)}&order=created_at.asc&limit=1000`, { headers: h });
  if (!doc.ok) throw new Error(`api_calls select ${doc.status}`);
  const luot = ((await doc.json()) as { created_at: string }[]).map((r) => r.created_at);
  // Dọn dòng cũ thỉnh thoảng; lỗi thì bỏ qua.
  if (Math.random() < 0.05) {
    fetch(`${url}/rest/v1/api_calls?created_at=lt.${encodeURIComponent(new Date(now.getTime() - 86_400_000).toISOString())}`, { method: 'DELETE', headers: h }).catch(() => {});
  }
  if (luot.length > GIOI_HAN_MOI_PHUT) return { conLai: 0, choGiay: giay_cho(luot, now) };
  return { conLai: GIOI_HAN_MOI_PHUT - luot.length, choGiay: null };
}
