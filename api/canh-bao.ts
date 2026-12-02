// POST /api/canh-bao
//   Header: Authorization: Bearer <token phiên dùng thử>
//   Body:   { soThang: số tháng rơi vào Báo động (1–6), thangDau: tháng đầu tiên (1–6) }
// Ghi một lượt "rơi vào mức Báo động sau khi soi ưu đãi" để trang /ops đếm ẩn danh.
// Không lưu user_id: chỉ lưu HMAC của user_id (khóa bí mật của server) để đếm số người khác nhau.
import { bam_nguoi, id_phien, them_bao_dong } from '../src/kho_ops';

const soNguyen = (x: unknown, min: number, max: number) => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;

export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: 'Chưa có phiên dùng thử.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { soThang?: unknown; thangDau?: unknown };
  if (!soNguyen(body.soThang, 1, 6) || !soNguyen(body.thangDau, 1, 6)) {
    return Response.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
  }
  try {
    const id = await id_phien(token);
    if (!id) return Response.json({ error: 'Phiên dùng thử đã hết hạn.' }, { status: 401 });
    await them_bao_dong({ nguoi: await bam_nguoi(id), so_thang: body.soThang as number, thang_dau: body.thangDau as number });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Chưa ghi nhận được.' }, { status: 502 });
  }
}
