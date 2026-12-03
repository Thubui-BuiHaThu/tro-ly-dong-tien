// POST /api/v1/scan — API công khai (bản demo).
//   Header: x-api-key: <key demo>   Content-Type: application/json
//   Body:   { text?: string, imageBase64?: string, mimeType?: string, cashflow?: {...} }
// Đọc ưu đãi / tin nhắn bằng ĐÚNG code của api/offer (src/doc_uu_dai), rồi tính lãi năm thật, dấu hiệu lừa đảo,
// mức rủi ro và (nếu có dòng tiền) kết luận Vừa sức / Căng / Vượt sức bằng các hàm của app (src/quet).
// Không lưu nội dung, ảnh hay key; chỉ lưu thời điểm gọi + mã băm của key để giới hạn số lần mỗi phút.
import { doc_uu_dai } from '../../src/doc_uu_dai';
import { GIOI_HAN_MOI_PHUT, bam_key, lay_luot } from '../../src/gioi_han';
import { LoiAI } from '../../src/loi_gemini';
import { dung_ma_admin } from '../../src/ops';
import { LoiDauVao, doc_dong_tien, ket_qua_quet } from '../../src/quet';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-api-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function loi(status: number, code: string, message: string, headers: Record<string, string> = {}) {
  return Response.json({ error: { code, message } }, { status, headers: { ...CORS, 'Cache-Control': 'no-store', ...headers } });
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export function GET(): Response {
  return loi(405, 'method_not_allowed', 'Dùng POST. Xem hướng dẫn tại /developers.', { Allow: 'POST, OPTIONS' });
}

export async function POST(request: Request): Promise<Response> {
  // 1. Key
  const key = request.headers.get('x-api-key')?.trim() ?? '';
  const keyDemo = process.env.SCAN_API_KEY ?? '';
  if (!key) return loi(401, 'missing_api_key', 'Thiếu header x-api-key.');
  if (!keyDemo) return loi(503, 'not_configured', 'API chưa được cấu hình key ở server.');
  if (!dung_ma_admin(key, keyDemo)) return loi(401, 'invalid_api_key', 'API key không đúng.');

  // 2. Giới hạn mỗi phút
  let conLai: number;
  try {
    const l = await lay_luot(await bam_key(key));
    if (l.choGiay !== null) {
      return loi(429, 'rate_limited', `Quá ${GIOI_HAN_MOI_PHUT} lần gọi mỗi phút. Thử lại sau ${l.choGiay} giây.`, {
        'Retry-After': String(l.choGiay),
        'X-RateLimit-Limit': String(GIOI_HAN_MOI_PHUT),
        'X-RateLimit-Remaining': '0',
      });
    }
    conLai = l.conLai;
  } catch (e) {
    console.error('scan: rate limit', (e as Error).message);
    return loi(503, 'rate_limit_unavailable', 'Tạm thời không kiểm tra được giới hạn lượt gọi. Thử lại sau ít phút.');
  }
  const dauGioiHan = { 'X-RateLimit-Limit': String(GIOI_HAN_MOI_PHUT), 'X-RateLimit-Remaining': String(conLai) };

  // 3. Đầu vào
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) {
    return loi(415, 'unsupported_media_type', 'Gửi body JSON với header Content-Type: application/json.', dauGioiHan);
  }
  const body = (await request.json().catch(() => undefined)) as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return loi(400, 'invalid_json', 'Body không phải JSON object hợp lệ.', dauGioiHan);
  for (const k of ['text', 'imageBase64', 'mimeType'] as const) {
    if (body[k] != null && typeof body[k] !== 'string') return loi(400, 'invalid_input', `"${k}" phải là chuỗi.`, dauGioiHan);
  }
  let hoSo;
  try {
    hoSo = doc_dong_tien(body.cashflow);
  } catch (e) {
    if (e instanceof LoiDauVao) return loi(400, 'invalid_cashflow', e.message, dauGioiHan);
    throw e;
  }
  // Ảnh dạng data URL: bỏ phần đầu, lấy mime từ đó nếu chưa gửi mimeType.
  if (typeof body.imageBase64 === 'string') {
    const m = body.imageBase64.match(/^data:([\w/+.-]+);base64,/);
    if (m) body.imageBase64 = body.imageBase64.slice(m[0].length);
    if (m && body.mimeType == null) body.mimeType = m[1];
  }

  // 4. Đọc (đúng code của api/offer) rồi tính
  try {
    const doc = await doc_uu_dai({ text: body.text, imageBase64: body.imageBase64, mimeType: body.mimeType });
    return Response.json(ket_qua_quet(doc, hoSo), { headers: { ...CORS, ...dauGioiHan, 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof LoiAI) {
      const code = e.status === 429 ? 'ai_quota' : e.status === 413 ? 'payload_too_large' : e.status === 400 ? 'invalid_input' : e.status === 422 ? 'ai_refused' : 'ai_unavailable';
      return loi(e.status, code, e.message, { ...dauGioiHan, ...(e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {}) });
    }
    console.error('scan:', (e as Error).message);
    return loi(500, 'internal_error', 'Lỗi không mong muốn ở server. Thử lại sau.', dauGioiHan);
  }
}
