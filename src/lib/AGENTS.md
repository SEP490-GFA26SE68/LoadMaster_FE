# Luật: thư viện chung, nối máy chủ (`src/lib/`)

Đọc khi sửa code trong `src/lib/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

**Trạng thái hiện tại:** mặc định toàn bộ dữ liệu là mẫu. Đặt `VITE_AUTH_SOURCE=keycloak` thì đăng nhập qua Keycloak của backend, và các
nhóm đã nối — người dùng, nhật ký, công ty, gói cước và credit, bảng lương tài xế (đơn giá, tính và chốt tháng, phiếu lương), liên hệ của khách,
yêu cầu hỗ trợ, kho kiện, màn kho xếp hàng, màn tài xế (cả Xuất phát), màn Giám sát, bảng điều khiển — đọc ghi backend thật, chuyến (danh sách,
Chi tiết, sửa, huỷ, tối ưu xếp hàng, So sánh,
Planner xem và Duyệt) theo máy chủ, đội xe và loại xe cũng đọc ghi máy chủ (thêm, sửa, xoá, bảo dưỡng; `VITE_API_FEATURES` chọn nhóm); phần máy chủ chưa có thì ẩn, chuông đọc
máy chủ khi nhóm `notifications` nối (mục 9 "Nối backend"). Kho nằm trong bộ nhớ từng tab; các tab **cùng trình duyệt** dùng chung
nó qua `BroadcastChannel` (mục 9, FE-BL-06): hai tab mở hai người dùng khác nhau thấy việc của nhau, nhưng không lưu bền (đóng hoặc tải lại
mọi tab là về seed) và không thay backend (trình duyệt hay máy khác không thấy gì). Phân quyền **giả lập ở FE** (LM-084, D-41).

## Mục 6 · Định dạng số và ngày theo ngôn ngữ

```
                 vi-VN                      en-US
Khối lượng       8.240 kg                   8,240 kg
Phần trăm        87,4%                      87.4%
Thể tích         18,4 m³                    18.4 m³
Kích thước       720 × 235 × 240 cm         720 × 235 × 240 cm
Ngày             14/09/2026                 (theo LM-027)
Giờ              14:30                      (theo LM-027)
```

`format.dayMonth` ("14/09" · "Sep 14") cắt năm khỏi mẫu ngày đầy đủ — CLDR tiếng Việt cho mẫu ngày + tháng là "dd-MM" (LM-090, LM-094).
`format.monthYear` ("10/2026" · "Oct 2026") đọc kỳ "YYYY-MM" của máy chủ, cắt ngày khỏi cùng mẫu đó (mẫu tháng + năm của vi là "tháng 10, 2026").

## Mục 9 · Nối backend

- **Cấu hình** ở `lib/backend-config.ts`, đọc từ `.env.local` (mẫu: `.env.example`): `VITE_AUTH_SOURCE` (`mock` mặc định | `keycloak`),
  `VITE_API_URL`, `VITE_API_FEATURES`, `VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM`, `VITE_KEYCLOAK_CLIENT_ID`. Giá trị lạ là lỗi lúc mở app.
  Không viết địa chỉ backend hay Keycloak thẳng trong code. Web chạy với backend ở máy phải mở đúng `http://localhost:5173` (origin backend
  cho phép).
- **Nhóm chức năng** (`BACKEND_FEATURES`): `VITE_API_FEATURES` là `all` (mặc định), `none` hoặc danh sách tên nhóm, chỉ có hiệu lực khi đăng
  nhập bằng Keycloak (kho mẫu luôn tắt hết). Mỗi `-api.ts` hỏi `usesBackend('<nhóm>')` một lần ở đầu file (`ON_BACKEND`); nhóm tắt chạy đúng
  như kho mẫu, nên CI, E2E và test cũ không đổi. Đã nối: `users`, `companies`, `billing`, `contacts`, `support`, `packages`, `driver`,
  `monitoring`, `trips`, `fleet`, `warehouse`, `notifications`, `registration`, `payroll`, `assistant` (trợ lý AI Lumo — mục 1 "Trợ lý
  Hỏi Lumo"; tắt thì Lumo trả lời bằng câu soạn sẵn và app không có nút trợ lý). Nhóm `payroll` cấu hình phiên bản đơn giá công ty,
  tính và chốt bảng lương theo tháng, đọc phiếu lương tài xế và gán tài xế cho chuyến; lương điều phối (`/api/company/dispatcher-payroll/*`, `/api/dispatcher/payroll`) và lương kho (`/api/company/warehouse-payroll/*`: lương cứng, tiền mỗi kg đã xếp, KPI tuỳ chọn, lương cứng riêng từng người từ tháng sau; KPI kho do máy chủ tự tính từ tổng kg đã xếp so với chỉ tiêu, bảng chỉ hiển thị kết quả như tài xế; phiếu của chính nhân viên kho `/api/warehouse/payroll` — kỳ chưa chốt chỉ có lương cứng, kỳ đã chốt có đủ số và từng chuyến đã xếp). Kho mẫu không có bảng lương: không có mục điều hướng, mở thẳng đường dẫn là về màn chính. `platformOps` chưa có thân hàm nào — cờ bật vẫn là kho mẫu — nên không dựa vào `usesBackend`
  của nhóm đó cho tới khi nối. Nhóm `notifications` tắt thì chuông đọc nhật ký kho mẫu nên chỉ hiện khi mọi nhóm mà thông báo của vai trò
  nói về còn là kho mẫu (`notificationsReachable`, `notifications-api.ts`; bật thì mục "Chuông thông báo" dưới). Mã chuyến chỉ là liên kết khi màn đọc chuyến cùng nguồn với màn chuyến (`tripLinkable` ở
  `trips-capabilities.ts`): chuyến nối backend thì bảng điều khiển (khi còn kho mẫu), yêu cầu giao, đội xe, kho kiện, nhật ký, chuông và tab sự cố của Giám sát
  (còn đọc kho mẫu) hiện mã chuyến dạng chữ, vì Chi tiết chuyến của máy chủ không tìm được mã của kho mẫu.
- **Hai lối nối backend cùng tồn tại** (gộp `feat/auth-keycloak`, 05/11/2026): màn nhóm đã nối sâu (chuyến, yêu cầu giao, loại xe, loại kiện, kho
  kiện, gói cước / dùng thử, công ty, hỗ trợ, liên hệ) có bản máy chủ ở `features/<tên>/backend/`; route chọn `usesBackend('<nhóm>') ? <bản máy
  chủ> : <bản kho mẫu>`, nên kho mẫu, CI và E2E chạy như cũ. Code nhóm hỏi "đã đăng nhập bằng máy chủ chưa" qua `isAuthenticated()` /
  `getCachedCurrentUser()` (`auth-api.ts`: mã người dùng, mã công ty của **backend**). Màn mới nối backend theo lối `-api.ts` + `usesBackend`.
- **Khi đăng nhập bằng backend mà dữ liệu còn là kho mẫu:** kho mẫu được đặt phiên của tài khoản mẫu cùng vai trò, nên chuyến, xe,
  kiện trên màn là của Long Bình; tên, email, vai trò là của backend. Màn đăng nhập nói rõ điều này — chỉ khi một trong `trips`, `fleet`, `packages` còn là
  kho mẫu (`SAMPLE_DATA_ON_SCREEN` ở `LoginPage`); cả ba nối máy chủ thì không có câu đó. Feature nào nối backend thì dữ
  liệu của nó đi theo token.
- **Công cụ chung:** `api()` có `get` / `post` / `put` / `patch` / `delete` (mở phong bì, trả `data`; tuỳ chọn `signal` — nơi gọi huỷ thì lời hứa
  bị từ chối bằng lý do huỷ, không phải `ApiError`, như `signal` của TanStack Query), `getRaw` (cả thân), `postForm`
  (multipart), `download` (Blob); `fetchAllPages` (`lib/api-page.ts`) chỉ trả T[] khi xác nhận đủ trang; chạm cap (mặc định50, size200) hoặc metadata sai/mất/mâu thuẫn thì throw, không trả partial như complete. Endpoint unpaged đã xác minh phải opt-in `allowUnpaged:true`. Preview cố ý chỉ đọc trang đầu dùng `fetchFirstPage` và cờ `complete`; không dùng preview thiếu trang để kết luận một mã không tồn tại. Không thay tenant/auth hoặc tự tăng cap.
  Đọc đủ rồi thì màn lọc, sắp, phân trang ở client như với kho mẫu. Chạm cap mà còn trang là lỗi `DATASET_INCOMPLETE`, metadata sai là
  `INVALID_PAGE_RESPONSE`, không cắt im lặng; cố ý chỉ đọc phần đầu (ví dụ 50 giao dịch gần nhất) thì gọi kèm `truncate`.
  Mã số của backend thành chuỗi (`String(id)`) ngay ở DTO. Mốc giờ qua `isoFromBackend` (`lib/backend-time.ts`): `LocalDateTime` không múi
  giờ là giờ Việt Nam (ngày và giờ ngăn bằng `T` hay dấu cách — `@JsonFormat("yyyy-MM-dd HH:mm:ss")`), `Instant` có `Z`; so sánh mốc giờ bằng `backendTimeMs` (`NaN` khi không đọc được) — không tự nối `+07:00` vào chuỗi của máy chủ
  (Safari đọc ra `NaN` với dạng có dấu cách hay thiếu giây). Phong bì lỗi có `code` (tên `ErrorCode` của backend) thì
  giữ mã đó; không có `code` (backend cũ, và vài lỗi backend còn bắt riêng) thì `api-client` đổi 400 (và 422) / 402 / 404 / 409 sang
  `BAD_REQUEST`, `PAYMENT_REQUIRED`, `NOT_FOUND`, `CONFLICT` (`codeOfStatus`); chỗ một mã HTTP chỉ có một nghĩa thì `withBusinessCode` đổi sang
  mã nghiệp vụ — chỉ khi không có mã. Câu của mọi mã ở nhánh `apiErrors`, màn hiện bằng `dataErrorMessage`; mã app chưa có câu thì câu theo
  loại lỗi HTTP, không phải câu "có lỗi" chung.
