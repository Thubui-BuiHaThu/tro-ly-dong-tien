import { useMemo } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FONT_TIEU_DE, type Mau, taoStyles } from '../giao_dien';
import { GIOI_HAN_MOI_PHUT } from '../gioi_han';
import { type DaDoc, doc_dong_tien, ket_qua_quet } from '../quet';

const BASE = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://tro-ly-dong-tien.vercel.app';

const DONG_TIEN_MAU = {
  monthlyIncome: 10000000,
  monthlyFixedCosts: 3500000,
  monthlyLivingCosts: 3500000,
  startingBalance: 0,
  debts: [
    { name: 'Điện thoại trả sau', monthlyPayment: 1500000, monthsLeft: 4 },
    { name: 'Khóa tiếng Anh', monthlyPayment: 1000000, monthsLeft: 3 },
  ],
};

const CHU_MAU = 'Laptop 6tr, trả góp 6 tháng lãi 0%, phí dịch vụ 80k/tháng';

// Phần AI đọc được từ CHU_MAU (giống kết quả thật của bước đọc); phần còn lại do chính code của API tính.
const DOC_MAU: DaDoc = {
  status: 'ok',
  question: '',
  missing: [],
  offer: { product: 'Laptop', price: 6000000, months: 6, interestRate: 0, interestBasis: 'none', monthlyFee: 80000, upfrontFee: 0, promises: ['lãi 0%'] },
  monthlyPaymentStated: 0,
  interestBasisRead: 'none',
  redFlags: [],
  sourceText: CHU_MAU,
};

const curlChu = `export MEME_API_KEY="<key demo được cấp>"

curl -s -X POST ${BASE}/api/v1/scan \\
  -H "x-api-key: $MEME_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "text": "${CHU_MAU}",
    "cashflow": ${JSON.stringify(DONG_TIEN_MAU, null, 2).replace(/\n/g, '\n    ')}
  }'`;

const curlAnh = `# Ảnh chụp quảng cáo hoặc tin nhắn (JPG, PNG, WEBP, HEIC; base64 tối đa khoảng 4 MB)
printf '{"imageBase64":"%s","mimeType":"image/jpeg"}' "$(base64 -w0 quangcao.jpg)" \\
  | curl -s -X POST ${BASE}/api/v1/scan \\
      -H "x-api-key: $MEME_API_KEY" \\
      -H "Content-Type: application/json" \\
      --data-binary @-`;

const curlTin = `curl -s -X POST ${BASE}/api/v1/scan \\
  -H "x-api-key: $MEME_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"text": "Vay 30tr duyet ngay, chuyen phi ho so 1tr5 truoc de giai ngan, gui ma OTP cho nhan vien, vao vaynhanh-24h.xyz"}'`;

const BODY: [string, string, string][] = [
  ['text', 'chuỗi, tuỳ chọn*', 'Chữ của quảng cáo trả góp, lời mời vay hoặc tin nhắn (tối đa 5.000 ký tự).'],
  ['imageBase64', 'chuỗi, tuỳ chọn*', 'Ảnh chụp, mã base64 (chấp nhận cả dạng data:image/...;base64,...).'],
  ['mimeType', 'chuỗi, tuỳ chọn', 'image/jpeg (mặc định), image/png, image/webp, image/heic, image/heif.'],
  ['cashflow', 'object, tuỳ chọn', 'Dòng tiền hàng tháng của người dùng. Có thì API trả thêm kết luận Vừa sức / Căng / Vượt sức. Thu nhập hoặc chi sinh hoạt bằng 0 thì verdict là null kèm ghi chú.'],
  ['cashflow.monthlyIncome', 'số (đồng)', 'Thu nhập mỗi tháng.'],
  ['cashflow.monthlyFixedCosts', 'số (đồng)', 'Chi cố định mỗi tháng (nhà, điện nước, đi lại...).'],
  ['cashflow.monthlyLivingCosts', 'số (đồng)', 'Chi sinh hoạt định tiêu mỗi tháng.'],
  ['cashflow.startingBalance', 'số (đồng), tuỳ chọn', 'Số dư hiện có (số dư đầu kỳ của dự báo), mặc định 0 (tính từ 0đ).'],
  ['cashflow.debts[]', 'mảng, tuỳ chọn', 'Tối đa 20 khoản: { name?, monthlyPayment, monthsLeft (1–120) }.'],
];

const TRA_VE: [string, string][] = [
  ['status', '"ok" hoặc "need_more_info" (thiếu giá, số kỳ hoặc cách tính lãi).'],
  ['question, missing', 'Câu hỏi lại người dùng và các ô còn thiếu khi need_more_info.'],
  ['extracted', 'Số AI đọc được: sản phẩm, giá, số kỳ, lãi %/tháng, cách tính lãi, phí mỗi tháng, phí trả trước, lời hứa.'],
  ['realCost', 'Do code tính: các kỳ trả, tổng trả, tiền trả thêm, lãi năm thật (%). null nếu chưa đủ số.'],
  ['redFlags, domains', 'Dấu hiệu lừa đảo (đòi phí trước, hỏi OTP/mật khẩu, giả danh ngân hàng/tổ chức, hứa duyệt chắc chắn, link lạ, khác) và tên miền trong nội dung.'],
  ['fraudRisk', 'Nguy cơ lừa đảo, theo dấu hiệu: thap / trung_binh / cao, điểm, kiểu lừa đảo nghi ngờ và các tín hiệu đã cộng điểm. sourceNote: nội dung nhân danh một tổ chức mà không thấy dấu hiệu bất thường thì nhắc tự kiểm tra nguồn; claimedSender: tổ chức nội dung tự xưng.'],
  ['borrowingCost', 'Chi phí vay, theo lãi năm thật: dưới 10% thap, 10–20% trung_binh, trên 20% cao (ngưỡng do đội MeMe FinGuard đặt). null nếu chưa tính được lãi.'],
  ['verdict', 'Chỉ khi gửi cashflow có thu nhập và chi sinh hoạt: code buy / consider / not_yet, label Vừa sức / Căng / Vượt sức, dự báo 12 tháng: monthLabels (tháng thật, phần tử đầu là tháng hiện tại, ví dụ "12/2026"), số dư cuối tháng (balancesEnd) và trường hợp xấu (balancesEndWorstCase: chi sinh hoạt +15%, giả định của đội; buy chỉ khi trường hợp xấu không tháng nào âm), tháng âm (negativeMonths, số thứ tự 1–12), shortfalls (tháng thiếu tiền: thisMonth là phần thiếu thêm trong tháng, cumulative là tổng thiếu cộng dồn, đều là số dương), sức khỏe tài chính từng tháng (kèm label tháng thật), tháng rơi vào Báo động, phương án chờ mua trả thẳng (kèm monthLabel). Dự báo càng xa càng kém chính xác.'],
  ['notes', 'Ghi chú cho bên tích hợp.'],
];

const LOI: [string, string, string][] = [
  ['401', 'missing_api_key / invalid_api_key', 'Thiếu header x-api-key hoặc key sai.'],
  ['400', 'invalid_json / invalid_input / invalid_cashflow', 'Body sai; message nói rõ ô nào sai.'],
  ['413', 'payload_too_large', 'Ảnh quá lớn.'],
  ['415', 'unsupported_media_type', 'Thiếu Content-Type: application/json.'],
  ['422', 'ai_refused', 'AI từ chối xử lý nội dung.'],
  ['429', 'rate_limited', `Quá ${GIOI_HAN_MOI_PHUT} lần/phút cho mỗi key. Có header Retry-After (giây).`],
  ['429', 'ai_quota', 'Hết lượt AI miễn phí của bản demo. Có Retry-After nếu là giới hạn theo phút.'],
  ['502 / 503', 'ai_unavailable / rate_limit_unavailable', 'Dịch vụ phía sau tạm lỗi; thử lại sau.'],
];

function Code({ children }: { children: string }) {
  const styles = useStyles();
  return (
    <ScrollView horizontal style={styles.codeKhung} contentContainerStyle={styles.codeTrong}>
      <Text style={styles.code} selectable>
        {children}
      </Text>
    </ScrollView>
  );
}

function Bang({ cot, hang, rong }: { cot: string[]; hang: string[][]; rong: number[] }) {
  const styles = useStyles();
  return (
    <View>
      <View style={[styles.hang, styles.hangDau]}>
        {cot.map((c, i) => (
          <Text key={c} style={[styles.th, { flex: rong[i] }]}>
            {c}
          </Text>
        ))}
      </View>
      {hang.map((h, j) => (
        <View key={j} style={styles.hang}>
          {h.map((o, i) => (
            <Text key={i} style={[styles.td, i === 0 && styles.ma, { flex: rong[i] }]} selectable>
              {o}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Trang /developers: mô tả API công khai POST /api/v1/scan. Không hiện key thật. */
export function TrangNhaPhatTrien({ onVe }: { onVe: () => void }) {
  const styles = useStyles();
  const viDu = useMemo(() => JSON.stringify(ket_qua_quet(DOC_MAU, doc_dong_tien(DONG_TIEN_MAU)), null, 2), []);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Pressable onPress={onVe}>
        <Text style={styles.link}>← Về app MeMe FinGuard</Text>
      </Pressable>
      <Text style={styles.h1}>API soi ưu đãi và tin nhắn (bản demo)</Text>
      <Text style={styles.muted}>
        Gửi chữ hoặc ảnh của một quảng cáo trả góp, lời mời vay hay tin nhắn. API đọc các con số, tính lãi năm thật, tìm dấu hiệu lừa
        đảo, trả hai nhãn riêng “Nguy cơ lừa đảo” và “Chi phí vay”; nếu kèm dòng tiền hằng tháng thì kết luận Vừa sức / Căng / Vượt sức. Dùng đúng phần đọc và phần tính
        của app MeMe FinGuard.
      </Text>

      <View style={styles.card}>
        <Text style={styles.h2}>Gọi API</Text>
        <Code>{`POST ${BASE}/api/v1/scan\nx-api-key: <key demo>\nContent-Type: application/json`}</Code>
        <Text style={styles.p}>
          • Key demo do đội MeMe FinGuard cấp riêng, không đăng trên trang này. Giữ key ở server của bạn, đừng nhúng vào app hay web
          phía người dùng.
        </Text>
        <Text style={styles.p}>• Giới hạn {GIOI_HAN_MOI_PHUT} lần gọi mỗi phút cho mỗi key. Mỗi lần trả header X-RateLimit-Remaining.</Text>
        <Text style={styles.p}>• Một lần gọi mất khoảng 2–6 giây vì có bước AI đọc nội dung.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Body gửi lên</Text>
        <Bang cot={['Trường', 'Kiểu', 'Ý nghĩa']} hang={BODY} rong={[3, 2, 5]} />
        <Text style={styles.nho}>* Cần ít nhất một trong text hoặc imageBase64. Mọi số tiền tính bằng đồng.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Ví dụ curl</Text>
        <Text style={styles.p}>Ưu đãi trả góp, kèm dòng tiền:</Text>
        <Code>{curlChu}</Code>
        <Text style={styles.p}>Ảnh chụp:</Text>
        <Code>{curlAnh}</Code>
        <Text style={styles.p}>Tin nhắn nghi lừa đảo (không cần dòng tiền):</Text>
        <Code>{curlTin}</Code>
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Ví dụ JSON trả về</Text>
        <Text style={styles.p}>Cho ví dụ curl đầu tiên (Laptop 6 triệu, trả góp 6 tháng, “lãi 0%” nhưng phí 80.000đ/tháng):</Text>
        <Code>{viDu}</Code>
        <Bang cot={['Trường', 'Ý nghĩa']} hang={TRA_VE} rong={[2, 6]} />
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Lỗi</Text>
        <Code>{`{ "error": { "code": "rate_limited", "message": "Quá ${GIOI_HAN_MOI_PHUT} lần gọi mỗi phút. Thử lại sau 12 giây." } }`}</Code>
        <Bang cot={['HTTP', 'code', 'Khi nào']} hang={LOI} rong={[1, 3, 4]} />
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Kịch bản tích hợp cho ví điện tử</Text>
        <Text style={styles.h3}>1. Trước khi người dùng bấm thanh toán trả góp</Text>
        <Text style={styles.p}>
          1) Người dùng chọn “Thanh toán trả góp” cho một đơn hàng. 2) Server của ví gửi chữ của gói trả góp (giá, số kỳ, lãi, phí) và
          dòng tiền mà người dùng đã đồng ý chia sẻ tới /api/v1/scan. 3) Ví hiện trên màn xác nhận: lãi năm thật, tổng tiền trả thêm, và
          kết luận. 4) Nếu verdict.code là not_yet hoặc có alertMonths, hiện cảnh báo trước nút thanh toán và gợi ý phương án trong
          waitAndPayCash; người dùng vẫn được quyền tiếp tục.
        </Text>
        <Code>{`if (kq.verdict?.code === 'not_yet' || kq.verdict?.alertMonths.length) hienCanhBao(kq);
hienDong('Lãi năm thật', kq.realCost.realYearlyRatePercent + '%');
hienDong('Trả thêm', kq.realCost.extraCost);
hienDong('Chi phí vay', kq.borrowingCost?.label);  // tách riêng với nguy cơ lừa đảo`}</Code>
        <Text style={styles.h3}>2. Trước khi mở link trong tin nhắn</Text>
        <Text style={styles.p}>
          1) Người dùng chạm vào một link trong tin nhắn chuyển tiền, chat hỗ trợ hay SMS mà ví nhận được. 2) Trước khi mở trình duyệt, ví
          gửi nội dung tin nhắn tới /api/v1/scan. 3) Nếu fraudRisk.level là cao: chặn mở ngay, hiện các redFlags (ví dụ “đòi phí trước khi giải
          ngân”, “hỏi mã OTP”) và tên miền trong domains; nếu trung_binh: hiện cảnh báo, cho mở sau khi người dùng xác nhận; nếu thap: mở
          bình thường.
        </Text>
        <Code>{`switch (kq.fraudRisk.level) {
  case 'cao':        return chanVaGiaiThich(kq.redFlags, kq.domains);
  case 'trung_binh': return hoiTruocKhiMo(kq.redFlags);
  default:           return moLink();
}`}</Code>
        <Text style={styles.nho}>
          Nếu API lỗi hoặc hết lượt, ví nên tiếp tục luồng bình thường (không chặn người dùng vì lỗi của API).
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Dữ liệu và giới hạn</Text>
        <Text style={styles.p}>
          • API không lưu nội dung, ảnh hay dòng tiền gửi lên; chỉ lưu thời điểm gọi và mã băm của key để đếm giới hạn mỗi phút.
        </Text>
        <Text style={styles.p}>• Nội dung được gửi tới Gemini (Google) để đọc. Đừng gửi số tài khoản, mật khẩu hay mã OTP thật.</Text>
        <Text style={styles.p}>
          • Dự báo 12 tháng; dự báo càng xa càng kém chính xác.
        </Text>
        <Text style={styles.p}>
          • Thông tin tham khảo, không phải tư vấn tài chính. Sức khỏe tài chính là chỉ số tự đánh giá, không phải điểm tín dụng.
        </Text>
        <Text style={styles.p}>• Đây là bản demo cho cuộc thi: không cam kết thời gian hoạt động, có thể đổi key hoặc giới hạn.</Text>
      </View>
    </ScrollView>
  );
}

const useStyles = taoStyles((m: Mau, k) =>
  StyleSheet.create({
    page: { padding: 16, paddingTop: 20, paddingBottom: 48, maxWidth: 960, width: '100%', alignSelf: 'center' },
    link: { ...k.link, marginBottom: 8, paddingVertical: 6 },
    h1: { ...FONT_TIEU_DE, fontSize: 30, lineHeight: 38, fontWeight: '800', color: m.hongChu, paddingRight: 52 },
    h2: k.tieuDe,
    h3: { ...FONT_TIEU_DE, fontSize: 15, fontWeight: '700', color: m.chu, marginTop: 8, marginBottom: 4 },
    muted: { ...k.muted, fontSize: 14, marginTop: 6, lineHeight: 20 },
    p: { ...k.td, marginTop: 4 },
    nho: { ...k.muted, fontSize: 12, marginTop: 6, lineHeight: 17 },
    card: { ...k.the, marginTop: 12, marginBottom: 0 },
    codeKhung: { backgroundColor: '#2A1C22', borderRadius: 16, marginVertical: 8 },
    codeTrong: { padding: 14 },
    code: { fontFamily: Platform.select({ web: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', default: 'monospace' }), fontSize: 12.5, color: '#F7EDE6', lineHeight: 18 },
    hang: { flexDirection: 'row', ...k.vach, paddingVertical: 8, gap: 8 },
    hangDau: { borderBottomColor: m.phu },
    th: { ...k.muted, fontSize: 12, fontWeight: '700', minWidth: 0 },
    td: { ...k.td, fontSize: 13, minWidth: 0, lineHeight: 18 },
    ma: { fontFamily: Platform.select({ web: 'ui-monospace, Menlo, Consolas, monospace', default: 'monospace' }), fontSize: 12.5, color: m.hongChu },
  }),
);
