// GET /api/health: kiểm tra các hàm server đã deploy. Chỉ trả { ok: true }, không nói gì về cấu hình hay biến môi trường.
export function GET(): Response {
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
