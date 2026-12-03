// POST /api/suc-khoe  { hoSo }  → { action, nguon: "ai" | "code" }
// Một việc nên làm cho thẻ sức khỏe tài chính. Server tự tính số liệu từ hồ sơ (không tin số từ app);
// AI chỉ viết một câu từ số liệu đó. Câu có số lạ hoặc không dấu thì dùng câu do code viết.
import { goi_gemini } from '../src/loi_gemini';
import { so_la, thieu_dau } from '../src/ops';
import { doi_T_sang_thang } from '../src/thang';
import { loi_khuyen_sai, so_lieu_suc_khoe, thang_te_nhat, viec_nen_lam_du_phong } from '../src/suc_khoe';
import { NHAN_PHAN_THIEU, phan_thieu } from '../src/tinh_toan';
import { kiem_tra_ho_so } from '../src/tro_ly';

const SYSTEM = `Bạn là trợ lý tài chính cá nhân cho người trẻ ở Việt Nam. Đầu vào là JSON "facts" do code tính:
tháng có sức khỏe tài chính tệ nhất trong 12 tháng tới (tháng ghi dạng tháng thật, ví dụ "12/2026") và các con số giải thích.
Viết ĐÚNG MỘT việc nên làm, 1 câu tiếng Việt có dấu, tối đa 35 từ, cụ thể, làm được ngay, giọng thân thiện.
- Câu phải gắn với tháng tệ nhất (worstMonth) và nói rõ làm gì với tiền:
  nếu có surplusPerMonth thì gợi ý để dành đúng số đó;
  nếu có deficitPerMonth (thiếu tiền): nêu đúng số thiếu mỗi tháng; nếu largestCost là "chi sinh hoạt" và có livingPerDayNoShortfall
  thì gợi ý TRƯỚC TIÊN giảm chi sinh hoạt xuống livingPerDayNoShortfall mỗi ngày để không thiếu, sau đó mới đến tăng thu, xin giãn nợ, hoãn khoản mua;
  nếu không thì gợi ý tăng thu, xin giãn nợ hoặc hoãn khoản mua (có thể kèm giữ chi sinh hoạt dưới livingPerDayNoShortfall nếu có);
  nếu mức là Căng hoặc Báo động mà không thiếu thì gợi ý giữ chi sinh hoạt về affordablePerDay;
  có thể thêm: chưa nhận khoản trả góp mới cho tới khi khoản nợ lớn nhất trả xong (debts[0].lastMonth, chép nguyên dạng kể cả "sau 12 tháng").
- KHÔNG BAO GIỜ viết số tiền âm. Tháng ghi bằng tháng thật như trong facts ("12/2026"), không viết "T1", chỉ trong 12 tháng dự báo.
- Chỉ dùng con số có trong facts, chép đúng nguyên dạng (ví dụ "133.000đ", "3/2027"); không tự tính số mới hay phần trăm.
- Không khuyên vay thêm, không khuyên mua cổ phiếu, coin hay sản phẩm đầu tư cụ thể.
- Gọi các mức là "sức khỏe tài chính", không gọi là tâm trạng. Không markdown.`;

const SCHEMA = { type: 'object', properties: { action: { type: 'string' } }, required: ['action'] };

export async function POST(request: Request): Promise<Response> {
  let hoSo;
  try {
    hoSo = kiem_tra_ho_so(((await request.json()) as { hoSo?: unknown }).hoSo);
  } catch {
    return Response.json({ error: 'Hồ sơ dòng tiền không hợp lệ.' }, { status: 400 });
  }
  // Thiếu thu nhập hoặc chi sinh hoạt: không tính, hỏi đúng phần còn thiếu (code viết, không gọi AI).
  const thieu = phan_thieu(hoSo);
  if (thieu.length) {
    return Response.json({ action: `Bạn cho mình biết ${thieu.map((t) => NHAN_PHAN_THIEU[t]).join(' và ')} nhé.`, nguon: 'code', thieu });
  }
  const homNay = new Date();
  const facts = so_lieu_suc_khoe(hoSo, homNay);
  const duPhong = viec_nen_lam_du_phong(thang_te_nhat(hoSo), homNay);
  try {
    const raw = (await goi_gemini(SYSTEM, [{ type: 'text', text: `facts = ${JSON.stringify(facts)}` }], SCHEMA)) as { action?: unknown };
    // AI còn viết "T3" thì đổi sang tháng thật trước khi kiểm tra.
    const action = typeof raw?.action === 'string' ? doi_T_sang_thang(raw.action.replace(/\*\*/g, '').trim(), homNay) : '';
    const la = so_la(action, facts);
    const sai = loi_khuyen_sai(action, homNay);
    if (action.length >= 10 && action.length <= 300 && la.length === 0 && !thieu_dau(action) && !sai) {
      return Response.json({ action, nguon: 'ai' });
    }
    console.error('Suc khoe: loai cau AI', action.length, la, sai);
  } catch (e) {
    // Hết lượt hoặc lỗi Gemini: vẫn trả câu do code viết để thẻ không trống.
    console.error('Suc khoe: Gemini loi', (e as Error).message);
  }
  return Response.json({ action: duPhong, nguon: 'code' });
}
