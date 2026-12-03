// POST /api/offer
//   { step: "read", text?: string, imageBase64?: string, mimeType?: string }
//     → AI đọc quảng cáo trả góp / tin nhắn vay, trả JSON các số đọc được (người dùng xác nhận sau).
//   { step: "explain", facts: {...} }
//     → AI giải thích ngắn bằng tiếng Việt, CHỈ dùng các con số code đã tính trong facts.
// Gemini API key chỉ nằm ở biến môi trường server.

import { chuoi, doc_uu_dai, ds } from '../src/doc_uu_dai';
import { LoiAI, goi_gemini, phan_hoi_loi } from '../src/loi_gemini';

// ---------- Bước 2: giải thích ----------

const SYSTEM_EXPLAIN = `Bạn là trợ lý tài chính của app MeMe FinGuard, nói chuyện với người trẻ 18–27 tuổi.
Bạn nhận một JSON "facts" do code tính sẵn. Hãy giải thích bằng tiếng Việt đời thường, ngắn gọn.
- CHỈ dùng các con số có trong facts, không tự tính hay bịa thêm số nào. Viết số tiền kiểu "1.080.000 đồng" hoặc "6 triệu".
- Kết luận phải giữ đúng như facts.verdictLabel (Vừa sức / Căng / Vượt sức). Nếu verdictLabel là null (người dùng chưa nhập thu nhập hoặc chi sinh hoạt)
  thì KHÔNG kết luận theo dòng tiền: chỉ giải thích lãi thật, phí và dấu hiệu lừa đảo, rồi mời nhập thu nhập và chi sinh hoạt.
- Không viết số tiền âm (số dư âm đã ghi sẵn dạng "Thiếu X (cộng dồn Y)" trong facts.months12[].balanceEnd). Tháng ghi bằng tháng thật như trong facts ("12/2026"), không viết "T1"; chỉ trong 12 tháng dự báo.
- Dự báo càng xa càng kém chính xác: nói tháng xa thì nói nhẹ nhàng, không khẳng định chắc.
- Có hai nhãn riêng, đừng trộn: "Nguy cơ lừa đảo" (facts.scamRiskLabel, theo dấu hiệu) và "Chi phí vay" (facts.borrowingCostLabel, theo lãi năm thật, ngưỡng do đội đặt). Lãi cao không có nghĩa là lừa đảo.
- Gọi các mức Thoải mái / Ổn / Căng / Báo động (facts.months12[].mood) là "sức khỏe tài chính", không gọi là tâm trạng.
- "explanation": 2–3 câu: lãi thật so với lời hứa, tháng nào hụt tiền (đúng facts.negativeMonths) hoặc căng (facts.tightOrAlertMonths), vì sao ra kết luận đó.
- Viết chữ thường, không dùng markdown. Viết ký hiệu "%" (ví dụ "36%/năm"), không viết chữ "phần trăm".
- Dấu hiệu lừa đảo: diễn đạt lại thành câu tự nhiên, không chép nhãn kỹ thuật, không viết "URL", không chép nguyên đường link.
  Link Facebook, Shopee, Zalo... của chính quảng cáo không phải dấu hiệu lừa đảo, đừng nhắc tới như dấu hiệu.
- Nếu realYearlyRatePercent là null (quảng cáo không ghi lãi): nói rõ "chưa rõ lãi suất, quảng cáo không ghi", KHÔNG nói lãi 0% hay chi phí thấp,
  và khuyên hỏi bên cho vay lãi suất hoặc số tiền trả mỗi tháng.
- Nếu facts.licenseReminder có, nhắc kiểm tra bên cho vay có giấy phép không.
- "alternatives": 1–3 gợi ý cách khác, mỗi gợi ý 1 câu; ưu tiên facts.waitAndPayCash nếu có.
- Nếu facts.redFlags không rỗng, câu đầu tiên phải cảnh báo rõ, khuyên không chuyển tiền, không đưa OTP hay mật khẩu.
- Không khuyên mua cổ phiếu, coin hay mã đầu tư cụ thể nào.`;

const SCHEMA_EXPLAIN = {
  type: 'object',
  properties: {
    explanation: { type: 'string' },
    alternatives: { type: 'array', items: { type: 'string' } },
  },
  required: ['explanation', 'alternatives'],
};

/** "36 phần trăm" → "36%" (AI đôi khi viết chữ dù đã dặn). */
export const viet_gon = (s: string) => s.replace(/(\d+(?:[.,]\d+)?)\s*phần\s*trăm/gi, '$1%');

async function giai_thich(body: Record<string, unknown>) {
  const facts = body.facts;
  if (!facts || typeof facts !== 'object') throw new LoiAI('Thiếu số liệu để giải thích.', 400);
  const json = JSON.stringify(facts);
  if (json.length > 8_000) throw new LoiAI('Số liệu quá dài.', 400);

  const raw = (await goi_gemini(SYSTEM_EXPLAIN, [{ type: 'text', text: `facts = ${json}` }], SCHEMA_EXPLAIN)) as Record<
    string,
    unknown
  >;
  return {
    explanation: viet_gon(chuoi(raw?.explanation, 1200)),
    alternatives: ds(raw?.alternatives, 3).map((a) => viet_gon(chuoi(a, 300))).filter(Boolean),
  };
}

// ---------- Handler ----------

export async function POST(request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Dữ liệu gửi lên không đúng định dạng.' }, { status: 400 });
  }
  try {
    if (body.step === 'explain') return Response.json(await giai_thich(body));
    return Response.json(await doc_uu_dai(body));
  } catch (e) {
    if (e instanceof LoiAI) return phan_hoi_loi(e);
    console.error(e);
    return Response.json({ error: 'Có lỗi ở server. Bạn thử lại nhé.' }, { status: 500 });
  }
}
