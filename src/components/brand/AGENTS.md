# Luật: logo và Lumo (`src/components/brand/`)

Đọc khi sửa code trong `src/components/brand/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 5 · Luật thành phần

### Thương hiệu

Nguồn: `design/brand/` (`source/` là file người dùng giao; `logo-mark*.svg`, `logo-horizontal*.png` là bản xuất). Kế hoạch và quyết định (LM-105):
[LM-105](../../../docs/issues/LM-105-thuong-hieu.md).

- **Logo** là biểu tượng khối (nắp · chữ L · chữ n) dựng lại bằng SVG: `components/brand/LogoMark.tsx` (`tone` `color` nền sáng · `dark`
  nền tối, chữ n trắng · `mono` `currentColor` cho giấy in) và `components/brand/Logo.tsx` (biểu tượng + chữ "LoadMaster" Archivo 700 +
  khẩu hiệu tuỳ chọn, `role="img"`, trong liên kết đã có nhãn thì `decorative`). Ba màu `--logo-sky`, `--logo-blue`, `--logo-navy`
  **chỉ dùng trong logo** — giao diện vẫn cyan; logo giữ màu xanh gốc.
- Khẩu hiệu "Plan smarter. Load further." (`BRAND_TAGLINE`) và tên linh vật **Lumo** là tên riêng: tiếng Anh ở mọi ngôn ngữ, không vào
  từ điển. Khẩu hiệu viết như câu, không viết hoa giãn chữ như bản gốc (luật "Cấm tuyệt đối").
- Chỗ đặt: thanh điều hướng, màn đăng nhập (logo ngang + khẩu hiệu), màn lỗi / 404 / 403, trang tài liệu (`BrandCard` ở `/thanh-phan`),
  `favicon.svg` (chữ n đổi trắng khi tab tối), `apple-touch-icon.png`, `icon-192/512.png`, `manifest.webmanifest`, README; bản
  `mono` ở góc **nhãn QR** (in đen trắng dán lên kiện) và đầu **báo cáo chuyến bản in**; thanh màn chính của kho (`/kho`). **Không** đặt
  logo ở thanh của tài xế (điện thoại 360–390 px: tiêu đề gãy ba dòng) và ở thanh phiên xếp / điểm giao (một thao tác mỗi màn).
- Nhỏ nhất 16 px; chừa trống quanh logo ít nhất một phần tư chiều cao biểu tượng. Không đổ bóng, không đặt logo trong ô màu.
- **Lumo** (`components/brand/Lumo.tsx`, `pose`; ảnh WebP 320 px khoảng 20 KB mỗi tư thế ở `src/assets/brand/lumo/`, tải theo màn):
  mỗi tư thế **một nghĩa cố định** — `greet` chào (đăng nhập) · `empty` chưa có dữ liệu (danh sách rỗng) · `notFound` không tìm thấy (404)
  · `error` có sự cố (lỗi tải, 403, lỗi render, chuyến đã huỷ ở kho / tài xế) · `done` xong việc lớn (kho xếp xong, tài xế giao xong; kèm
  dấu tích `LumoDone` của `components/DoneMark`, chỉ vẽ khi việc vừa xong — `useDoneMoment` —, mở lại màn thì đứng sẵn)
  · `warehouseWaiting` kho chờ hàng · `driverWaiting` tài xế chờ chuyến. Bảy tư thế **chỉ của các trang công khai** (riêng `explain`, `idea`, `wink` còn là ảnh đại diện của trợ lý trong ứng dụng): toàn thân `point`
  chỉ vào việc đang diễn ra · `carry` mang kiện · `scan` đối chiếu kiện · `tablet` phương án trên máy tính bảng; bán thân ló lên trên một
  cạnh ngang `explain` giải thích · `idea` gợi ý · `wink` mời liên hệ. Ảnh không lật gương (mũ và áo có chữ). Trạng thái rỗng dùng `EmptyState mascot`
  (`compact` 96 px trong card); `ErrorScreen` bắt buộc `mascot`; `WarehouseEmpty` / `DriverNotice` mặc định tư thế chờ. Luôn `alt=""` +
  `aria-hidden`, không động — trừ trang giới thiệu, nơi Lumo đổi tư thế và bong bóng `LumoSays` gõ chữ một lần (lời trong bong bóng là
  nội dung đọc được, ảnh vẫn `aria-hidden`). Trợ lý "Hỏi Lumo" (trang công khai và trong ứng dụng) dùng Lumo bán thân làm ảnh đại diện trong ô vuông bo
  góc (`AssistantAvatar`): `wink` ở nút mở, `explain` ở đầu khung chat và cạnh câu trả lời, `idea` ở màn chào — đứng yên, `aria-hidden`. **Không** ở bảng, form, Planner, bảng điều khiển (kể cả kỳ không có dữ liệu), toast, hộp thoại; ở màn kho và
  tài xế chỉ màn rỗng, màn lỗi và màn xong việc.
