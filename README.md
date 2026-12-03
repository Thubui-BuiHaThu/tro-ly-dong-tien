# MeMe FinGuard

Trợ lý an toàn trả góp cho người trẻ: dán quảng cáo hoặc chụp ảnh ưu đãi để biết **lãi thật theo năm** và **dấu hiệu lừa đảo**, rồi xem **dòng tiền 12 tháng** của chính mình trước khi xuống tiền.

Bản chạy thật: https://tro-ly-dong-tien.vercel.app

> Thông tin tham khảo, không phải tư vấn tài chính. App không giữ tiền thật.

## Tính năng

| Màn | Làm được gì |
|---|---|
| **An toàn trả góp** | Dán chữ quảng cáo / tin nhắn cho vay hoặc tải ảnh (chạm, hoặc kéo thả trên web). AI đọc số; code tính lãi thật theo năm, chi phí vay, nguy cơ lừa đảo (đòi phí trước, hỏi OTP/mật khẩu, link lạ, lãi bất thường) và kết luận Vừa sức / Căng / Vượt sức trên dòng tiền của bạn. Có thể chia sẻ ẩn danh mẫu lừa đảo cho đội vận hành (mặc định không chia sẻ). |
| **Trò chuyện** | Kể khoản thu, chi, nợ bằng lời ("hôm nay tiêu 120k", "lương 9tr") hoặc hỏi "mua … được không?". Mọi khoản đều qua thẻ xác nhận, bấm mới lưu. |
| **Thống kê** | "Hôm nay bạn còn tiêu được", nhập chi tiêu theo ngày, sức khỏe tài chính 12 tháng (tháng tệ nhất, lý do, việc nên làm), bảng số dư từng tháng kèm trường hợp xấu, sửa / xóa từng khoản, xóa toàn bộ dữ liệu. |
| `/ops` | Bảng cảnh báo cho đội chống gian lận: số tổng hợp, kiểu lừa đảo tăng nhanh, mẫu tiêu biểu đã ẩn thông tin, bản tin AI. |
| `/developers` | Tài liệu API công khai `POST /api/v1/scan`. |

Giao diện: nền be, điểm nhấn hồng, thẻ kính mờ, có chế độ sáng / tối (nút 🌓). Màn rộng có thanh bên, màn điện thoại có thanh tab nổi ở đáy.

**Nguyên tắc:** AI chỉ đọc số và viết lời giải thích; mọi con số (lãi, dòng tiền, sức khỏe tài chính) do code tính và có test. Chữ trong ảnh không ra lệnh được cho app.

## Công nghệ

- **App:** Expo SDK 58, React Native 0.88, chạy web bằng react-native-web.
- **Server:** Vercel Functions trong `api/`.
- **Dữ liệu:** Supabase (Postgres). Người dùng vào bằng phiên ẩn danh, không cần email; Row Level Security cho mỗi người chỉ đọc được dữ liệu của mình.
- **AI:** Google Gemini (`gemini-3.5-flash-lite`), chỉ gọi từ server.

## Cấu trúc thư mục

```
App.tsx               Khung app: điều hướng tab, thanh bên / thanh đáy, sáng / tối
src/
  components/         Các màn và thẻ giao diện
  giao_dien.tsx       Bảng màu, font, kiểu thẻ dùng chung
  tinh_toan.ts        Dự báo 12 tháng, kết luận, sức khỏe tài chính
  soi_uu_dai.ts       Lãi thật, dấu hiệu lừa đảo
  chi_ngay.ts         Chi tiêu theo ngày, mức ước tính
  api.ts, supabase.ts Gọi server và Supabase
api/                  Hàm server (offer, chat, confirm, ops, v1/scan, ...)
supabase/migrations/  Bảng và chính sách RLS
tests/                Unit test (node:test)
kiem-thu/             Bộ chấm 32 mẫu và kiểm thử đầu-cuối Playwright
samples/              Ảnh quảng cáo mẫu để thử
docs/                 Bản demo giao diện (HTML)
```

## Chạy trên máy

Cần Node.js 22 trở lên.

```bash
npm install
cp .env.example .env.local     # rồi điền giá trị
npm run web                    # http://localhost:8081
```

`npm run web` chỉ chạy **giao diện**. Các hàm trong `api/` (đọc quảng cáo, chat, giải thích, việc nên làm, /ops) không chạy kèm, nên phần AI sẽ báo lỗi hoặc dùng câu dự phòng. Muốn đủ tính năng trên máy, chạy bằng Vercel CLI (repo đã liên kết sẵn project trong `.vercel/`):

```bash
npx vercel dev
```

### Biến môi trường

| Tên | Dùng ở | Ý nghĩa |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | app | Project URL của Supabase |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | app | Publishable key (an toàn khi lộ ra trình duyệt, đã có RLS) |
| `SUPABASE_SECRET_KEY` | server | Secret key, **không** đặt tiền tố `EXPO_PUBLIC_` |
| `GEMINI_API_KEY` | server | Key Google AI Studio |
| `SCAN_API_KEY` | server | Key cho API công khai `/api/v1/scan` |
| `OPS_ADMIN_CODE` | server | Mã admin của trang `/ops` (`/ops?admin=...`) |
| `EXPO_PUBLIC_API_URL` | app, tùy chọn | Địa chỉ server khác khi chạy thử |

Không commit `.env.local`.

### Cơ sở dữ liệu

Chạy lần lượt các file trong `supabase/migrations/` trên project Supabase (SQL Editor hoặc `supabase db push`), và bật **Anonymous sign-ins** trong Authentication.

## Deploy

Deploy lên Vercel theo `vercel.json`: build `npx expo export -p web` ra `dist/`, các đường dẫn không phải `api/` trả về `index.html`. Đặt các biến môi trường server ở trên trong Vercel Project Settings.

## Kiểm thử

```bash
# Unit test: tính toán, lãi thật, dấu hiệu lừa đảo, dữ liệu thiếu, API scan
node --import tsx --test tests/*.test.ts

# Bộ chấm 32 mẫu (so với đáp án ghi trước trong kiem-thu/dap_an.json)
node --env-file=.env.local --no-warnings --import tsx kiem-thu/chay.mts local

# Kiểm thử đầu-cuối Playwright trên production (đặt E2E_BASE để chạy nơi khác)
node --env-file=.env.local --no-warnings --import tsx kiem-thu/e2e/chay.mts
```

Báo cáo đầu-cuối và ảnh màn hình nằm ở `kiem-thu/e2e/bao-cao.md` và `kiem-thu/e2e/anh/`. Bộ đầu-cuối tự xóa phiên ẩn danh nó tạo ra, và dừng trước 40 lượt gọi Gemini để không vượt hạn mức miễn phí.

Trước khi nộp hoặc deploy, chạy thêm:

```bash
npx tsc --noEmit
npx expo lint
```

## Dữ liệu và quyền riêng tư

- Không cần tên, email hay số điện thoại; dữ liệu gắn với một phiên ẩn danh.
- Nội dung người dùng hỏi được gửi tới Google Gemini để phân tích; app nhắc không nhập mật khẩu, OTP hay số tài khoản.
- Nút **Xóa dữ liệu của tôi** xóa vĩnh viễn dữ liệu và phiên.
- Mẫu chia sẻ cho `/ops` chỉ gửi khi người dùng bấm đồng ý, đã xóa số điện thoại, số tài khoản, tên người; link chỉ giữ tên miền.
