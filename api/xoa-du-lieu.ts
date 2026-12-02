// POST /api/xoa-du-lieu
//   Header: Authorization: Bearer <token phiên của người dùng>
// Xóa tài khoản ẩn danh của chính người gọi. Mọi bảng có khóa ngoại "on delete cascade" tới auth.users,
// nên khoản thu chi, nợ, kế hoạch và lời nhắc của người đó bị xóa theo.
// Cần secret key (chỉ có ở biến môi trường server) vì người dùng không tự xóa được tài khoản auth.
export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: 'Chưa có phiên dùng thử.' }, { status: 401 });

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const pub = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !pub || !secret) return Response.json({ error: 'Server thiếu cấu hình Supabase.' }, { status: 500 });

  // Hỏi Supabase token này là của ai: chỉ xóa đúng người đang gọi.
  const ai = await fetch(`${url}/auth/v1/user`, { headers: { apikey: pub, Authorization: `Bearer ${token}` } });
  const user = (await ai.json().catch(() => null)) as { id?: string } | null;
  if (!ai.ok || !user?.id) return Response.json({ error: 'Phiên dùng thử đã hết hạn. Bạn tải lại trang nhé.' }, { status: 401 });

  const res = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
    method: 'DELETE',
    headers: { apikey: secret, Authorization: `Bearer ${secret}` },
  });
  if (!res.ok && res.status !== 404) {
    console.error('Delete user failed', res.status);
    return Response.json({ error: 'Chưa xóa được dữ liệu. Bạn thử lại nhé.' }, { status: 502 });
  }
  return Response.json({ ok: true });
}
