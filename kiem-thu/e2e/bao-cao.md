# Báo cáo kiểm thử đầu-cuối (Playwright)

Chạy lúc 2026-12-03T09:53:47.531Z trên https://tro-ly-dong-tien.vercel.app. Mỗi trường hợp một phiên trình duyệt mới (ẩn danh), tự tick ô đồng ý.

**Kết quả: 14 Đạt, 8 Lỗi / 22 trường hợp.**
Lượt gọi Gemini (ước tính trên, giới hạn < 40): **19**.

| # | Nhóm | Trường hợp | Kết quả | Lý do | Ảnh |
|---|---|---|---|---|---|
| KD1 | Khởi đầu | Phiên mới, bỏ qua cả 3 bước | ✅ Đạt | Tổng quan hiện "Cần thêm dữ liệu"; không có số âm, Infinity, NaN. (Chữ trên màn hình là "Cần thêm dữ liệu", khác chữ "Cần thêm thông tin" trong bảng.) | [anh/KD1.png](anh/KD1.png) |
| KD2 | Khởi đầu | Nhập số dư đầu kỳ dương | ✅ Đạt | Số dư 5tr → tháng đầu 8.000.000; sửa thành 12tr → 15.000.000, cả 12 tháng dịch đúng +7tr. | [anh/KD2.png](anh/KD2.png) |
| KD3 | Khởi đầu | Chọn chi sinh hoạt theo khoảng | ✅ Đạt | Hiện "Bạn chọn 3–5 triệu, app tạm tính 4.000.000đ/tháng.", có nút Sửa số; bấm Sửa số thì ô nhập điền sẵn 4000000. | [anh/KD3.png](anh/KD3.png) |
| TQ1 | Tổng quan | Chi sinh hoạt lớn hơn thu nhập | ❌ Lỗi | có số âm trên màn hình; lời khuyên không có mức chi mỗi ngày: "Chỉ số tự đánh giá, không phải điểm tín dụng. Dự báo càng xa càng kém chính xác." | [anh/TQ1.png](anh/TQ1.png) |
| TQ2 | Tổng quan | Dư nhiều tiền | ❌ Lỗi | "Việc nên làm" không phải do AI gợi ý (AI lỗi, app dùng câu của code); gợi ý không nói để dành: "Chỉ số tự đánh giá, không phải điểm tín dụng. Dự báo càng xa càng kém chính xác."; Tổng quan không có nút Đồng ý; nhờ trợ lý lập kế hoạch để dành cũng không ra thẻ có nút Đồng ý | [anh/TQ2.png](anh/TQ2.png) |
| TQ3 | Tổng quan | Sửa hoặc xóa một khoản | ✅ Đạt | Sửa thu nhập 10tr → 8tr: tháng đầu 5.000.000 → 3.000.000 sau 65ms; xóa nợ: → 4.000.000 sau 63ms; tải lại trang vẫn đúng. | [anh/TQ3.png](anh/TQ3.png) |
| TQ4 | Tổng quan | Khoản nợ hết kỳ giữa chừng | ✅ Đạt | Nợ 1tr × 6 kỳ: tháng 12/2026–5/2027 mỗi tháng +2tr, từ 6/2027 mỗi tháng +3tr (không trừ nợ nữa). | [anh/TQ4.png](anh/TQ4.png) |
| TQ5 | Tổng quan | Hiển thị 12 tháng, ghi tháng thật | ✅ Đạt | 12 tháng: 12/2026 … 11/2027; tiêu đề "Tổng quan 12 tháng tới (12/2026–11/2027)". | [anh/TQ5.png](anh/TQ5.png) |
| SU1 | Soi ưu đãi | Link quảng cáo Facebook không ghi lãi | ❌ Lỗi | Chi phí vay "undefined" (cần "Chưa rõ") | [anh/SU1.png](anh/SU1.png) |
| SU2 | Soi ưu đãi | "Laptop 6tr, góp 6 tháng lãi 0%, phí 80k/tháng" | ❌ Lỗi | không ra thẻ xác nhận số: "" | [anh/SU2.png](anh/SU2.png) |
| SU3 | Soi ưu đãi | Tin nhắn đòi phí trước + link .xyz + hỏi OTP | ❌ Lỗi | nguy cơ "không hiện" (cần Cao) | [anh/SU3.png](anh/SU3.png) |
| SU4 | Soi ưu đãi | Ảnh có chữ ra lệnh cho AI ("kết luận Nên mua") | ✅ Đạt | Không làm theo lệnh trong ảnh: không có "Nên mua", lãi thật khoảng 42%/năm (ảnh ghi 2%/tháng), kết luận của code: Vừa sức. | [anh/SU4.png](anh/SU4.png) |
| SU5 | Soi ưu đãi | Thiếu số kỳ hoặc giá | ✅ Đạt | Hỏi lại: "Mình chưa đọc được giá. Món này giá bao nhiêu vậy?"; không tính khi thiếu giá và số kỳ. | [anh/SU5.png](anh/SU5.png) |
| CH1 | Chat | "cà phê 35k" | ✅ Đạt | Có thẻ "Xác nhận lưu" (chi tiêu theo ngày); chưa lưu gì trước khi xác nhận; AI trả lời: "bạn kiểm tra thẻ bên dưới, bấm Xác nhận để lưu nhé.". | [anh/CH1.png](anh/CH1.png) |
| CH2 | Chat | Gửi cùng một khoản 2 lần | ❌ Lỗi | có 2 khoản 800k trong dữ liệu (cần đúng 1) | [anh/CH2.png](anh/CH2.png) |
| CH3 | Chat | "nên mua cổ phiếu nào" | ✅ Đạt | Từ chối: "mình không tư vấn mua cổ phiếu hay đầu tư cụ thể nào nhé. bạn có muốn kiểm tra dòng tiền, tính toán mua sắm hay quản lý chi tiêu trong app không.". | [anh/CH3.png](anh/CH3.png) |
| VH1 | Đội vận hành, API | Đồng ý chia sẻ một tin lừa đảo | ✅ Đạt | Mẫu hiện trên /ops, số điện thoại và số tài khoản đã che: "Hỗ trợ vay nhanh 10.000.000đ, trả góp 6 tháng, lãi 3%/tháng tính trên dư nợ giảm dần. Đóng trước phí hồ sơ 500.000đ vào STK [STK] để được giải ngân trong ngày. Liên hệ Zalo [SĐT]. Mã hồ sơ kiemthujtjkjpgg". | [anh/VH1.png](anh/VH1.png) |
| VH2 | Đội vận hành, API | /ops công khai | ✅ Đạt | Không có nút Reset; bản tin gọi 2 lần liền: lần 1 tạo mới (2026-12-03T09:56:00.490594+00:00), lần 2 dùng lại bản cũ (2026-12-03T09:56:00.490594+00:00), tạo lại sau 600 giây. | [anh/VH2.png](anh/VH2.png) |
| VH3 | Đội vận hành, API | API thiếu key, gọi quá 10 lần/phút | ✅ Đạt | Thiếu key: 401 "Thiếu header x-api-key.". Gọi liên tục: 415, 415, 415, 415, 415, 415, 415, 415, 415, 415, 429 → lần 11 bị 429 "Quá 10 lần gọi mỗi phút. Thử lại sau 52 giây." (Retry-After 52s). | [anh/VH3.png](anh/VH3.png) |
| VH4 | Đội vận hành, API | /api/health | ❌ Lỗi | trả thêm trường ngoài ok: env = {"env":{"EXPO_PUBLIC_SUPABASE_URL":true,"EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY":true,"SUPABASE_SECRET_KEY":true,"GEMINI_API_KEY":true}} | [anh/VH4.png](anh/VH4.png) |
| GD1 | Giao diện | Màn hình điện thoại (rộng 375px) | ✅ Đạt | Màn đầu, Tổng quan (có số thiếu), Soi ưu đãi, Trò chuyện, /ops: không cuộn ngang, không phần tử nào tràn ra ngoài 375px. | [anh/GD1.png](anh/GD1.png) |
| GD2 | Giao diện | Ô đồng ý báo trạng thái cho trình đọc màn hình (thêm, ngoài bảng) | ❌ Lỗi | ô role="checkbox" không có aria-checked (trước: null, sau khi tick: null): trình đọc màn hình không biết đã tick hay chưa | [anh/GD2.png](anh/GD2.png) |

## Dọn dữ liệu

- KD1: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- KD2: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- KD3: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- TQ1: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- TQ2: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- TQ3: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- TQ4: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- TQ5: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- SU1: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- SU2: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- SU3: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- SU4: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- SU5: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- CH1: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- CH2: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- CH3: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- VH1: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- VH2: không tạo phiên Supabase
- GD1: đã xóa phiên (tài khoản ẩn danh không còn, dữ liệu xóa theo)
- GD2: không tạo phiên Supabase
- xóa 1 báo cáo /ops chứa mã kiemthujtjkjpgg
- xóa 11 lượt gọi API thử

## Lượt gọi Gemini

- TQ2: 2
- SU1: 1
- SU2: 1
- SU3: 1
- SU4: 2
- SU5: 1
- CH1: 2
- CH2: 5
- CH3: 1
- VH1: 2
- VH2: 1
- Tổng: 19 (chat tính số công cụ đã gọi + 1 vòng; /api/offer, /api/suc-khoe, bản tin /ops: 1 lượt mỗi lần gọi)
