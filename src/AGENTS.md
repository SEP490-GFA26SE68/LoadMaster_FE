# Luật: mọi code của app (`src/`)

Đọc khi sửa code trong `src/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 2 · Tech stack

```
react 19  ·  vite  ·  typescript
tailwindcss v4           — cấu hình bằng @theme trong CSS, không có tailwind.config
@radix-ui/react-*        — primitive không giao diện
@tanstack/react-query    — data fetching, cache, optimistic update
@tanstack/react-table v9 — mọi bảng dữ liệu
react-hook-form + zod v4 — mọi form
react-router v7          — routing
recharts                 — 3 biểu đồ bảng điều khiển (LM-090, D-48), chỉ import trong
                           features/manager/DashboardCharts (tải lười); xem mục 6 "Không bịa số"
write-excel-file         — xuất báo cáo .xlsx: import('write-excel-file/browser') khi bấm (LM-090)
read-excel-file          — nhập kiện .xlsx: import('read-excel-file/browser') khi mở file (LM-093)
dnd-kit                  — kéo thả thứ tự điểm giao, ghim kiện
qrcode-generator         — mã hoá QR (MIT, không phụ thuộc) cho components/QrCode; quét QR dùng BarcodeDetector gốc
                           của trình duyệt trong components/QrScanDialog, không thêm thư viện quét
maplibre-gl              — bản đồ (FE-4b-07, D-75), khoá đúng một version; CHỈ import trong src/components/map — chạy thư viện,
                           CSS và đặt URL worker ở đúng một file maplibre-runtime.ts, hai chunk lười của bản đồ lấy từ đó (không CDN). Nền Goong qua VITE_GOONG_MAPTILES_KEY; không có khoá thì nền là lưới kèm dải chữ dưới hình nói đó là vị trí tương đối
lucide-react             — icon, KHÔNG dùng bộ khác
sonner                   — toast
```

Kiểm thử (devDependencies):

```
vitest 5                 — unit (node) và dom (jsdom), cấu hình ở vitest.config.ts
@testing-library/react   — test component qua hành vi người dùng (+ user-event, jest-dom)
@playwright/test         — E2E trình duyệt thật
```

## Mục 3 · Cấu trúc thư mục

```
src/
  features/
    trips/              danh sách, chi tiết, form chuyến, so sánh phương án
    dock-yard/          Sân kho `/san-kho` (cây chi tiết ở `features/dock-yard/AGENTS.md`)
    optimization/       chạy job, theo dõi tiến trình
    warehouse/          luồng xếp hàng ở kho
    driver/             luồng giao hàng
    manager/            dashboard
    fleet/              đội xe
    admin/              người dùng
    company-profile/    thông tin công ty `/cong-ty` của quản trị công ty
    package-pool/       kho kiện `/kien-hang` (danh sách, thêm kiện, nhập file, chi tiết kiện), loại kiện, nhãn QR `/kien-hang/nhan`,
                        tra cứu kiện `/tra-cuu-kien`
    requirements/       yêu cầu giao `/yeu-cau-giao`: danh sách, form tạo / sửa, chi tiết, đưa vào chuyến
    vehicle-types/      danh mục loại xe
    billing/            gói cước và credit của công ty `/goi-cuoc`, trang thanh toán giả lập `/thanh-toan/gia-lap`
    support/            yêu cầu hỗ trợ: màn `/ho-tro`, hộp thoại `SupportTicketDialog` của người dùng công ty, cuộc trao đổi dùng chung `TicketThread`
    contacts/           yêu cầu liên hệ của khách `/lien-he-khach` (quản trị hệ thống, hỗ trợ khách hàng): bảng, khung xử lý `ContactPanel`
  lib/                  format, helper, mock dùng chung, api client
    i18n/               từ điển vi/en (mỗi nhánh một file trong vi/, en/), provider, hook
    seo/                thẻ của trang công khai (mô tả, robots, canonical, Open Graph), JSON-LD, `robots.txt` / `sitemap.xml`
                        (`site-files.ts` không import gì — `vite.config.ts` cũng dùng)
    plan-metric-rows.ts chỉ số của bảng so phương án: thứ tự, cách viết, chiều tốt hơn, "Tốt nhất" (thuần)
  types/                type dùng từ hai feature trở lên
  test/                 setup và dữ liệu test dùng chung (setup-dom.ts, spec-13.ts, placements.ts, engine-plans.ts; `intersection-observer.ts`,
                        `match-media.ts` giả hai API trình duyệt cho test chuyển động)
tests/                  unit test của viewer3d (Vitest)
e2e/                    Playwright
```

**Đặt mock ở đâu**: mock chỉ một feature dùng thì để trong feature đó
(`features/viewer3d/benchmark.mock.ts`). Dữ liệu nghiệp vụ nhiều feature dùng chung nằm ở kho `lib/mock-db`, không
thêm mock riêng lên `lib/`.

## Mục 4 · Design tokens

### Type scale

| Bậc | Cỡ / dòng | Dùng ở |
|---|---|---|
| display | 32/40 | tiêu đề trang tài liệu |
| h1 | 24/32 | tiêu đề màn |
| h2 | 20/28 | tiêu đề mục, tiêu đề hộp thoại |
| h3 | 16/24 | tiêu đề card |
| body-lg | 16/24 | chữ thân trên tablet và điện thoại |
| body | 14/20 | chữ thân trên desktop |
| caption | 12/16 | nhãn phụ, tiêu đề cột bảng |
| lede | 13,5/22 | câu mô tả dưới tiêu đề màn (`PageHero`) |
| micro | 11/14 | nhãn trục biểu đồ, nhãn trong panel nổi |
| note | 11,5/17 | ghi chú nguồn của ô số liệu (`KpiTile`) |
| small | 13/18 | chữ phụ trong card, ghi chú đầu card, nút `sm`, mô tả toast |
| fine | 12,5/18 | chip trạng thái, gợi ý và lỗi dưới ô nhập, tooltip |

**Số liệu lớn** không nằm trong thang trên vì chúng là hình khối chứ không phải chữ đọc:
`18px` mã kiện trên header · `22px` mã chuyến · `40px` tỷ lệ lấp đầy trong hộp thoại — JetBrains Mono.
Số KPI `26px` dùng **Be Vietnam Pro** `tabular-nums`, không mono: mono dành cho mã và số
đo đọc trong bảng, số tổng hợp là nội dung thông thường. Không phát sinh thêm cỡ ngoài danh sách này. Ngoại lệ: các trang công khai có thêm
bốn cỡ, chỉ dùng trong `features/marketing` — `hero` 34–68 px, `section` 28–44 px, `figure` 36–52 px (`clamp`), `intro` 18/28; đã khai trong
`THEME_FONT_SIZES`. Riêng số đang chờ của `SupportIdlePanel` (`/ho-tro`) dùng `figure`.

**Token cỡ chữ và `cn()`** (LM-055): `cn()` trong `lib/utils.ts` dùng
tailwind-merge đã khai báo các cỡ chữ của `@theme` (`display`, `h1`, `h2`, `h3`, `body-lg`, `body`,
`caption`, `micro`, `note`, `lede`). Thiếu khai báo thì tailwind-merge coi `text-body` là màu chữ và **bỏ mất `text-white`**
của nút. Thêm token `--text-*` mới vào `@theme` thì phải thêm tên vào `THEME_FONT_SIZES`.

## Mục 6 · Đơn vị nghiệp vụ

- Code không được thêm giá trị mm. `src/domain`, engine 3D, editor, màn kho và tài xế dùng cm (màn kho, tài xế đọc revision đã duyệt qua
  `adaptResult`); kiểu điều khiển viewer nằm ở `viewer3d/viewer-types.ts`.

## Mục 9 · Quy ước code

```
Component React     PascalCase, file trùng tên component   LoadPlanViewer.tsx
Hook                bắt đầu bằng use                       useOptimizationJob
Hàm xử lý sự kiện   tiền tố handle                         handleApprovePlan
Biến, hàm           camelCase
Type, Interface     PascalCase, không tiền tố I            Placement, VehicleSpec
Hằng số             UPPER_SNAKE_CASE
Đường dẫn route     slug tiếng Việt không dấu              /chuyen/:tripId/phuong-an
```

## Mục 9 · Kiểm thử

- `pnpm test` chạy Vitest: project `unit` (node) cho `tests/**/*.test.ts` và `src/**/*.test.ts`;
  project `dom` (jsdom + React Testing Library) cho `src/**/*.dom.test.tsx`, setup ở `src/test/setup-dom.ts`.
  Ở máy dev chỉ chạy file test liên quan (`pnpm exec vitest run <file>`); bộ đầy đủ để CI chạy.
- Project `dom` chờ tối đa 15 giây mỗi test (màn đi cả luồng người dùng chạy song song cả bộ, LM-085).
