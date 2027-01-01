# Luật: chân trang công khai (`src/features/marketing/footer/`)

Đọc khi sửa code trong `src/features/marketing/footer/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **Chân trang công khai** (`PublicFooter`, `marketing/footer/`): dải đường có xe tải chạy vào một lần, khối thương hiệu (logo, khẩu
  hiệu, nút tới form liên hệ, ngôn ngữ), bốn cột — Sản phẩm (ba neo của trang giới thiệu, Bảng giá, Phương án mẫu 3D) · Dành cho (năm vai trò công ty, là
  chữ) · Hỗ trợ (Hỏi đáp → `#hoi-dap`, Liên hệ tư vấn → `#lien-he`, Chính sách bảo mật → `/chinh-sach-bao-mat`, Điều khoản sử dụng →
  `/dieu-khoan-su-dung`; hàng cuối không lặp lại hai liên kết pháp lý) · Tài khoản ("Đăng nhập" hay "Vào ứng dụng"; khách có thêm hai lối đăng ký khi nối backend)
  — và nút "Lên đầu trang", cùng hàng với bản quyền và phiên bản của web ("Phiên bản v1.5.0" — `APP_VERSION` của `lib/app-version.ts`, Vite thay bằng `version` của `package.json` lúc build; lên phiên bản là sửa `package.json`) ở mọi bề rộng. Dưới 640 px không có câu mô tả của khối thương hiệu và cột "Dành cho"
  (phần "Một chuyến, bốn màn" đã nói các vai trò). Cột chỉ chứa liên kết tới thứ **đang có**. Thông tin liên hệ của công ty ở `lib/site-info.ts` (`SITE_INFO`):
  email, số điện thoại, địa chỉ, mã số thuế đều `null` tới khi chủ sản phẩm đưa số thật, và chân trang không vẽ dòng nào cho giá trị `null`
  — không viết email hay số điện thoại chưa xác nhận vào code.
