// GET  /api/ops[?admin=<mã>]                       → số tổng hợp 14 ngày, mẫu đã ẩn thông tin, bản tin đã lưu gần nhất;
//                                                    laAdmin = true khi mã khớp OPS_ADMIN_CODE (để hiện nút Reset)
// POST /api/ops { action: "reset_demo", admin }    → chỉ admin: xóa và nạp lại ~40 báo cáo minh họa (không đụng báo cáo thật)
// POST /api/ops { action: "summary" }              → bản tin 5 dòng; tạo mới bằng Gemini tối đa mỗi 10 phút,
//                                                    trong 10 phút đó trả bản đã lưu kèm giờ tạo
// Không trả user id, ảnh hay nội dung chưa ẩn; app không đọc thẳng bảng scam_reports.
import { ban_tin_gan_nhat, dem_minh_hoa, doc_bao_cao, doc_bao_dong, luu_ban_tin, them_bao_cao, xoa_minh_hoa } from '../src/kho_ops';
import { LoiAI, goi_gemini, phan_hoi_loi } from '../src/loi_gemini';
import {
  type BanTin,
  type TongHop,
  dem_bao_dong,
  du_lieu_minh_hoa,
  dung_ma_admin,
  giay_cho_ban_tin,
  so_la,
  so_lieu_ban_tin,
  thieu_dau,
  tong_hop,
} from '../src/ops';

const NGAY = 86_400_000;
const KHONG_CACHE = { 'Cache-Control': 'no-store' };

async function tong_hop_moi(): Promise<TongHop> {
  const now = new Date();
  if ((await dem_minh_hoa()) === 0) await them_bao_cao(du_lieu_minh_hoa(now));
  const tu = new Date(now.getTime() - 14 * NGAY);
  const [bc, bd] = await Promise.all([doc_bao_cao(tu), doc_bao_dong(tu).catch(() => null)]);
  return { ...tong_hop(bc, now), baoDong: bd ? dem_bao_dong(bd, now) : null };
}

const SYSTEM_BAN_TIN = `Bạn viết bản tin ngắn cho đội vận hành chống gian lận của một app tài chính cá nhân ở Việt Nam.
Đầu vào là JSON "facts" do code tổng hợp từ các báo cáo người dùng chia sẻ ẩn danh.
Quy tắc:
- Viết đúng 5 dòng tiếng Việt CÓ DẤU đầy đủ (viết "Báo cáo tăng", không viết "Bao cao tang"), mỗi dòng 1 câu ngắn, không markdown, không đánh số.
- Dòng 1–3: xu hướng chính (tổng 7 ngày qua so với 7 ngày trước, kiểu lừa đảo tăng nhanh nhất, kênh hoặc tên miền nổi bật).
- Dòng 4–5: việc nên làm cụ thể cho đội (ví dụ chặn/báo cáo tên miền, cảnh báo người dùng trên kênh nào, rà soát luồng nào).
- CHỈ dùng con số có trong facts, chép đúng; không tự tính phần trăm hay số mới, không dự báo số.
- Chỉ nhắc tên miền có trong facts.topDomains. Không nêu tên tổ chức, ngân hàng hay người thật.
- Nếu facts.demoReports > 0 thì không cần nhắc; trang đã ghi rõ dữ liệu minh họa.`;

const SCHEMA_BAN_TIN = {
  type: 'object',
  properties: { lines: { type: 'array', items: { type: 'string' } } },
  required: ['lines'],
};

async function ban_tin(th: TongHop) {
  const facts = so_lieu_ban_tin(th);
  let ghiChu = '';
  for (let lan = 0; lan < 2; lan++) {
    const raw = (await goi_gemini(SYSTEM_BAN_TIN + ghiChu, [{ type: 'text', text: `facts = ${JSON.stringify(facts)}` }], SCHEMA_BAN_TIN)) as {
      lines?: unknown;
    };
    const lines = (Array.isArray(raw?.lines) ? raw.lines : [])
      .filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
      .map((l) => l.replace(/\*\*/g, '').replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim().slice(0, 300))
      .slice(0, 5);
    const la = so_la(lines.join('\n'), facts);
    const khongDau = lines.some(thieu_dau);
    if (lines.length === 5 && la.length === 0 && !khongDau) return { lines, facts };
    console.error('Ban tin bi loai', lines.length, la, khongDau);
    ghiChu =
      `\nLần trước bạn viết ${lines.length} dòng` +
      (la.length ? `, dùng số không có trong facts (${la.join(', ')})` : '') +
      (khongDau ? ', và viết tiếng Việt KHÔNG DẤU' : '') +
      '. Viết lại đúng 5 dòng tiếng Việt có dấu đầy đủ, chỉ dùng số trong facts.';
  }
  throw new LoiAI('AI chưa viết được bản tin đúng số liệu. Bạn bấm thử lại nhé.', 502);
}

/** Bản tin đã lưu gần nhất, kèm số giây còn phải chờ để tạo bản mới. */
async function ban_tin_da_luu(now: Date): Promise<BanTin | null> {
  const bt = await ban_tin_gan_nhat();
  return bt ? { lines: bt.lines, taoLuc: bt.created_at, moi: false, taoMoiSauGiay: giay_cho_ban_tin(bt.created_at, now) } : null;
}

/** Trong 10 phút sau bản gần nhất thì trả bản đã lưu; quá 10 phút mới gọi Gemini và lưu bản mới. */
async function ban_tin_gioi_han(): Promise<BanTin> {
  const now = new Date();
  const daLuu = await ban_tin_da_luu(now);
  if (daLuu && daLuu.taoMoiSauGiay > 0) return daLuu;
  const { lines, facts } = await ban_tin(await tong_hop_moi());
  const taoLuc = await luu_ban_tin(lines, facts);
  return { lines, taoLuc, moi: true, taoMoiSauGiay: giay_cho_ban_tin(taoLuc, new Date()) };
}

export async function GET(request: Request): Promise<Response> {
  try {
    const now = new Date();
    const laAdmin = dung_ma_admin(new URL(request.url).searchParams.get('admin'), process.env.OPS_ADMIN_CODE);
    const [th, banTin] = await Promise.all([tong_hop_moi(), ban_tin_da_luu(now).catch(() => null)]);
    return Response.json({ ...th, laAdmin, banTin }, { headers: KHONG_CACHE });
  } catch (e) {
    console.error(e);
    return Response.json({ error: (e as Error).message || 'Không tải được bảng cảnh báo.' }, { status: 502, headers: KHONG_CACHE });
  }
}

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { action?: string; admin?: unknown };
  try {
    if (body.action === 'reset_demo') {
      // Chặn ở server: giao diện có ẩn nút cũng không đủ.
      if (!dung_ma_admin(body.admin, process.env.OPS_ADMIN_CODE)) {
        return Response.json({ error: 'Chỉ quản trị viên mới được reset dữ liệu minh họa.' }, { status: 403 });
      }
      await xoa_minh_hoa();
      await them_bao_cao(du_lieu_minh_hoa(new Date()));
      return Response.json({ ...(await tong_hop_moi()), laAdmin: true }, { headers: KHONG_CACHE });
    }
    if (body.action === 'summary') {
      return Response.json(await ban_tin_gioi_han(), { headers: KHONG_CACHE });
    }
    return Response.json({ error: 'Không rõ thao tác.' }, { status: 400 });
  } catch (e) {
    if (e instanceof LoiAI) return phan_hoi_loi(e);
    console.error(e);
    return Response.json({ error: (e as Error).message || 'Có lỗi ở server.' }, { status: 502 });
  }
}
