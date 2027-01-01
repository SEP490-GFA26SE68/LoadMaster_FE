# Luật: SEO (`src/lib/seo/`)

Đọc khi sửa code trong `src/lib/seo/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **SEO** (`lib/seo/`): `index.html` mang thẻ mô tả, Open Graph, Twitter và ảnh chia sẻ `public/og-image.png` (1.200 × 630); `usePageMeta`
  (`app/route-title.ts`, cùng nhịp với tiêu đề tab) đặt mô tả (nhánh `seo`), `robots`, `canonical` và `og:url` theo route. Chỉ năm trang được
  lập chỉ mục (`SEO_PAGES` ở `lib/seo/site-files.ts`): `/gioi-thieu`, `/bang-gia`, `/chinh-sach-bao-mat`, `/dieu-khoan-su-dung`,
  `/phuong-an-mau` (khi route đó có) — mọi màn khác (đăng nhập, đăng ký, trong ứng dụng, 403, 404) `noindex`. Tên miền không viết
  trong code: `VITE_SITE_URL` (tuỳ chọn, `lib/site-config.ts`) bật `canonical`, `og:url`, ảnh chia sẻ tuyệt đối và `sitemap.xml`; plugin
  `seo` của `vite.config.ts` sinh `robots.txt` (luôn) và `sitemap.xml` (khi có `VITE_SITE_URL`). JSON-LD: `SoftwareApplication` ở trang giới
  thiệu và `FAQPage` từ Hỏi đáp (`FaqStructuredData`) — không đánh giá, giá, email hay số điện thoại.
