# Luật: "Một chuyến, bốn màn" (`src/features/marketing/roles/`)

Đọc khi sửa code trong `src/features/marketing/roles/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **"Một chuyến, bốn màn"** (`marketing/roles/`, `LandingRoles`, `#vai-tro`, ngay sau "Một chuyến hàng"): bốn vai trò của một chuyến là bốn
  tab Radix (cao 56 px, dưới 640 px lưới 2 × 2) — điều phối viên (màn Giám sát trên máy tính: sơ đồ tuyến, chip mức hạn, nguồn "Mô phỏng",
  dòng giờ nghỉ bắt buộc, tính bằng `@/domain/routing` trên tuyến mẫu `roleRoute`), nhân viên kho (màn xếp trên máy tính bảng), tài xế (màn
  điểm giao trên điện thoại, kèm **một câu** về ứng dụng di động — không huy hiệu, liên kết cửa hàng hay QR), quản lý công ty (KPI và biểu đồ
  khối lượng theo điểm). Mỗi khung thiết bị dựng lại màn thật thu nhỏ theo `em` (`roles.css`), `aria-hidden` kèm bản chữ `sr-only`, không
  nút bấm được trong hình; bốn bảng luôn dựng và chồng một ô lưới nên đổi tab không làm trang nhảy. Số tính từ chuyến mẫu (`roles-model.ts`)
  kèm một câu nguồn, không MOCK RESULT. Cao tối đa 800 px ở 390 px.
