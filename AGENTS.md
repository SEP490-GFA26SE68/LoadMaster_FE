# AGENTS.md — LoadMaster Web

Đọc file này trước khi viết bất kỳ dòng code nào trong repo.

File này là **luật sống**: khi thực tế phát triển cho thấy một luật cũ sai hoặc thiếu,
sửa luật ở đây cùng lúc với sửa code, đừng để code và luật lệch nhau. Mỗi luật mô tả trạng thái **hiện tại**; mã issue trong ngoặc (FE-6-03…)
chỉ để tìm lại lý do.

## Bảng tra: sửa vùng nào đọc file nào

Luật riêng của từng vùng nằm trong `AGENTS.md` cạnh code của vùng đó; file này giữ luật mọi vùng đều cần. Sửa code ở thư mục nào thì đọc
`AGENTS.md` của thư mục đó **và của mọi thư mục cha**; thêm hay sửa luật của một vùng thì sửa ở file của vùng đó. Số mục 1–13 giữ nguyên, file
con ghi lại số mục. Tên thư mục viết trần (`driver/`) là thư mục trong `src/features/`.

| Việc | Luật nằm ở |
|---|---|
| Mọi code trong `src/`; màn, hook, `-api.ts` | `src/`; `src/features/` |
| Nút, ô nhập, chip, thẻ, hộp thoại, bảng, tiêu đề màn; logo và Lumo; bản đồ | `src/components/`; `src/components/brand/`; `src/components/map/` |
| Token màu, font, bảng thời lượng chuyển động (`src/index.css`) | `src/app/design-system/` |
| Thanh điều hướng, khung ứng dụng, route, màn lỗi | `src/app/` |
| Cấu hình nối máy chủ, định dạng số; từ điển; SEO | `src/lib/`; `src/lib/i18n/`; `src/lib/seo/` |
| Kho mẫu: chuyến, kiện, yêu cầu giao, đối chiếu, seed | `src/lib/mock-db/` |
| Phép tính thuần; bộ tối ưu mẫu; bản nhúng cho app | `src/domain/`; `src/services/optimization/`; `src/embed/` |
| Vai trò, quyền, đăng nhập; tài khoản, nhật ký; hồ sơ | `auth/`; `admin/`; `profile/` |
| Khung 3D, Planner | `viewer3d/` và `scene/`, `operations/`, `editor/`, `drive/`, `approval/`, `vehicle/` trong nó |
| Chuyến, Planner bản máy chủ; chạy tối ưu, So sánh | `trips/`; `optimization/`, `optimization/run-stage/` |
| Màn kho; màn tài xế; Giám sát; Sân kho; bảng điều khiển | `warehouse/`; `driver/`; `monitoring/`; `dock-yard/`; `manager/` |
| Kho kiện, loại kiện, nhãn QR; yêu cầu giao; khách hàng | `package-pool/`, `package-pool/backend/`; `requirements/`, `requirements/backend/`; `customers/` |
| Đội xe; loại xe | `fleet/`, `fleet/backend/`; `vehicle-types/` |
| Gói cước, credit; màn nền tảng; hỗ trợ; liên hệ | `billing/`; `platform/`, `platform/assistant-stats/`, `platform/assistant-learning/`; `support/`; `contacts/` |
| Chuông thông báo; tìm nhanh | `notifications/`; `search/` |
| Trang công khai, Bảng giá; đăng ký | `marketing/` và `journey/`, `roles/`, `try/`, `sample-plan/`, `footer/` trong nó; `registration/` |
| Trợ lý "Hỏi Lumo"; thẻ đề xuất của Lumo | `marketing/assistant/`; `marketing/assistant/cards/` |
| Bảng lương, phiếu lương | chưa có file riêng: quyền ở `auth/`, mục điều hướng ở `src/app/`, nhóm `payroll` ở `src/lib/` |
| E2E; mẫu thiết kế; viết lại lịch sử git | `e2e/`; `design/`; `.github/` |

## 1. Sản phẩm

LoadMaster là hệ thống lập kế hoạch và tối ưu chất xếp hàng hóa 3D cho doanh nghiệp vận tải vừa và nhỏ tại Việt Nam. Đây là repo frontend.

Giao diện **tiếng Việt**. Một codebase responsive phục vụ **8 vai trò** của backend v2 (FE-0-01, FE-0-03, FE-0-06, D-63) — ba vai trò nền
tảng, năm vai trò của công ty logistics (khách hàng của app); `ROLES` là đúng tám vai trò này. Mã FE là nội bộ; mã backend nằm ở
`BACKEND_ROLE_CODES` (`types/user.ts`), `-api.ts` đổi khi nối API:

→ Bảng tám vai trò (mã, thiết bị, đặc điểm): `auth/`.

Backend là Spring Boot monolith + PostgreSQL, cộng một Python FastAPI service riêng cho tối ưu. Giao tiếp REST + WebSocket.

- Mỗi nhóm route bọc `RequirePermission` (`guarded(…)` trong các file của `app/routes/`, `app/App.tsx` chỉ ghép lại thành `routes`), thiếu quyền là màn 403 (`app/ForbiddenPage.tsx`) có nút về màn chính; thanh
  điều hướng chỉ hiện mục có quyền; nút ghi ẩn qua `useCan()`. Backend thật phải kiểm lại ở server. Màn mới thêm route vào đúng nhóm quyền.
- Kho **lọc dữ liệu theo công ty của phiên** (mục 9 "Lớp dữ liệu", FE-0-02, D-64): người của một công ty chỉ thấy xe, loại xe, loại kiện, kiện,
  yêu cầu giao, chuyến, phương án, người dùng và nhật ký của công ty mình; ba vai trò nền tảng bị mọi hàm dữ liệu vận hành từ chối
  (`COMPANY_REQUIRED`), chỉ đọc người dùng, nhật ký và danh sách công ty. Mỗi công ty có kho xuất phát kèm toạ độ (`Company.depot`).

**Quy tắc nền của Spec**

- **Bắt buộc theo Spec** ([docs/build-spec.md](docs/build-spec.md); quyết định ở [docs/prd.md](docs/prd.md) D-01 → D-39): đơn vị cm/kg, hệ toạ độ, mô hình
  dữ liệu và contract `OptimizationService`, validation, nhãn **MOCK RESULT**, acceptance criteria mục 15. Khi luật trong file này mâu thuẫn
  với phần bắt buộc của Spec, Spec thắng và phải sửa luật. Cấu trúc thư mục, component, thư viện được điều chỉnh cho khớp repo.
- Mọi kết quả từ mock có badge **MOCK RESULT** (không dịch). Ngoại lệ: các trang công khai (`/gioi-thieu`, `/bang-gia`, `/phuong-an-mau`) không hiện nhãn
  (mục 1 "Khung 3D chuyến mẫu") — số ở đó vẫn kèm câu nguồn. Không có chữ kiểu "AI optimized", không đặt tên service là `AIService`.
- Giao diện chuyển được **vi / en** (D-07); tiếng Việt là ngôn ngữ mặc định và nguồn chuẩn của từ điển.
- Quyết định và issue của giai đoạn sau Review 1 nằm ở [docs/prd-v2.md](docs/prd-v2.md) và [docs/issues-2-fe/](docs/issues-2-fe/README.md) — tài liệu
  nội bộ, chỉ có trên máy của nhóm (mục 13); đọc hai tài liệu đó trước khi làm việc thuộc giai đoạn này. Luật ở các mục dưới mô tả code hiện tại;
  issue nào đổi luật thì sửa luật ở đây cùng lúc (danh sách ở `docs/prd-v2.md` mục 15). Tiến độ: sổ tiến độ của nhóm.

→ Phần khác của mục 1 — Trạng thái hiện tại: `src/lib/`. Phân quyền, đăng nhập: `auth/`. Khách hàng: `customers/`. Trang công khai, chính sách bảo mật: `marketing/`; SEO: `src/lib/seo/`. Đăng ký công khai: `registration/`. Khoá theo gói cước: `billing/`. Trợ lý "Hỏi Lumo": `marketing/assistant/`. Tài khoản, công ty, phạm vi: `admin/`, `platform/`. Điều hướng: `src/app/`; Tìm nhanh: `search/`. Chuông thông báo: `notifications/`. Đăng nhập trong E2E: `e2e/`.

## 2. Tech stack

Khóa version trong lockfile, không tự nâng major. Dùng **pnpm**, không dùng npm/yarn
(`package-lock.json` và `yarn.lock` đã bị chặn trong `.gitignore`).

Bản đồ (FE-4b-07): màn import `RouteMap` từ `@/components/map`, không import `maplibre-gl`. **Không dùng nền
OpenStreetMap** hay nguồn gạch nào ngoài Goong (D-75: không bảo đảm thể hiện Hoàng Sa, Trường Sa). Khoá map tiles chỉ nằm ở `.env.local`
(mẫu: `.env.example`; mọi `.env*` khác bị `.gitignore` chặn); dev, CI và test chạy không khoá. Khoá REST của Goong không bao giờ ở FE.

**Không dùng:** `@react-three/postprocessing` (chưa hiệu ứng nào cần; cờ `postprocessing` của `usePerformanceFlags` luôn tắt) · `framer-motion-3d` (deprecated, không hỗ trợ React 19) · Redux · Zustand (state dùng chung đi qua mock repository + TanStack Query, D-06) · thư viện i18n (từ điển tự viết, D-07) · axios (dùng fetch) · moment.js · thư viện UI khác · `keycloak-js` (chuyển sang trang đăng nhập của Keycloak; app đăng nhập ngay trên màn của mình, mục 9).

### Radix trực tiếp, không dùng shadcn CLI

shadcn bản hiện tại sinh code trên **Base UI** chứ không phải Radix, và variant mặc định của nó lệch spec design (nút `h-8` thay vì 40/56px,
`active:translate-y-px` vi phạm luật hover ở mục 5, `disabled:opacity-50` thay vì nền `--border`). Nên: cài thẳng `@radix-ui/react-*` cho phần cần
hành vi và khả năng truy cập (Select, Dialog, DropdownMenu, Checkbox, Switch, RadioGroup, Tabs, Tooltip, Slot), rồi **tự
viết lớp giao diện** trong `components/ui/`. Không chạy `shadcn add`.

→ Danh sách thư viện: `src/`; thư viện 3D: `viewer3d/`; TanStack Table v9: `src/components/`.

## 3. Cấu trúc thư mục

Mỗi feature tự chứa component, hook, type của nó. Chỉ đưa lên `components/`, `lib/`
hoặc `types/` khi có **từ hai feature trở lên** dùng chung.

**`src/domain` và `src/services`** (D-19): không import React, Three.js, router hay
component. Mọi hàm tính toán ở đây là pure function có unit test. Feature và engine 3D gọi vào
domain, không bao giờ ngược lại. Three.js không quyết định tính hợp lệ của placement.

→ Cây thư mục: mỗi phần nằm ở file của vùng đó, phần còn lại và chỗ đặt mock ở `src/`.

## 4. Design tokens

Đặt trong `src/index.css`. Mọi màu, khoảng cách, bo góc **phải** lấy từ đây, không hardcode hex trong component.

Font: **Be Vietnam Pro** cho giao diện, **JetBrains Mono** cho số, mã kiện, kích thước, khối lượng. Mono luôn kèm `font-variant-numeric: tabular-nums`.
Thêm **Archivo** (variable, `--font-display`, độ rộng 106–112 %) cho tiêu đề màn, tiêu đề card /
hộp thoại và số tổng hợp lớn; file font trong `design/v2.3/tokens/fonts/` (có dải tiếng Việt). Không dùng Archivo cho chữ thân.

Spacing bội số 4px.

→ V2.3 "Cyan kính", bảng token, nguồn quét class: `src/app/design-system/`. Type scale: `src/`.

## 5. Luật thành phần

### Nút

- Nút chính: cao 40px desktop, **56px tablet và điện thoại**. Padding ngang 16px. Chữ 14px weight 600. Nền gradient dọc `--primary-fill-from → --primary-fill-to`,
  viền 1 px `--primary-fill-border`, **chữ tối `--on-primary`** (7,7:1), bo `--r-md` (10 px), phản sáng trong 1 px và quầng
  cyan nhẹ. `--primary` (cyan-700) dành cho link, vòng focus, ô đã chọn và biểu đồ — không tô nền nút bằng nó. Vẫn một nút chính mỗi màn.
- Hover chỉ đổi nền, **không** phóng to, **không** nhấc lên. Nút chính: gradient trượt xuống một bậc cyan (`--primary-fill-hover-from →
  --primary-fill-hover-to`, chữ tối vẫn 5,8:1). Vô hiệu hoá: bỏ gradient, nền `--border`, chữ `--text-disabled`, không bóng.
- Hành động bị chặn vì luật (tự khoá mình, người quản trị cuối cùng, ngoài phạm vi của vai trò…; LM-092) hiện mờ kèm lý do ngay tại chỗ, không để
  bấm rồi mới báo lỗi; luật cần dữ liệu khác thì để kho trả mã và hiện bằng `dataErrorMessage`.

### Cấm tuyệt đối

- Không dùng chữ gạch chân làm nút hành động. Gạch chân chỉ cho link trong đoạn văn.
- Không gradient trên nút, card hay thanh tiêu đề. Ngoại lệ, đều khai trong token: nền **nút chính** (`--primary-fill-*`), **dải trời** `--sky`
  đầu màn (thanh điều hướng + tiêu đề + tab) và thanh tiến độ/thước đo. Card, bảng, form, hộp thoại vẫn nền đặc; nền trang là `--app` phẳng (riêng Planner và Sân kho nền tối).
  Trang giới thiệu thêm nền `--landing-cinema`, `--landing-closing` và khung 3D `--landing-stage` (quầng `--landing-stage-glow`, bóng
  `--landing-stage-shadow`): token ở `index.css`, chỉ cyan và xám ánh cyan, không dùng ở màn khác. Thẻ "Đăng ký dùng ngay" của màn đăng nhập có
  nền tối `--signup-now`, chỉ thẻ đó. Hai khung tối nữa được chuyển nhẹ sang cyan ở một góc (`--panel-dark` → `--cyan-700` / `--cyan-800`),
  chỉ hai khung đó: cảnh đầu thẻ nhân viên của ba vai trò nền tảng ở Hồ sơ (`.profile-scene-platform`) và khung chờ bên phải của `/ho-tro`
  (`.support-idle`).
- Không đổ bóng lên card, trừ `--card-shadow` rất nhẹ (bo `--r-lg` 14 px); không thêm bóng nào khác, không nâng card khi rê chuột. Card phân tách
  bằng viền 1px `--border`. Bóng chỉ dùng cho dropdown, modal, toast, popover, và **thẻ đang được kéo** (lúc đó nó là lớp đang nhấc khỏi mặt phẳng).
- Không emoji trong giao diện. Icon dùng Lucide, nét 1,5px, cỡ 16/20/24.
- Không viết hoa toàn bộ, không giãn chữ trang trí.
- Không bo góc tròn hoàn toàn cho nút hành động. Dạng viên thuốc chỉ cho badge, chip lọc và thanh tiến độ.
- Chỉ dùng ba độ đậm chữ: 400, 500, 600. Riêng Archivo (`--font-display`) được 650 và 700 cho tiêu đề và số lớn.
- Không dùng màu ngoài bảng token. Tám màu điểm giao **chỉ** để định danh điểm giao, không dùng trang trí. Ngoại lệ duy nhất: kiện trong thùng xe
  minh hoạ của Bảng giá (`PlanTruck`) lấy `--stop-1…4` xoay vòng theo hàng để gợi "hàng hoá" — không mang nghĩa điểm giao nào, hình `aria-hidden`
  và chữ dưới thùng nói con số (chủ sản phẩm cho phép 05/12/2026); ba xe nhỏ trên thẻ chọn gói của `/dang-ky` (`PlanPickTruck`) theo cùng lối
  đó, thùng đầy dần theo hạng gói.
- Không kẻ sọc xen kẽ cho bảng. Dùng đường phân cách 1px.
- Không dữ liệu giả kiểu Lorem hay "Sample Item 1". Dùng dữ liệu tiếng Việt thật khi làm mẫu.

### Phân cấp thị giác

Mỗi màn hình chỉ có **đúng một** hành động chính dùng nút primary. Mọi hành động khác dùng nút phụ hoặc ghost.

Không phải thứ gì cũng cần card. Nhóm nội dung bằng khoảng trắng trước, viền sau, nền surface cuối cùng.

→ Phần khác của mục 5 — Nút (chi tiết), Thành phần V2.3, Thanh tiêu đề màn, kính, toast, Bố cục, Bảng dữ liệu: `src/components/`; cuộn trong khung ứng dụng: `src/app/`. Thương hiệu: `src/components/brand/`. Thanh Planner: `viewer3d/`. Chi tiết chuyến: `trips/`. Đợt 7: `fleet/`, `admin/`, `auth/`, `profile/`. Biểu đồ: `manager/`.

## 6. Ngôn ngữ giao diện

### Đơn vị nghiệp vụ

Spec bắt buộc **cm/kg** và cấm trộn đơn vị trong state và payload (D-03):

| Đại lượng | Đơn vị | Làm tròn khi vào domain |
|---|---|---|
| Dài, rộng, cao, toạ độ, clearance | cm | `roundCm` — bội 0,1 cm |
| Khối lượng, tải trọng, tải tối đa | kg | `roundKg` — bội 0,01 kg |
| Thể tích | cm³ (hiển thị thêm m³ cho dễ đọc) | — |

- `roundCm`/`roundKg` áp **tại biên**: khi lưu dữ liệu form, khi nhận placement từ service, khi
  editor commit. Không làm tròn giữa các phép tính trung gian.
- So sánh số thực trong `src/domain` qua `eq/lt/gt` có `EPSILON = 1e-6` của `@/domain/geometry`,
  **không** dùng `<` `>` `===` trực tiếp giữa toạ độ hoặc kích thước. Oxlint không có rule tự
  động cho việc này — reviewer phải chặn. Ví dụ đã gặp: `100.4 + 120.7 = 221.10000000000002`
  làm hai kiện chạm mặt bị báo chồng lấn giả.

### Định dạng số và ngày theo ngôn ngữ

Dùng `Intl`, không tự nối chuỗi hay thay dấu (`toFixed().replace('.', ',')` là sai).

Đặt các hàm format trong `src/lib/format.ts` và dùng lại, không viết rải rác. Từ LM-027 hàm
format nhận locale đang chọn.

- Chuỗi hiển thị viết qua `t()`, kể cả `aria-label`, `title`, `sr-only`.
  `src/lib/i18n/no-hardcoded-vietnamese.test.ts` chặn chữ có dấu tiếng Việt ngoài từ điển, `*.mock.ts`, seed kho, fixture và test.
  Lỗi bất biến cho lập trình viên (`throw new Error(...)`) được viết tiếng Việt. Ngoại lệ khác ghi vào `ALLOWED` kèm lý do.
  Module thuần (domain, snapping, mô tả vị trí) trả mã; component dịch.
- Không dịch: badge **MOCK RESULT**; tên riêng trong dữ liệu (tên kho, điểm giao, người).

### Không để từ vựng kỹ thuật rò ra màn vận hành

Màn vận hành viết bằng ngôn ngữ của người dùng, không phải của thuật toán hay của
backend. Ví dụ: hộp thoại tối ưu không ghi "Thế hệ 128" (thuật ngữ giải thuật di truyền, vô nghĩa với điều phối viên và **sai hẳn** nếu đổi thuật toán) mà
chỉ hiện số service báo thật: "Đã xét 80 / 132 kiện" (LM-048).

### Nút chưa hoạt động (D-20)

Spec cấm "nút giả" (mục 9.3: Import CSV chỉ hiện khi hoạt động), nên:

- **Không hiển thị** nút hay mục menu chưa có chức năng. Không để nút bấm vào mà im lặng,
  không dùng toast báo "đang chờ", không báo thành công giả.
- Ngoại lệ duy nhất: nơi Spec yêu cầu giữ vị trí cho tính năng sau hiển thị nhãn **"Sẽ có sau" / "Coming later"** dạng chữ, không bấm được
  (hiện không màn nào dùng; tải trục đã có số của mock).
- Toast chỉ nói việc **thật sự đã xảy ra** trên màn: không hứa "sẽ đồng bộ", "điều phối viên sẽ thấy"
  khi không có nơi lưu. Danh sách và form tạo/sửa chuyến ghi thật vào kho, không báo thành công giả.

### Không bịa số (LM-052, D-20)

Cùng lý do với nút giả: số bịa còn nguy hơn nút bịa vì người đọc tin ngay. Mọi con số, thanh
tiến độ và biểu đồ trên màn vận hành phải truy được về dữ liệu kho (`src/lib/mock-db`) hoặc về
kết quả tối ưu; không có nguồn thì **bỏ hẳn phần đó**, không giữ lại bản mẫu cho đẹp.

→ Phần khác của mục 6 — i18n: `src/lib/i18n/`; mẫu định dạng: `src/lib/`; màn So sánh: `trips/`; hộp chạy tối ưu, tải trục, biểu đồ: `optimization/`, `optimization/run-stage/`, `src/domain/`, `manager/`.

## 7. Quy tắc riêng cho 3D

- Toàn bộ code Three.js nằm trong `src/features/viewer3d`. Không import `three` ở nơi khác. Màn khác cần 3D thì import component từ `viewer3d` (ví dụ `PositionViewer` cho màn kho).

→ Phần khác của mục 7 — Three.js, Foundation engine, Tải khung 3D sớm: `viewer3d/`, `viewer3d/scene/`. Manual editor: `viewer3d/editor/`. Operations: `viewer3d/operations/`, `viewer3d/drive/`, `viewer3d/approval/`, `viewer3d/vehicle/`. Ảnh tĩnh SVG: `src/components/`; bản đồ: `src/components/map/`. Màn kho, tài xế: `warehouse/`, `driver/`.

## 8. Chuyển động

Bắt buộc hỗ trợ `prefers-reduced-motion`: mọi thời lượng trên 200ms rút về 100ms, tắt chuyển động lớn.

→ Bảng thời lượng: `src/app/design-system/`. Trang giới thiệu và Bảng giá (không ẩn nội dung chờ chuyển động): `marketing/`.

## 9. Quy ước code

Commit theo Conventional Commits: `feat(viewer3d): add cross-section slider`.

- TypeScript strict. Không `any`. Không `@ts-ignore`. Khi thư viện bắt buộc phải có kiểu lỏng, lấy kiểu từ chính thư viện (`TableOptions<...>['columns']`) thay vì tự viết `any`.
- Không gọi API trực tiếp trong component.
- Mọi form dùng react-hook-form + zod schema, không tự quản state form. Đọc giá trị đang nhập bằng `useWatch`, **không** dùng `form.watch()` trong thân render — React Compiler không memo được và sẽ cảnh báo.
- Không dùng `localStorage`. Chế độ kho mẫu giữ phiên đăng nhập trong `sessionStorage`; chế độ Keycloak không giữ phiên ở app (xem dưới).

### Nối backend

App nối backend **từng phần**, mặc định vẫn chạy hoàn toàn trên kho mẫu — dev, CI, E2E và test không cần backend.

- **Chỉ `lib/api-client.ts` gọi `fetch` tới backend** (`api()`): gắn token của phiên, giới hạn thời gian, mở phong bì
  `{ success, code, message, data, errors }` và đổi thất bại thành `ApiError` có mã. Màn không hiện thông điệp thô của máy chủ. Tới Keycloak
  chỉ `features/auth/keycloak-token-api.ts` gọi `fetch` (token, làm mới, đăng xuất, mã đăng nhập của trang Keycloak). `api-client.ts` còn
  `apiFetch` / `apiFetchBlob` — lớp tương thích cho code của nhánh nhóm (trả cả phong bì), cùng token, giới hạn thời gian và `ApiError`.
- **Phần backend chưa có thì ẩn** (D-20): mỗi nhóm khai một bảng việc làm được theo nguồn — `PACKAGE_POOL_SUPPORT`, `BILLING_CAPABILITIES`,
  `CONTACTS_SOURCE`, `SUPPORT_SOURCE`, `DRIVER_CAPABILITIES`, `WAREHOUSE_CAPABILITIES`, `DASHBOARD_CAPABILITIES`, `MONITORING_CAPABILITIES` (`useMonitoringCapabilities`), `TRIPS_CAPABILITIES` (`useTripsCapabilities`),
  `REGISTRATION_CAPABILITIES` (`useRegistrationQuery`) — component đọc bảng đó qua file hook để bỏ cột, nút, mục; hàm `-api.ts` của việc
  chưa có không gọi mạng (của tài xế thì từ chối `NOT_SUPPORTED`). Không vẽ số 0 hay ô trống thay dữ liệu backend không trả.

### Lớp dữ liệu

Đường đi chuẩn khi làm màn mới:

1. Viết `features/<tên>/<tên>-api.ts` — nơi duy nhất biết về mạng. Chưa có backend thì trả mock sau một khoảng trễ giả.
2. Bọc bằng hook Query trong cùng feature (`useTripsQuery`).
3. Component chỉ gọi hook, không bao giờ gọi `-api.ts` trực tiếp.

### Kiểm thử

- Test ở **seam** đã thống nhất (giao diện công khai), không test file nội bộ. Ví dụ: domain geometry
  chỉ test qua `@/domain/geometry`.
- Logic domain làm theo TDD: một test đỏ → cài đặt tối thiểu → xanh, rồi mới sang test sau.
  Giá trị kỳ vọng lấy từ nguồn độc lập (literal trong Spec, số đã kiểm bằng máy), không tính lại
  theo cách code tính.

### Chia chunk theo route

Mọi màn trong `app/routes/` đều `lazy()`, riêng Planner nạp bằng `useChunk` (mục 7 "Tải khung 3D sớm"). Nhờ đó Three.js chỉ tải khi mở màn 3D, thư viện biểu đồ
chỉ tải khi mở màn cần nó, và máy tính bảng ở kho không gánh code của dispatcher.

→ Phần khác của mục 9 — Đặt tên, test: `src/`. Nối backend: phần chung ở `src/lib/`, từng nhóm ở thư mục của nó trong `src/features/`. Lớp dữ liệu, khoá Query: `src/features/`, `src/lib/mock-db/`. Kho kiện, yêu cầu giao, đối chiếu kiện, huỷ chuyến, dữ liệu dùng chung: `src/lib/mock-db/`, `package-pool/`, `requirements/`, `trips/`, `monitoring/`, `billing/`. Mã của một lần bấm tối ưu: `optimization/`. Kiểm thử: `src/`, `src/domain/`, `e2e/`. Chia chunk: `src/app/`.

## 10. Khả năng truy cập

- Tương phản chữ tối thiểu 4,5:1. Không dùng chữ mảnh hoặc xám nhạt cho nội dung quan trọng.
- Vùng chạm tối thiểu 44px desktop, **56px trên tablet và điện thoại**.
- Màn hình dispatcher phải dùng được hoàn toàn bằng bàn phím. Màn 3D có phím tắt: Space phát/dừng, ←/→ lùi/tiến một bước, Home về đầu. Đang chạy giả định: Space dừng / chạy tiếp, ←/→ điểm trước / điểm kế, Home chạy lại từ đầu, Esc thoát. Kéo thả điểm giao làm được bằng bàn phím qua dnd-kit (Space nhấc, mũi tên di chuyển, Space thả).
- Màu điểm giao luôn đi kèm nhãn hoặc số, không bao giờ chỉ dựa vào màu. Trong 3D, chèn nhãn ẩn `sr-only` cho khối màu.
- Chữ tối thiểu 16px trên tablet và điện thoại.
- Mọi màn toàn màn hình (kho, tài xế, 3D) phải có lối thoát nhìn thấy được. Màn kiosk không có nghĩa là không có đường ra.

→ Mẫu combobox của tìm nhanh: `search/`.

## 11. Khi dựng lại màn hình từ mockup

1. Xác định trước những component **đã tồn tại** trong repo có thể dùng lại. Không tạo component mới trùng chức năng.
2. Lấy màu và khoảng cách từ token, không đo từ ảnh.
3. Nếu mockup vi phạm luật ở mục 5, **làm theo luật ở mục 5** và nói rõ chỗ đã lệch khỏi mockup.
4. Dữ liệu để mock đặt trong file riêng `*.mock.ts` (xem mục 3 để biết đặt ở đâu), không nhúng vào component.
5. Không viết một file dài quá 250 dòng. Tách sớm — thường tách được ngay ở phần header hoặc từng panel.
   Giới hạn này tính cho file **có logic**: component, hook, module. File chỉ
   chứa dữ liệu phẳng — từ điển `src/lib/i18n/{vi,en}/*.ts`, `*.mock.ts`, fixture — được dài hơn, vì cắt chúng
   ra chỉ thêm chỗ để hai bản dịch lệch nhau. Mỗi nhánh của từ điển vẫn phải có chú thích nói nó phục vụ màn nào.

→ Nguồn mockup và bảng những chỗ đã lệch khỏi bản design: `design/`.

## 12. Tối ưu token và context

- Dùng trạng thái code hiện tại làm nguồn chuẩn cho task tiếp theo. Không đọc lại toàn repo hoặc file đã audit nếu chúng không thay đổi.
- Ưu tiên `git diff`, tìm symbol và import/reference; chỉ mở đúng phần liên quan. Tận dụng findings và kết quả kiểm tra đã có.
- Nếu cần research song song, chỉ dùng tối đa 3 subagent cùng lúc với scope hẹp (khi thiếu người thì thêm 1 phụ; đây là mức tạm thời), không giao đọc trùng code. Subagent trả findings ngắn, không viết essay hoặc paste code dài.
- Làm song song **nhiều issue** thì mỗi issue một git worktree riêng, chỉ giao issue không sửa chung file và đã đủ phụ thuộc. Agent không sửa sổ tiến độ của nhóm; người điều phối gộp nhánh và cập nhật tiến độ sau khi CI của nhánh gộp xanh.
- Không refactor ngoài scope, không over-engineer; chỉ thêm abstraction/dependency khi có nhu cầu đã chứng minh.
- Khi giải pháp đơn giản đạt acceptance criteria và performance target, dừng khám phá phương án khác.
- Ở máy chạy test liên quan tới phần vừa sửa (thêm spec E2E bị ảnh hưởng khi task đụng UI); CI chạy đủ bộ `pnpm lint`, `pnpm build`, `pnpm test` và `pnpm test:e2e` để xác nhận cuối task. Không lặp lại sau từng thay đổi nhỏ nếu chưa có lỗi hoặc rủi ro mới cần kiểm tra.
- Mỗi task xong: kết quả ghi ở một chỗ, là một mục nhật ký có ngày trong sổ tiến độ của nhóm.
- Giữ chất lượng implementation và bằng chứng kiểm thử, đồng thời giảm tối đa context/token không cần thiết.

## 13. Git, nhánh và bộ mặt repo

Repo là thứ người ngoài mở ra xem trước cả khi chạy app. Mọi luật dưới đây sinh ra từ một lần phải **viết lại toàn
bộ 124 commit** để dọn — làm đúng từ đầu thì không phải làm lần hai.

### Danh tính commit

- Trước commit đầu tiên trong **mỗi checkout mới** (clone, worktree, máy khác), kiểm `git config user.email`.
  Email toàn cục trên máy dev đang là `Kangnahyun23@github.com` — email này **không gắn với tài khoản GitHub nào**,
  commit ký bằng nó hiện avatar xám và không được tính là đóng góp. Repo này ký bằng `tankhang6a6@gmail.com`.
- Thông điệp commit chỉ nói **việc đã làm và vì sao**: không dòng đồng tác giả, không tên công cụ, không "Generated with".
  Tên nhánh và merge message cũng thế — đặt theo việc (`feat/lm-095-bo-cuc`), không theo công cụ sinh ra nó.

### Nhánh và CI

| Nhánh | Dùng làm gì |
|---|---|
| `main` | bản đã nghiệm thu; **không push thẳng**, vào bằng PR |
| `developer` | nhánh phát triển hằng ngày |
| `feat/**`, `fix/**` | một việc một nhánh, gộp về `developer` |

- CI (`.github/workflows/ci.yml`) chạy cho `main`, `developer`, `feat/**`, `fix/**`. **Đặt kiểu tên nhánh mới thì thêm
  vào trigger ngay trong cùng commit** — `fix/**` từng nằm ngoài CI và 6 lỗi TypeScript ngồi im ở đó nhiều ngày,
  không ai thấy cho tới lúc định gộp.
- Không gộp nhánh chưa từng qua CI: CI chạy đủ bộ trên chính nhánh đó trước, kể cả khi đó là code của người khác.
  CI xanh cũng không tự gộp PR: chờ chủ dự án.

### Bộ mặt repo

- Gốc repo chỉ giữ: file cấu hình công cụ bắt buộc, `README.md`, `AGENTS.md`. **Tài liệu mới đặt trong `docs/`**,
  không thêm `.md` ở gốc. Cấu hình cá nhân của công cụ soạn thảo không commit (đã nằm trong `.gitignore`).
- File thôi dùng không xoá mà `git mv` vào **`_to_delete/`** ở gốc repo, giữ đường dẫn con (`_to_delete/src/…`): TypeScript, Vitest, Oxlint, Vite và Tailwind
  không quét thư mục đó, code trong `src/` không import từ đó.
- **`docs/` nằm trong `.gitignore`**: PRD, issue, nhật ký, bàn giao, ảnh chụp, số đo chỉ lưu trên máy, không
  commit, không đưa lên GitHub; chia sẻ với nhóm bằng kênh khác. Test và script chỉ được **ghi** vào `docs/` (ảnh, số đo), không được
  **đọc** từ đó — CI không có thư mục này. Liên kết tới `docs/` trong `AGENTS.md`, `README.md` chỉ mở được ở bản checkout có thư mục đó.
- `README.md` là trang đọc đầu tiên: mô tả sản phẩm, cách chạy, trạng thái và số liệu kiểm thử **thật**. Trạng thái đổi
  thì sửa README cùng lúc — repo từng để nguyên template mặc định của Vite suốt nhiều tuần.

### Tài liệu không trích mã commit

Nhật ký, issue và nghiệm thu **không** dẫn chứng bằng mã commit: một lần viết lại lịch sử là 76 mã trong `docs/` trỏ
vào hư không. Dẫn bằng mã issue (LM-xxx), ngày, tên file hoặc tên test — những thứ không đổi theo lịch sử.

### Di chuyển file tài liệu

Đổi chỗ file `.md` thì sửa hết đường dẫn tương đối rồi **kiểm bằng máy**: quét mọi `](…)` trong file `.md` và mở thử
từng đường dẫn. Lần dọn gốc gần nhất làm gãy 12 liên kết mà đọc bằng mắt không thấy.

→ Viết lại lịch sử git: `.github/`.
