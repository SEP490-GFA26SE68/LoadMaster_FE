# Luật: thành phần dùng chung (`src/components/`)

Đọc khi sửa code trong `src/components/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Điều hướng

- **Màn kho** (`/kho`, soạn, xếp, xếp xong, chờ duyệt lại; V2.3 đợt 6) có thanh trên là dải trời cao 80 px (`components/TouchTopBar`) với điều
  khiển **đặc**, không kính: nền `--sky-solid`, viền `--sky-solid-border` (token ở `index.css`), nút `variant="skySolid"`, và `tone="sky"` của
  `ExitIconButton`, `LanguageSwitch`, `NotificationBell variant="touch"`, `AccountMenu` — mặc định vẫn nền sáng. **Màn tài xế** (`/tai-xe`, điểm
  giao, tổng kết, màn thông báo) dùng cùng thanh và điều khiển đặc: không logo ở thanh; `wrap` cho thanh cao theo nội dung và dưới 480 px đẩy
  tiêu đề xuống hàng riêng (hàng trên là thoát, ngôn ngữ, chuông, tài khoản — bốn điều khiển 56 px). Nút "Trợ lý AI" 56 px
  (`TouchAssistant`, mục 1 "Trợ lý") đứng ở hàng trên, trước ngôn ngữ; riêng "Chuyến của tôi" hàng trên 360 px đã đủ bốn điều khiển nên nó
  xuống cuối hàng tiêu đề (`assistantBesideTitle`); màn điểm giao và tổng kết cũng `wrap` để tiêu đề có hàng riêng. `below` đặt dải tiến độ theo điểm giao
  ngay trong dải trời; thanh thấp hơn offset 152 px của toast nên toast không che điều khiển nào. Panel và nút nổi trên khung 3D của kho và
  tài xế cũng là bề mặt tối đặc (`--panel-dark`, `--border-dark`), không `glass`. Kính ở hai màn này chờ số đo thiết bị thật (mục 5, luật kính).

## Mục 2 · Tech stack

### TanStack Table v9

API v9 khác hẳn v8: dùng `useTable` + `tableFeatures({})` + `createColumnHelper`, **không** dùng `useReactTable`/`getCoreRowModel`. Tài liệu chính
chủ nằm trong `node_modules/@tanstack/react-table/skills/`.

## Mục 3 · Cấu trúc thư mục

```
  components/ui/        primitive tự viết trên Radix
  components/brand/     logo LoadMaster: LogoMark (biểu tượng SVG), Logo (bộ ghép + khẩu hiệu), Lumo (linh vật)
  components/           component dùng chung: StatusBadge, DataTable, FilterBar, EmptyState, TripLockBanner, ConfirmDialog,
                        StopChip / StopDot (số điểm giao trên màu định danh), VehicleName (tên xe không bẻ biển số), PageHero (thanh tiêu đề màn),
                        TouchTopBar (thanh dải trời điều khiển đặc của màn cảm ứng, kho và tài xế), KpiTile (ô số liệu),
                        plan-metrics/ (bảng chỉ số của các phương án `PlanMetricsTable`, thông báo thiếu kiện `PlanUnfitNotice`, ổn định khi phanh `RestraintNote`),
                        QrCode / QrScanDialog (vẽ và quét mã QR), PackageVerify (đối chiếu kiện ba mức), CargoArtwork (thùng xe đẳng cự
                        xếp dần, hình dự phòng của khung 3D trang công khai), HowComputed ("Tính thế nào?"), OtpInput (sáu ô mã xác nhận trên
                        một ô nhập thật: đăng ký, quên mật khẩu),
                        NativeSelectField (ô chọn gốc tô theo ô nhập V2.3), touch-control.ts (điều khiển 40 px máy bàn, 56 px cảm ứng)...
  components/plan/      gói cước dùng chung cho Bảng giá và `/goi-cuoc`: thùng xe `PlanTruck` (hình học `truck-geometry.ts`, mức đầy `plan-load.ts`),
                        chip hạng `TierChip`
  components/map/       bản đồ dùng chung: RouteMap (kho, điểm giao, tuyến, xe), nơi duy nhất import maplibre-gl; CoordinatePicker
                        (ô chọn toạ độ), `places-api.ts` (tìm địa chỉ, qua `/api/places/*` khi nối máy chủ)
```

## Mục 5 · Nút

- Màn **điều phối** (danh sách/chi tiết/form chuyến, kiện, thiết lập tối ưu, so sánh, đội xe, dashboard) tạm thời
  **chỉ hỗ trợ desktop**: nút giữ 40px, không bắt buộc 56px. Luật 56px áp cho màn cảm ứng: kho, tài xế, Planner 3D. Ngoại lệ: danh sách chuyến
  dưới 768 px là thẻ cho điện thoại, điều khiển 56 px và chữ từ 16 px trên máy cảm ứng.
- Focus: vòng 2px `--primary` cách 2px. Tailwind v4: `outline-none` tắt biến `--tw-outline-style`,
  nên `index.css` đặt lại `solid` cho `:focus-visible` ngoài `@layer` để `focus-visible:outline-2` vẽ được vòng — không bỏ rule đó.
- Loading: giữ nguyên chiều rộng, thêm spinner 16px bên trái chữ.
- Nút phụ: nền trắng, viền 1px `--border`. Nút ghost: trong suốt. Nút nguy hiểm: nền đặc `--danger`. Nút phụ có bóng 1 px (`--e1`), nút nguy hiểm có quầng đỏ (`--danger-shadow`); thêm `variant="glass"` cho
  nút phụ **trên nền tối** (dải trời, khung 3D) và cỡ `sm` 32 px / `lg` 48 px. Nút phụ trên dải trời dùng `glass`, không dùng nút trắng.
- Nút chỉ có icon: 36×36 desktop, 48×48 di động.
- Nút dùng `asChild` bọc `<Link>` thì **không kèm spinner** — Radix `Slot` chỉ nhận đúng một phần tử con.
- Lớp nổi mở từ trong hộp thoại (Select) phải cao hơn lớp phủ Dialog (`z-300`): `SelectContent` dùng `z-400`.

### Thành phần V2.3

Mẫu: `design/v2.3/screens/web/ThanhPhan.jpg`, `TrangThaiChung.jpg`, `MenuToanCuc.jpg`; kiểu gốc `design/v2.3/tokens/v3.css` (LM-102).

- **Chip chỉ cho điều khác thường hoặc cần làm**: giá trị bình thường (kịp hạn, chờ giao, điểm đi / đến của chuyến, loại hàng thường) là chữ
  `text-text-2`; mỗi dòng bảng tối đa một chip màu cộng một dòng phụ. `StatusBadge` của chuyến và xe luôn là chip.
- **Chip trạng thái** (`Badge`, `StatusBadge`): cao 26, chữ `fine` 600, nền tint không viền. **Ngữ pháp chấm**: đặc = trạng thái · vòng
  rỗng = chờ người kế tiếp · quầng = đang chạy · quay = đang tính. Màu kể giai đoạn của chuyến: xám nháp, hổ phách cần bạn (đã tối ưu vòng
  rỗng, cần xem lại có quầng + viền), cyan đã duyệt, **xanh lam** đang chạy (đang tối ưu, đang xếp, đã xếp xong vòng rỗng, đang giao), xanh lá
  hoàn thành, đã huỷ chip đỏ trọn (không gạch chữ). Xe: sẵn sàng xanh lá, đang phục vụ chuyến xanh lam có quầng, bảo dưỡng xám. Tài khoản: đang
  hoạt động xanh lá, đã khoá xám. `shape="tag"` (22 px, dòng 16 px để không mất dấu tiếng Việt) cho phiên bản, "Đã chỉnh tay" (xanh lam) và **MOCK RESULT** (`tone="mock"`).
  Thang **xanh lam** `--azure-*` (khác hẳn cyan thương hiệu) cho "đang chạy"; `@theme` xoá thang `violet`/`purple` của Tailwind: không dùng tím ở
  đâu trong app — ngoại lệ duy nhất: gradient AI `--genai-*` của trợ lý "Hỏi Lumo" (viền nút mở, vòng ảnh đầu khung chat, vạch và chữ
  "đang trả lời" — mục 1) và của Bảng giá: thẻ gói hạng AI (viền thẻ, quầng sáng sau viền, viền ô hạng thuật toán) và chip hạng Toàn diện AI — `pricing.css`,
  chủ sản phẩm cho phép 04/12/2026 —, và của `/goi-cuoc`: băng đầu thẻ Gói hiện tại và chip của gói hạng AI (đứng yên, không xoay, không ánh
  quét; `plan-summary.css`). "Đã huỷ" là chip đỏ trọn, không gạch chữ.
  Chuyến có **6 trạng thái của backend** (`DRAFT`, `PLANNED`, `LOADING`, `IN_TRANSIT`,
  `DELIVERED`, `CANCELLED`): nháp xám đặc · đã lập kế hoạch cyan đặc · đang xếp hàng và đang vận chuyển xanh lam có quầng · đã giao
  xanh lá đặc · đã huỷ đỏ đặc. "Đang tối ưu" là tiến trình job (hộp thoại tối ưu), không phải trạng thái. Phương án và tiến độ kho là
  **dòng phụ** `TripSubStatusTag` cạnh/dưới chip (`shape="tag"`) — màu "cần bạn" (hổ phách) nằm ở dòng phụ: dưới Đã lập kế hoạch là
  "Chờ duyệt" hổ phách chấm vòng rỗng, "Đã duyệt" cyan, "Lỗi thời — cần tối ưu lại" hổ phách có viền; dưới Đang xếp hàng là "Đang xếp
  110 / 280" và "Xếp xong — chờ xuất phát" xanh lam, và "Thiếu kiện — chờ điều phối" hổ phách có viền khi kho còn báo thiếu chờ quyết (FE-6-02).
  Tuyến của chuyến có điểm tới nơi sau hạn thì
  thêm một dòng phụ thứ hai "Có điểm trễ hạn dự kiến" hổ phách có viền, **đứng cạnh** dòng phụ của phương án (danh sách chuyến, đầu Chi
  tiết chuyến — `tripRouteSubStatus`, FE-4b-09), không thay nó. Chuyến đang xếp hoặc đang giao còn xác nhận tay
  chờ duyệt có dòng phụ thứ hai "Chờ duyệt xác nhận tay (n)" hổ phách chấm vòng rỗng (`tripManualSubStatus`), cùng chỗ đó (FE-6-04). Màn cảm ứng (kho, tài xế) phóng nhãn phụ lên 16 px cùng chip.
- **Card**: `Card`/`CardHeader`/`CardTitle` (Archivo 650 16/22)/`CardMeta`/`CardActions`; bo 14, `--card-shadow`.
- **Ô nhập** (`components/ui/field-styles.tsx`, dùng chung cho Input, Textarea, Select, SelectField): nhãn `small` 600 `--ink-2`, viền
  `--line-strong`, focus viền `--cyan-500` + quầng `--focus-ring` (thay vòng outline), lỗi viền đỏ + `--error-ring` + icon.
  Dấu `*` bắt buộc là `aria-hidden`, ô có `aria-required`: tên truy cập giữ đúng chữ nhãn ("Tên xe", không
  "Tên xe *") — test đọc nhãn bằng `exact: true`.
- **Ô ngày, giờ, tháng** (`components/ui/TemporalInput.tsx`: `DateInput`, `TimeInput`, `MonthInput`; đọc / viết chữ thuần ở `date-text.ts`):
  **không dùng `<input type="date|time|month">` của trình duyệt** — nó hiện theo ngôn ngữ của máy, máy tiếng Anh (Mỹ) hiện "08/12/2026"
  là ngày 12 tháng 8 và giờ "06:00 PM". Ô của app là ô chữ luôn hiện `dd/mm/yyyy`, `hh:mm` (24 giờ), `mm/yyyy` ở mọi ngôn ngữ (gõ số
  liền thì tự chèn dấu ngăn; nhận cả dạng chuẩn dán vào); giá trị đưa ra giữ dạng của ô trình duyệt (`YYYY-MM-DD`, `HH:mm`, `YYYY-MM`),
  `''` khi chữ chưa thành ngày có thật — luật kiểm của form không đổi. `onChange` nhận **giá trị**, không nhận sự kiện: với
  react-hook-form dùng `Controller` (`{...field}`), không `register`. Nút lịch (ngày, tháng) mở bảng chọn của trình duyệt qua
  `showPicker()` trên một ô `type="date|month"` ẩn mang `min` / `max` (không thuộc form nào); trình duyệt không có bảng chọn thì không
  có nút. Chữ trên ô chỉ viết lại dạng `dd/mm/yyyy` khi rời ô.
- **Tab**: `TabsList tone="light"` gạch chân `--cyan-500` trên nền trắng; `TabCount` Archivo, `tone="warn"` nền hổ phách; số của
  `TabCount` viết theo ngôn ngữ đang chọn ("2.714" · "2,714").
  `tone="sky"` là **nhóm tab kính** trong dải trời: khay `--sky-glass` viền bo 12, tab 36 px bo 10, tab mở là
  kính cyan của thanh điều hướng (`--nav-on`); khay căn trái theo tiêu đề, cách đáy dải 16 px, số 0 mờ đi.
- **Hộp thoại**: bo 18, lớp phủ `--scrim`; `DialogHeader` có ô icon 40 px theo nghĩa; chân nền `--n-25`, nút dồn phải.
  **Tờ trượt từ đáy** (V2.3 đợt 6): `DialogContent sheet` là biến thể trình bày của chính hộp thoại Radix — dưới 768 px hộp thoại trượt
  lên từ đáy (bo góc trên `--r-xl`, thanh nắm chỉ để trang trí, nội dung cuộn bên trong, cao tối đa `100dvh − 5rem`, dùng `dvh` để bàn phím ảo không che ô đang nhập,
  chân hộp thoại `sticky bottom-0`), từ 768 px vẫn ở giữa màn; focus trap, Esc, tiêu đề có nhãn không đổi, reduced-motion theo luật chung. Tờ luôn đặc: dưới 768 px nền tối là `::before` của lớp phủ,
  nên `overlayClassName` đổi màu nền thì đổi cả `max-md:before:bg-…`. Lúc đóng, nội dung đứng hình (`SheetLayer`) và không bấm được (`inert`): nơi gọi đóng bằng
  `open`, không gỡ `DialogContent` bằng `open ? … : null`, nếu không tờ biến mất ngay. Dùng ở màn tài xế:
  "Báo sự cố" của kiện (`ReportIssueDialog`), "Sự cố trên đường" (`ReportExceptionDialog touch`), tờ "Thêm" (`StopMoreActions`), và hộp đối chiếu ba mức (`PackageVerify`, cũng dùng ở kho: máy tính bảng từ 768 px vẫn là hộp giữa màn).
  **Toast ở màn cảm ứng của kho và tài xế**: không có toast thành công khi chính
  màn đã cho thấy kết quả (banner giờ đến, dòng kiện đổi trạng thái, số liệu tiến độ, sang điểm giao kế tiếp, vùng kết quả trong hộp đối chiếu);
  nơi thay toast là vùng đọc được bằng trình đọc màn hình (`role="status"` / `aria-live`). Lỗi và cảnh báo (khách từ chối, xác nhận tay chờ duyệt, báo thiếu,
  kiện hỏng) luôn có toast. Toast thành công chỉ giữ khi màn không cho thấy gì khác.
- **Toast**: bo 14, ô icon 30 px tô theo nghĩa; đặt dưới nút hành động của dải trời (`offset` 152).
- **Banner** (`components/Banner.tsx`): info / warning / danger / neutral, hành động dồn phải. `TripLockBanner` dựng trên nó.
- **Trạng thái rỗng**: không khung nét đứt; ô minh hoạ 64 px bo 18 theo nghĩa (`icon` + `tone`), tiêu đề Archivo 700. Màn không có dữ liệu
  dùng Lumo (`mascot`, LM-105) thay ô icon; `compact` 96 px trong card; `wide` cho mô tả tới 520 px trong card rộng (LM-106).
- **Menu, Select, tooltip**: menu trắng đặc bo 14 padding 6, mục 36 px, `tone="danger"`; tooltip nền `--cyan-950`.

### V2.3 đợt 7 — đội xe, quản trị, đăng nhập, hồ sơ, màn lỗi

Mẫu: `design/v2.3/screens/web/DoiXe.jpg`, `ChiTietXe.jpg`, `NguoiDung.jpg`, `MaTranQuyen.jpg`, `NhatKy.jpg`, `DangNhap.jpg`, `HoSo.jpg`.

- **Vai trò** đứng một mình hiện bằng `components/RoleBadge` (nhãn slate, icon theo vai trò, tên từ từ điển; `size` `sm` | `md`): panel người
  dùng, hộp tài khoản dùng thử. Thẻ nhận diện của Hồ sơ dùng dải vai trò riêng, cùng icon `ROLE_ICON`. **Trong bảng** (cột Vai trò của Người dùng, dưới tên người làm ở Nhật ký) là
  `components/RoleText`: cùng icon, chữ thường, không nền.
- **Ô mật khẩu** dùng `components/ui/PasswordInput`: nút mắt `type="button"` có `aria-pressed`, tên "Hiện mật khẩu" / "Ẩn mật khẩu"
  (`auth.passwordToggle`); khi đang hiện thì tắt soát chính tả / tự sửa chữ, và tự ẩn lại lúc form gửi đi. Tên truy cập của ô vẫn là chữ nhãn.
- **Nhãn, gợi ý và lỗi của ô nhập** (`field-styles.tsx`) lên 16 px trên máy có con trỏ cảm ứng; máy bàn giữ 13 / 12,5 px.

### Thanh tiêu đề màn

**PageHero** (V2.3): thanh tiêu đề của màn trong khung ứng dụng nằm trên **dải trời** nên cao theo nội dung (tiêu đề 32 px + mô tả, thêm tab nếu màn
có), không cố định chiều cao. Chỉ **56px** cho màn xem phương án 3D, vì ở đó chiều cao nhường cho khung 3D. Màn trong khung ứng dụng dùng
`components/PageHero.tsx` trên dải trời (`.sky`): tiêu đề h1 **Archivo 700 32 px rộng 112 %** chữ trắng, `meta` (số đếm, mã) mono `--sky-text-3`,
một câu mô tả từ nhánh `pageHero` của từ điển, hành động ở phải, tab của màn (`TabsList tone="sky"`) truyền làm `children`. Luật của nó: `<h1>` chỉ
chứa chữ tiêu đề (test đọc `exact: true`); hành động nằm trong **cùng** `<header>` với tiêu đề; mô tả ẩn dưới 768 px. Mô tả nói màn dùng để làm gì —
không số, không trạng thái. Ngoại lệ (LM-103): dòng dưới tiêu đề được là **dòng số đếm lấy từ kho** (danh sách chuyến: "15 chuyến · 3 đang chạy ·
2 cần bạn xử lý") hoặc **dòng dữ liệu của đối tượng** (chi tiết chuyến: ngày chạy · xe · tài xế) — không bao giờ là số nghĩ ra. Chi tiết chuyến
dùng `PageHero` với tên tuyến, `crumbs` ("Chuyến hàng / TRIP-…"), `badge` (chip trạng thái, nằm ngoài `<h1>`) và `children` là bước tiến trình +
banner theo pha. **Màn hẹp**: dưới 1.280 px tiêu đề được xuống dòng, dưới 1.024 px hành động xuống hàng riêng dưới tiêu đề — nút không bao giờ đè
lên tiêu đề. Thanh 56 px của Planner vẫn là header riêng theo lề `px-shell`. Không đưa hoạ tiết đường nét phía sau tiêu đề vào production.
**Nút quay lại** (`back`): nút kính `ChevronLeft` 36 px (48 px trên máy cảm ứng, vòng focus `--cyan-300`) ở cột trái, **cùng hàng với `<h1>`**
(nằm ngoài nó, trong cùng `<header>`); đường dẫn và mô tả thẳng cột với tiêu đề. Màn có `crumbs` mà không truyền `back` thì nút **tự trỏ về mục
cuối có liên kết** của đường dẫn (So sánh "Chuyến hàng / TRIP-…" → Chi tiết chuyến; Chi tiết chuyến → Chuyến hàng), tên và `title` "Quay lại
<mục đó>" (`pageHero.backTo`) — khác chữ của mục đường dẫn, nên test tìm liên kết "Chuyến hàng" bằng chữ nguyên vẫn chỉ thấy một. `back` truyền
tường minh thắng, `back={false}` tắt. Màn con không có đường dẫn tự truyền `back`: Tra cứu kiện của điều phối viên về Kho kiện (nhân viên kho giữ
nút "Về màn kho"), Hồ sơ về màn chính của vai trò (`homeScreen` ở `app/nav-items.ts`); lỗi đọc chuyến của Thiết lập tối ưu bản máy chủ vẫn có
dải trời kèm đường dẫn về chuyến. Màn con mới thêm `crumbs` (hoặc `back`), không để màn nào không có lối về.
**Dải trời nối liền**: thanh điều hướng và `PageHero` là hai phần tử cùng lớp `.sky` gắn ảnh vào khung nhìn (`background-attachment: fixed`), không
phải một khối bọc. **Nội dung không đè lên dải**: màn trong khung ứng dụng bắt đầu ngay dưới dải trời — vùng cuộn có lề trên 24 px (`py-6`),
`PageHero` không còn prop `overlap`; dải có tab của màn chừa 16 px dưới tab. Card đè lên dải (V2.3) đã bỏ theo quyết định của chủ sản phẩm
(13/11/2026): card trượt lên che tiến trình và tab khi cuộn, nhìn lệch. Utility `sky-overlap` chỉ còn ở trang tài liệu; Bảng giá cũng đã bỏ (04/12/2026: thẻ gói đè lên dải bị coi là lỗi).

Lề ngang của thanh điều hướng, thanh tiêu đề và vùng cuộn dùng utility `px-shell` (`index.css`): 24 px, và khi cột rộng hơn `--shell-max` thì nội
dung dừng ở `--shell-max`, căn giữa. Là padding chứ không phải một div `max-w` bọc ngoài, để vùng cuộn vẫn rộng hết cột (thanh cuộn ở mép) và nền
chrome vẫn tràn ngang — trên màn 2K logo, mục điều hướng, tiêu đề và nội dung cùng thẳng một cột. Không đặt lại `px-6`/`px-8` cho màn trong khung
ứng dụng.

**Ô số liệu** là `components/KpiTile.tsx`: **card nền đặc** (bo `--r-lg`, viền, `--card-shadow`); `variant="sky"` là ô kính tối chỉ đặt trên dải
trời. Icon trên nền tint theo nghĩa cố định (mục 4); số 26 px **Archivo 700** `tabular-nums` `--ink-strong` (không mono — mono dành cho mã); nhãn
`--ink-2`; ghi chú nguồn cỡ `note` `--ink-3`. Mọi số cùng màu mực — màu chỉ ở icon, không nói số tốt hay xấu. Số lăn tới giá trị một lần khi mở màn
(`components/RollingValue`: chữ trong DOM luôn là giá trị cuối, số đang chạy chỉ vẽ bằng `::after` — test và trình đọc màn hình không thấy số giữa chừng). Vỏ ngoài `role="group"` +
`aria-label` = nhãn; `value` và `unit` là hai text node liền nhau, không khoảng trắng JSX ở giữa. Ô số liệu làm **công tắc lọc** (Đội xe): truyền
`onPress` + `pressed`; ô dựng `<button aria-pressed>` **bên trong** vỏ group, không biến vỏ thành nút. Bấm đi qua `list.setFilter` của
`useListUrlState` (URL đổi, cùng bộ lọc với ô chọn), bấm lại ô đang lọc thì bỏ lọc. Rê chuột đổi viền sang `--cyan-300`, không phóng to, không nâng
bóng; đang lọc: viền `--primary` đậm gấp đôi. Số của ô đếm trên cả tập dữ liệu, không theo ô tìm.

## Mục 5 · Cấm tuyệt đối

- Kính (blur nền, viền sáng) dùng **theo lớp**, không rải tuỳ ý. **Được** ở chrome điều hướng (`.glass-nav` trên dải trời) và panel điều khiển
  nổi đè lên khung 3D nền tối (`.glass-dark`): kính là kính **tối**. Ô số liệu là card nền đặc. **Không** ở bảng, form, inspector và mọi bề mặt
  người dùng đọc lâu — những chỗ đó giữ nền đặc, phân tách bằng viền 1px. Không lồng kính trong kính. Luôn có nền đặc dự phòng khi trình duyệt
  thiếu `backdrop-filter`, và tôn trọng `prefers-reduced-transparency`. Viền phát sáng không dùng ngoài các chỗ kể trên, gradient quay của trợ lý "Hỏi Lumo" — viền nút mở, vòng ảnh đầu khung chat (mục 1, `assistant.css`) — và viền gradient AI kèm quầng mờ của thẻ gói hạng AI ở Bảng giá (xoay chậm khi thẻ ở trong khung nhìn, mục 8; `pricing.css`). Màn kho và tài xế dùng
  điều khiển đặc (mục 1); blur ở đó (tablet trong kho sáng, đeo găng; điện thoại ngoài nắng) chưa có số đo tương phản và FPS trên thiết bị thật,
  phải đo trước khi coi kính ở hai màn đó là đã chốt.
- Toast nằm dưới thanh tiêu đề (`offset` trên 80 px): không che nút hành động ở góc phải header — rê chuột lên toast làm nó dừng đếm giờ
  (LM-101 phát hiện toast che nút Duyệt của Planner). Thanh trên của màn kho cao 80 px, thấp hơn `offset` 152 px của toast nên toast không che nút
  nào của thanh; `offset` không đổi. Đổi chiều cao thanh `TouchTopBar` thì kiểm lại con số này.

### Bố cục: màn có dữ liệu và màn không có dữ liệu

- **Màn vận hành** (có dữ liệu): nội dung căn trái, bám mép trên, không tiêu đề khổng lồ căn giữa, không hình minh hoạ lớn. Đây là mặc định. Ngoại lệ:
  **Sân kho** `/san-kho`, nơi hình là lối vào của dữ liệu — mỗi cửa là một chuyến thật và hình chỉ vẽ trạng thái thật, bản chữ ngay dưới nói đủ cùng
  nội dung —, và ảnh sân kho mang tên công ty cạnh form `/cong-ty` (`CompanySign`).
  Khung chờ của màn có cùng bố cục với màn thật (dải trời, thẻ, bảng), không dùng spinner giữa trang.
- **Màn không có dữ liệu** (đăng nhập, các trang công khai, 404, trạng thái rỗng): được phép bố cục hai cột, căn giữa theo chiều dọc, và có hình
  minh hoạ. Hình minh hoạ phải dựng từ chính sản phẩm (phép chiếu đẳng cự ở `lib/isometric.ts`, bảng màu điểm giao — `components/CargoArtwork`,
  hình dự phòng của trang giới thiệu; cảnh kho dựng 3D riêng cho LoadMaster ở màn đăng nhập) hoặc là linh vật **Lumo** (LM-105, theo bảng tư thế ở mục "Thương hiệu"); không mượn
  ảnh trang trí bên ngoài, không số liệu hay lời khen của khách hàng nghĩ ra. Các trang công khai nằm ngoài khung ứng dụng nên cuộn cả tài liệu
  (đầu trang dính trên cùng), trừ `/phuong-an-mau` cao đúng khung nhìn từ 1.024 px. Hình của trang giới thiệu dựng từ chính sản phẩm: khung 3D chuyến mẫu, sơ đồ đẳng cự, mã QR mẫu không thuộc kiện
  nào; thùng xe SVG của "Một chuyến hàng".
  Sân kho quanh xe trong khung 3D trang giới thiệu là cảnh minh hoạ dựng bằng chính bộ máy 3D: không chữ, không số, không biển hiệu; hộp trên làn chờ
  là kiện thật của lần chạy.

## Mục 5 · Phân cấp thị giác

**Lịch sử thu gọn**: danh sách lần chạy (phương án xếp hàng, tối ưu tuyến) hiện 3 lần mới nhất và lần đang có hiệu lực, phần còn lại sau nút "Xem
thêm n lần" (`components/useRecentHistory` + `HistoryToggle`). Mỗi lần nói bằng thời điểm chạy — phương án của máy chủ đọc giờ ở job —, không có
giờ thì số thứ tự; không bao giờ là mã băm của job. Mỗi lần nhiều nhất một nhãn (`optimization/RunOutcomeTag`), theo thứ tự: "Lỗi thời" — hổ phách khi
lần đó đang giữ bản đã duyệt (phải chạy lại rồi duyệt), xám với lần khác —, rồi đã duyệt, chờ duyệt, số kiện chưa xếp.

### Bảng dữ liệu

Bảng có trạng thái theo dòng — menu thao tác, hộp thoại mở từ dòng — **phải** truyền `getRowId` cho `DataTable` (LM-101). Mặc định của TanStack là
khoá theo **vị trí**: lọc hay sắp xếp trong lúc menu đang mở thì dòng bị gỡ (menu biến mất) hoặc menu nhảy sang người khác và thao tác chạy nhầm
đối tượng. Chỉ truyền khi mã chắc chắn duy nhất — kiện có thể trùng mã khi dữ liệu còn lỗi, bảng kiện giữ khoá theo vị trí.

TanStack Table v9 dựng mỗi hàm `cell`/`header` thành **một component** (`createElement(columnDef.cell)`): dựng lại mảng cột là mọi ô gỡ ra gắn lại —
menu Radix đang mở trong ô bị rời khỏi DOM giữa cú bấm. Màn Người dùng từng gặp: cột memo theo `users`, truy vấn `staleTime: 0` về lại sau đăng nhập,
menu "Khoá tài khoản" biến mất (E2E đỏ 1/4 lần). Bảng có trạng thái trong ô (menu, hộp thoại, ô nhập): khai hàm ô **một lần ở cấp module**, giá trị
thay đổi (dữ liệu, người đang chọn, callback) đưa qua context hoặc `meta` của bảng; chỉ dựng lại cột khi đổi ngôn ngữ hay đổi tập cột
(`features/admin/users-table-context.ts`).

Ảnh đại diện chữ cái đầu trong nội dung (bảng người dùng, nhật ký, hồ sơ, panel) là **ô vuông bo góc**; hình tròn chỉ ở nút tài khoản trên thanh điều
hướng và menu tài khoản.

Chiều cao dòng cố định (48px thoáng, 36px gọn, 56px cảm ứng). Cột số căn phải, JetBrains Mono. Tiêu đề cột 12px weight 500 màu `--text-3`, không viết hoa, dính khi cuộn. Bảng hẹp (cột phụ ≤ 360px) dùng padding ngang 10px thay vì 12px để tiêu đề không xuống dòng.

Kiểu bảng cho màn danh sách: bảng và thanh tìm/lọc nằm **chung một thẻ** (`rounded-lg`, viền 1px, nền trắng, `relative flex-none`);
`FilterBar layout="toolbar"` là đầu thẻ — ô tìm giãn bên trái, bộ lọc có nhãn (và `actions`: điều khiển lọc riêng của màn) nằm cạnh dồn phải; bộ lọc phụ khai `secondary: true` xuống hàng thứ hai
(ngày, xe, tài xế của danh sách chuyến). `DataTable appearance="paper"` — tiêu đề cột nền `--table-head`, 12px weight **600** `--ink-2`, cao 40px, lề
ngang 14px. Ô hai dòng thì tăng mật độ thay vì cắt chữ: `roomy` 56px cho hai dòng chữ (tên + tuyến, số kiện + số điểm), `spacious` 72px khi kèm
icon/badge (tên + mã có icon xe; trạng thái + mã chuyến / ghi chú tối đa hai dòng). Lớp kiểu dáng ở `components/data-table-styles.ts`.

Danh sách có tìm/lọc/sắp xếp/phân trang (LM-085, D-52) ghép `FilterBar` + `@/lib/list-filter` (tìm bỏ dấu: "bien hoa" khớp "Biên Hoà") + `DataTable` +
`useListUrlState`. Cột chỉ sắp xếp được khi khai `enableSorting: true`; tiêu đề là nút có `aria-sort`, mũi tên mờ tới khi rê / focus / đang sắp. Phân trang 25/50/100 qua prop `pagination`; tổng số dòng không vượt cỡ trang nhỏ nhất thì không có chân phân trang (trừ khi đang lọc).
Với `serverPagination=true`, DataTable luôn dùng manualSorting và giữ thứ tự server; mặc định không có nút sort. Chỉ bật `serverSorting=true` cùng controlled `sorting`/`onSortingChange` khi API/caller thực sự hỗ trợ sort toàn tập. Bảng client vẫn sort trước pagination. Bảng đọc theo trang của máy chủ giữ dòng cũ khi đổi trang / lọc: `placeholderData: keepPreviousData` trên truy vấn, `isRefreshing={query.isPlaceholderData}` cho `DataTable` (không phải `isFetching`: đọc ngầm không làm mờ bảng); vòng quay chỉ ở lần đọc đầu. TripListTable có manualSorting riêng, không đổi; dưới 768 px nó dựng `TripListCards` thay bảng (`usePhoneLayout`, chỉ một bố cục có trong DOM), cùng dữ liệu, bộ lọc, thứ tự và phân trang; sắp xếp ở `TripListSort`. Thẻ bỏ hẳn số điểm giao, số kiện, xe khi không có giá trị, không "—" hay số 0; chưa gán tài xế, chưa tối ưu thì nói bằng chữ.
Kho kiện và Loại kiện bản backend gửi search/filter/sortBy/sortDir trước pagination; query key chứa đủ params, dùng serverSorting. Không lọc hoặc sort current page; exact packageCode lookup và Warehouse CODE/QR confirmation là contract riêng. Search danh sách không fuzzy QR token mã hóa.
Đội xe bản backend lọc effective status bằng CASE/EXISTS trước paging (RETIRED/MAINTENANCE ưu tiên, còn lại theo Trip LOADING/IN_TRANSIT), sort theo whitelist và ID tie. Query key chứa status/type/sort; DataTable dùng serverSorting, không filter/sort current page. Không suy diễn BUSY/IN_USE thành mã API mới và không dùng list AVAILABLE thay cho guard assignment.
Requirements bản backend gửi search/status/priority/deadline/sort trước pagination; PARTIAL là trip còn gắn và có dropped/RETURNED package, không phải enum persisted. Search dùng requirement.tripCode/customer thật, không dựa row.trip. Ngày hạn cuối dùng < midnight ngày kế tiếp, không đổi deadline sang UTC. Query key đủ params và giữ toolbar/CREATE khi empty/error; caller cần all rows dùng fetchAllPages có completeness/error rõ. Trip filter options lấy GET vehicles (complete hoặc lỗi) và driver-options (Dispatcher, company + DRIVER + ACTIVE), không lấy từ current Trip page; không nới quyền Manager. Assignment giữ DRAFT lookup có giới hạn/completeness và POST/locks/eligibility/error mapping hiện hành.


Bảng rỗng vì lọc truyền `isFiltering` để nói "không có kết quả khớp", khác "chưa có dữ liệu". Tham số URL tiếng Việt không dấu: `q`, `sap-xep`,
`trang`, `so-dong` + tên bộ lọc của màn. Ô nhập nối vào URL giữ bản nháp tại chỗ (router đổi URL trong `startTransition`) — dùng `FilterBar`, không
nối thẳng `value` vào `useSearchParams`. Setter của `useListUrlState` dựng URL từ bản nháp mới nhất (hai lần lọc liên tiếp không ghi đè nhau); cỡ
trang mặc định khác 25 thì truyền `defaultPageSize`, màn không tự giữ `so-dong`.

Ô chữ dài (tên kiện, điểm giao, xe) xuống tối đa hai dòng (`line-clamp-2`) trong hàng 48 px thay vì cắt bằng dấu ba chấm (LM-095); cột chữ quan trọng
nhận bề rộng theo tỷ lệ (%) thay vì px cố định; bảng có thể hẹp hơn tổng cột cố định thì đặt `min-w` cho bảng trong khung cuộn. Khung
`overflow-x-auto` chứa Select/Switch/Checkbox Radix phải `relative` — ô ẩn định vị tuyệt đối của Radix thoát khung cuộn và làm cả trang cuộn ngang.
Bảng nhiều cột ở màn hẹp bọc `components/TableScroll` (bảng giữ bề rộng tối thiểu và cuộn ngang, phân trang đứng yên).

## Mục 6 · Không bịa số (LM-052, D-20)

- "So với kỳ trước" cũng là số bịa khi chưa có kỳ trước: `KpiTile` chỉ còn nhãn, số và một dòng
  ghi chú nói số đến từ đâu.

## Mục 7 · Quy tắc riêng cho 3D

### Ảnh xem trước tĩnh dùng SVG, không dùng Three.js

Ảnh nhỏ, không xoay được thì vẽ bằng SVG đẳng cự qua `lib/isometric.ts` — nhẹ hơn
nhiều và không kéo Three.js vào chunk. Đang dùng ở: hình thùng xếp dần của hộp thoại chạy tối ưu
(`optimization/run-stage`, mục 6 "Không bịa số"), ảnh thu nhỏ phương án (`components/PlanThumbnail`, màn so sánh phương án), hình minh hoạ hướng đặt kiện ở kho, skeleton lúc
đang tải Three.js, hình minh hoạ màn đăng nhập và sơ đồ tuyến ở chi tiết chuyến (`trips/RouteDiagram.tsx`, LM-097).
Hình chỉ cần hình học thì lấy toạ độ mặt qua `boxFacePoints` / `shellFacePoints` và tô bằng class token (`fill-azure-500`), không đưa mã hex
vào component.

Chỉ dùng Three.js khi người dùng **cần xoay hoặc bấm vào vật thể**.

## Mục 9 · Quy ước code

- Màn trong `AppShell` mà kho/tài xế cũng mở (hồ sơ) dùng `pointer-coarse:h-14 pointer-coarse:text-body-lg` cho ô nhập và nút, không ép
  56 px trên desktop (LM-096).
