// POST /api/scam-report
//   Header: Authorization: Bearer <token phiên dùng thử>   (chỉ để chống gửi rác, KHÔNG lưu user id)
//   Body:   { text, signals, est_yearly_rate, channel }      (người dùng đã bấm "Đồng ý chia sẻ")
// Server ẩn thông tin lại lần nữa và tự phân loại bằng code, không tin số liệu phân loại từ app.
import { la_phien_hop_le, them_bao_cao } from '../src/kho_ops';
import { tao_bao_cao } from '../src/ops';

export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: 'Chưa có phiên dùng thử. Bạn tải lại trang nhé.' }, { status: 401 });

  let bc;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    bc = tao_bao_cao({ text: body.text, signals: body.signals, est_yearly_rate: body.est_yearly_rate, channel: body.channel });
  } catch (e) {
    return Response.json({ error: e instanceof Error && e.message.includes('ngắn') ? e.message : 'Dữ liệu gửi lên không đúng định dạng.' }, { status: 400 });
  }

  try {
    if (!(await la_phien_hop_le(token))) {
      return Response.json({ error: 'Phiên dùng thử đã hết hạn. Bạn tải lại trang nhé.' }, { status: 401 });
    }
    await them_bao_cao([bc]);
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Chưa gửi được báo cáo. Bạn thử lại nhé.' }, { status: 502 });
  }
  return Response.json({ ok: true, report: bc });
}
