// Đổi lỗi Gemini ra câu tiếng Việt rõ ràng. Dùng chung cho api/offer và api/chat.

export class LoiAI extends Error {
  status: number;
  /** Số giây nên chờ trước khi thử lại (nếu Gemini cho biết). */
  retryAfter?: number;
  constructor(message: string, status: number, retryAfter?: number) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const HET_LUOT = ['quota_exceeded', 'rate_limit_exceeded', 'too_many_requests', 'resource_exhausted'];

/**
 * httpStatus, code, message: lấy từ phản hồi lỗi của Gemini.
 * Hết lượt chia hai loại: quá số lượt mỗi phút (chờ chút là được) và hết lượt trong ngày (để mai).
 */
export function loi_tieng_viet(httpStatus: number, code: string | undefined, message = '', noiDung = 'nội dung này'): LoiAI {
  const c = (code ?? '').toLowerCase();
  const m = message.toLowerCase();
  if (httpStatus === 429 || HET_LUOT.includes(c)) {
    const giay = Number(m.match(/retry in (\d+(?:\.\d+)?)\s*s/)?.[1]);
    const cho = Number.isFinite(giay) && giay > 0 ? Math.ceil(giay) : undefined;
    if (/per day|daily|perday/.test(m)) {
      return new LoiAI(
        'Trợ lý AI đã hết lượt miễn phí của hôm nay. Bảng Tổng quan vẫn dùng bình thường; phần đọc quảng cáo và trò chuyện bạn thử lại vào ngày mai nhé.',
        429,
      );
    }
    return new LoiAI(
      `Trợ lý AI đang hết lượt dùng (bản miễn phí chỉ cho vài lượt mỗi phút). Bạn chờ ${cho ? `khoảng ${cho} giây` : 'khoảng 1 phút'} rồi thử lại nhé.`,
      429,
      cho ?? 60,
    );
  }
  if (httpStatus === 402 || httpStatus === 403 || c === 'permission_denied' || c === 'payment_required') {
    return new LoiAI('Trợ lý AI tạm thời không dùng được (tài khoản AI của đội chưa được cấp quyền). Bạn thử lại sau nhé.', 503);
  }
  if (httpStatus === 401 || c === 'authentication') return new LoiAI('Server chưa cấu hình đúng khóa AI.', 500);
  if (['safety', 'prohibited_content', 'content_blocked', 'recitation'].includes(c)) {
    return new LoiAI(`AI từ chối xử lý ${noiDung}. Bạn thử lại với nội dung khác nhé.`, 422);
  }
  if (httpStatus === 503 || c === 'unavailable' || c === 'overloaded') {
    return new LoiAI('Máy chủ AI của Google đang quá tải. Bạn thử lại sau ít phút nhé.', 503);
  }
  return new LoiAI('Trợ lý AI đang trục trặc. Bạn thử lại sau ít phút nhé.', 502);
}

/** Trả lỗi JSON cho app; lỗi hết lượt kèm header Retry-After. */
export function phan_hoi_loi(e: LoiAI): Response {
  const headers: Record<string, string> = {};
  if (e.retryAfter) headers['Retry-After'] = String(e.retryAfter);
  return Response.json({ error: e.message, code: e.status === 429 ? 'ai_quota' : undefined }, { status: e.status, headers });
}

const MODEL = 'gemini-3.5-flash-lite';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

export type Part = { type: 'text'; text: string } | { type: 'image'; data: string; mime_type: string };

/** Gọi Gemini (Interactions API) và nhận JSON theo schema. Key chỉ đọc từ biến môi trường server. */
export async function goi_gemini(system: string, input: Part[], schema: object): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new LoiAI('Server chưa có GEMINI_API_KEY.', 500);

  let res: Response;
  try {
    res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({
        model: MODEL,
        system_instruction: system,
        input,
        response_format: { type: 'text', mime_type: 'application/json', schema },
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new LoiAI('Không kết nối được trợ lý AI. Bạn thử lại nhé.', 504);
  }

  const body = (await res.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
    status?: string;
    steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
  } | null;

  if (!res.ok || body?.error) {
    console.error('Gemini error', res.status, body?.error?.code, body?.error?.message);
    throw loi_tieng_viet(res.status, body?.error?.code, body?.error?.message);
  }
  if (body?.status && body.status !== 'completed') {
    console.error('Gemini status', body.status);
    throw new LoiAI('AI chưa trả lời xong. Bạn thử lại nhé.', 502);
  }

  const text = (body?.steps ?? [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content ?? [])
    .filter((c) => c.type === 'text' && typeof c.text === 'string')
    .map((c) => c.text)
    .join('');
  try {
    return JSON.parse(text);
  } catch {
    console.error('Gemini non-JSON output', text.slice(0, 200));
    throw new LoiAI('AI trả lời sai định dạng. Bạn thử lại nhé.', 502);
  }
}
