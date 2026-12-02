// POST /api/suc-khoe  { hoSo }  → { action, nguon: "ai" | "code" }
// Một việc nên làm cho thẻ sức khỏe tài chính. Server tự tính số liệu từ hồ sơ (không tin số từ app);
// AI chỉ viết một câu từ số liệu đó. Câu có số lạ hoặc không dấu thì dùng câu do code viết.
import { goi_gemini } from '../src/loi_gemini';
import { so_la, thieu_dau } from '../src/ops';
import { so_lieu_suc_khoe, thang_te_nhat, viec_nen_lam_du_phong } from '../src/suc_khoe';
import { kiem_tra_ho_so } from '../src/tro_ly';

const SYSTEM = `Bạn là trợ lý tài chính cá nhân cho người trẻ ở Việt Nam. Đầu vào là JSON "facts" do code tính:
tháng có sức khỏe tài chính tệ nhất trong 6 tháng tới và các con số giải thích.
Viết ĐÚNG MỘT việc nên làm, 1 câu tiếng Việt có dấu, tối đa 35 từ, cụ thể, làm được ngay, giọng thân thiện.
- Câu phải gắn với tháng tệ nhất (worstMonth) và nói rõ làm gì với tiền: nếu leftoverPerMonth dương thì gợi ý để dành đúng số đó;
  nếu mức là Căng hoặc Báo động (leftover âm) thì gợi ý cắt chi sinh hoạt về affordablePerDay;
  có thể thêm: chưa nhận khoản trả góp mới cho tới khi khoản nợ lớn nhất trả xong (debts[0].lastMonth).
- Chỉ dùng con số có trong facts, chép đúng nguyên dạng (ví dụ "133.000đ", "T4"); không tự tính số mới hay phần trăm.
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
  const facts = so_lieu_suc_khoe(hoSo);
  const duPhong = viec_nen_lam_du_phong(thang_te_nhat(hoSo));
  try {
    const raw = (await goi_gemini(SYSTEM, [{ type: 'text', text: `facts = ${JSON.stringify(facts)}` }], SCHEMA)) as { action?: unknown };
    const action = typeof raw?.action === 'string' ? raw.action.replace(/\*\*/g, '').trim() : '';
    const la = so_la(action, facts);
    if (action.length >= 10 && action.length <= 300 && la.length === 0 && !thieu_dau(action)) {
      return Response.json({ action, nguon: 'ai' });
    }
    console.error('Suc khoe: loai cau AI', action.length, la);
  } catch (e) {
    // Hết lượt hoặc lỗi Gemini: vẫn trả câu do code viết để thẻ không trống.
    console.error('Suc khoe: Gemini loi', (e as Error).message);
  }
  return Response.json({ action: duPhong, nguon: 'code' });
}
