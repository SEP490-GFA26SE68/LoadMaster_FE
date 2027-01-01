# Luật: khung ứng dụng, điều hướng, route (`src/app/`)

Đọc khi sửa code trong `src/app/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

**Điều hướng**

- Mục điều hướng khai **theo vai trò** ở `app/nav-items.ts` (FE-0-04): `NAV_SCREENS` là các màn có mục — chỉ màn đang có route (D-20) — và
  `NAV_ITEMS` là danh sách của từng vai trò theo thứ tự của vai trò đó, màn chính đứng đầu (riêng nhân viên kho: Kho đứng đầu, màn chính Tra cứu kiện ngay sau); quyền vẫn là cổng (`navItemsFor` bỏ mục thiếu quyền).
  Quản trị hệ thống: Công ty · Người dùng · Nhật ký · Liên hệ của khách · Yêu cầu dùng thử · Trợ lý Lumo. Quản trị công ty: Người dùng · Nhật ký · Gói và credit ·
  Thông tin công ty. Quản lý công ty: Bảng điều khiển · Yêu cầu giao · Kho kiện (chỉ đọc) · Chuyến hàng · Sân kho (`/san-kho`) · Giám sát · Đội xe · Quản lý kho (`/quan-ly-kho`) · Bảng lương (`/bang-luong`). Mục không vừa thanh dồn vào nút "Thêm" (mục "Thanh ngang 60 px" dưới). Điều phối
  viên: Chuyến hàng · Sân kho · Giám sát · Kho kiện (chỉ đọc) · Yêu cầu giao · Đội xe · Bảng điều khiển · Phiếu lương (`/phieu-luong`). Nhân viên kho: Kho · Tra cứu kiện (màn mở sau đăng nhập) · Xe trong kho · Kho kiện · Khách hàng · Phiếu lương (`/phieu-luong`). Tài xế: một
  mục về màn của mình (thanh chỉ hiện ở màn hồ sơ). Quản lý nền tảng: Gói cước · Lịch sử gói cước · Công ty (chỉ xem danh sách; tạo, sửa công ty là của quản trị hệ thống) · Yêu cầu dùng thử · Trợ lý Lumo. Hỗ trợ khách hàng: Hỗ trợ ·
  Liên hệ của khách (không có nút đổi gói của khách trên thanh). Màn chính của ba vai trò nền tảng vẫn là màn riêng của từng vai trò. Màn mới
  thêm một dòng vào `NAV_SCREENS` và mã của nó vào `NAV_ITEMS`, trong issue của màn đó. Màn chỉ có khi một nhóm nối máy chủ khai `backend`
  ở dòng `NAV_SCREENS` ("Trợ lý Lumo": `assistant`; Bảng lương, Phiếu lương: `payroll`; Quản lý kho, Yêu cầu dùng thử: `companies`; Xe trong kho: `warehouse`; Khách hàng của
  kho, Phiếu xin chuyến: `trips`): `NavRail` bỏ mục khi nhóm đó còn là kho mẫu, và mở thẳng đường dẫn thì màn chuyển về màn chính của vai trò
  (`app/ServerOnly.tsx`).
- Loại kiện và In nhãn không có mục riêng, mở từ màn Kho kiện (nút "Loại kiện" trên dải tiêu đề, nút quay lại ở hai màn kia); Loại xe mở từ màn
  Đội xe; Tra cứu kiện: điều phối viên mở bằng nút "Tra cứu kiện" trên dải tiêu đề của Kho kiện, nhân viên kho bằng nút 56 px ở thanh màn chính `/kho`.
- `app/role-routes.dom.test.tsx` kiểm bằng **bảng route thật** và ma trận quyền: màn chính, đích của logo, mọi mục điều hướng và mọi nhóm tìm
  nhanh của từng vai trò là route có thật mà vai trò mở được; mọi màn có tiêu đề tab và nhánh `titles` không còn tên của màn đã bỏ — bỏ một
  route hay một quyền mà quên các chỗ đó là test đỏ.
- Nhật ký và chuông chỉ biến đối tượng thành liên kết khi người xem có quyền mở trang đích (`describeEvent(…, can)`) — quản trị viên đọc nhật
  ký nhưng không xem được chuyến, xe. Màn kho và tài xế chỉ còn vai trò của chính nó mở được.
- Logo mở `/tong-quan` khi có quyền bảng điều khiển, không thì màn chính của vai trò. Đăng nhập xong mở màn của vai trò (`features/auth/landing.ts`,
  `ROLE_HOME`: điều phối `/chuyen`, quản lý `/tong-quan`, kho `/tra-cuu-kien`, tài xế `/tai-xe`, quản trị hệ thống `/nen-tang/cong-ty`, quản trị công ty
  `/nguoi-dung`, quản lý nền tảng `/nen-tang/goi`, hỗ trợ khách hàng `/ho-tro`) — màn chính phải là màn vai trò đó mở được, vì nút "Về màn
  chính" của 403 / 404, logo và nút thoát đều dẫn tới đó; liên kết sâu mở trước khi đăng nhập được giữ, gốc `/` thì không (khách mở `/` là sang
  trang giới thiệu). Đăng xuất không ghi
  nhớ trang đang đứng (`RequireAuth` chỉ nhớ trang khi người **chưa** đăng nhập mở nó).
- Nút thoát ở màn kho/tài xế theo vai trò (`features/auth/exit.ts`): nhân viên kho và tài xế **ở màn danh sách** thì **đăng xuất**, **trong phiên
  xếp / trong chuyến** thì về danh sách (`/kho`, `/tai-xe`, LM-086/087); vai trò khác về màn chính của mình; vai trò xem được chuyến về trang
  chuyến đã mở màn đó (`exitAction` hỏi quyền `trips.view`, không hỏi tên vai trò).
- **Thanh ngang 60 px trên dải trời** (`app/NavRail.tsx`, V2.3): logo trái, nhóm mục giữa trên kính tối (`.glass-nav`), tìm nhanh · ngôn ngữ ·
  chuông · tài khoản phải. Mục đang mở nằm dưới kính cyan (trong + viền + quầng, `--nav-on`), và kính đó là **chỉ báo trượt theo con trỏ**
  (`components/useGlassFollow` — dùng chung với đầu trang công khai, `activeSelector` chọn mục nghỉ —, `.glass-follow`): bám mục đang rê / focus (kể cả nút "Thêm"), về mục đang mở khi con trỏ rời thanh. Chỉ báo là phản hồi nền duy nhất; mục
  đang mở chỉ có chữ trắng 600, **không** nền riêng, nếu không sẽ thành hai lớp chồng nhau. Ngôn ngữ trên thanh là một nút quả địa cầu kèm mã
  ngôn ngữ ("VI") mở menu chọn (`components/LanguageMenu.tsx`); màn toàn màn hình kho/tài xế giữ hai nút `LanguageSwitch` 56 px. Mọi chỗ chọn
  ngôn ngữ — `LanguageMenu`, `LanguageSwitch`, và `LanguageSwitch` của app mobile — dùng icon `Globe` của Lucide, không dùng `Languages`. Vòng focus trên dải trời là `--cyan-300`
  (`--primary` không đủ tương phản trên nền tối). Thanh còn có nút Tìm nhanh (Ctrl+K / ⌘K, LM-099 — chỉ nhóm có quyền xem, `searchGroupsFor`; màn
  toàn màn hình không có), chuông thông báo (LM-098 — sự kiện nhật ký liên quan vai trò, không gồm việc chính mình làm; "đã đọc" là state giao
  diện trong tab, `read-state.ts`) và mục "Hồ sơ cá nhân" trong menu tài khoản (`/ho-so`, LM-096 — mọi người đã đăng nhập; mục "Yêu cầu hỗ trợ" kế
  bên là của năm vai trò công ty, FE-8-07; kho/tài xế mở từ nút tài khoản 56 px ở màn chính — menu đó còn có "Phiếu lương" cho vai trò có `payroll.viewOwn`, chỉ khi nhóm `payroll` nối máy chủ). Nút hành động trên thanh dùng
  `components/NavRailButton.tsx`. Nhóm `assistant` nối máy chủ thì sau Tìm nhanh có nút "Trợ lý AI" 36 px (mục 1 "Trợ lý"); để thanh còn chỗ cho
  nhiều mục trên khay, chữ "LoadMaster" cạnh logo ẩn ở 1.340–1.439 px và ô tìm nhanh chỉ rộng (176 px kèm "Ctrl K") từ 1.680 px thay vì
  1.536 px (`QuickSearch wideFrom`). Thanh của nhân viên kho dưới 640 px đẩy khay xuống
  hàng riêng (`warehouse-navigation.css`). **Khay mục không bao giờ cuộn ngang** — mẫu "priority+" (`app/NavTray.tsx`, hàm thuần
  `visibleNavCount` ở `app/nav-overflow.ts`): khay hiện những mục vừa chỗ theo thứ tự của `NAV_ITEMS` (mục đầu luôn hiện),
  mục còn lại dồn vào nút "Thêm" cuối khay (`MoreHorizontal` + "Thêm" + mũi tên; tên truy cập "Thêm n mục") mở `DropdownMenu` trắng — mục 36 px,
  icon + tên như trên thanh, mục đang mở có `aria-current="page"` và dấu tích. Mục đang mở nằm trong "Thêm" thì nút mang icon và tên của mục đó
  (chữ trắng 600, `data-nav-current`, chỉ báo kính nghỉ ở nút). Bề rộng thật của từng mục đọc từ bản đo ẩn cạnh khay (cùng khung với mục thật,
  tên vẽ bằng `::before` nên không thêm chữ vào DOM; dưới 1.340 px mục chỉ có icon, riêng máy tính bảng cảm ứng vẫn có tên), đo trong `useLayoutEffect` và lại khi khung hay bản đo đổi cỡ (`ResizeObserver`: đổi cỡ
  cửa sổ, ngôn ngữ, font tải xong). Không đặt lại `overflow-x-auto` cho khay. `e2e/layout-1366.spec.ts` đo thanh của điều phối viên và quản lý
  công ty ở 1.340 / 1.366 / 1.600 / 1.920 px, cả hai ngôn ngữ (mục hiện + mục trong "Thêm" đủ danh sách theo thứ tự, không cuộn, không cắt, không
  chồng) và một khay bị thu hẹp để buộc có "Thêm" (bàn phím, chọn mục ẩn) — spec chạy ở kho mẫu nên không có nút trợ lý hay "Phiếu xin chuyến".

## Mục 3 · Cấu trúc thư mục

```
  app/                  router, providers, app shell, thanh điều hướng, route-title.ts (tiêu đề tab)
    design-system/      2 trang tài liệu bàn giao (/kieu-dang, /thanh-phan)
    routes/             bảng route theo nhóm màn (`planning-routes`, `admin-routes`, `goods-routes`, `fullscreen-routes`, `public-routes`), mỗi
                        file có `lazy()` của màn mình; hàm khai route `route-entry.tsx` (`guarded`, `titled`); `App.tsx` ghép và export `routes`
```

## Mục 5 · V2.3 đợt 7 — đội xe, quản trị, đăng nhập, hồ sơ, màn lỗi

- **Màn lỗi** 404 / 403 / lỗi tải dùng
  `ErrorScreen`: chia đôi từ 1.024 px — trái là Lumo, chip mã, tiêu đề, câu mô tả, nút; phải là ảnh sân kho `kho.webp` (`aria-hidden`); hẹp hơn thì
  ảnh là dải ngang trên nội dung. "Về màn chính" là nút chính, "Tải lại trang" chỉ khi là lỗi (404 không có), 403 nói ai
  giúp được theo vai trò (quản trị công ty · đội LoadMaster · quản trị hệ thống). Không có dải trời: ngoài khung ứng dụng logo nằm đầu cột chữ, trong
  khung ứng dụng không có logo.

## Mục 5 · Bố cục: màn có dữ liệu và màn không có dữ liệu

**Cuộn trong khung ứng dụng**: trang không bao giờ cuộn; mỗi màn tự cuộn vùng nội dung của nó. `AppShell` đặt màn
trong một **hàng** flex `relative min-h-0` dưới thanh điều hướng. Gốc màn `flex min-w-0 flex-1 flex-col`, vùng cuộn
`min-h-0 flex-1 overflow-auto`. Ba lỗi đã gặp, cả ba chỉ lộ khi lăn chuột thật:
- Đặt màn thẳng vào cột flex: gốc màn cao theo nội dung (`min-height: auto`), `overflow-hidden` của khung cắt phần dưới.
- Con `overflow-hidden` trực tiếp của cột flex (khung bo góc quanh bảng) được **co về 0** — phải `flex-none`, không thì bảng bị
  cắt còn chiều cao khung và vùng cuộn không có gì để cuộn (nhật ký 50 dòng chỉ thấy 10).
- Phần tử `absolute` không có tổ tiên định vị (`sr-only` của biểu đồ, ô ẩn của Radix) kéo cả tài liệu dài ra, trang cuộn và đẩy thanh
  điều hướng khỏi màn — hàng chứa màn phải `relative`.

## Mục 6 · i18n vi/en (D-07, D-08)

- Tiêu đề tab (LM-100): mỗi route trong `app/routes/` khai `handle: titled(...)` bằng chữ của nhánh `titles` (màn có mã thì kèm mã);
  `useRouteTitle` chạy trong `RouteOutlet` của mọi nhóm route — trang không tự đặt `document.title`; 404/lỗi router dùng `useDocumentTitle`.
  Thêm màn mới thì thêm tiêu đề.

## Mục 9 · Chia chunk theo route

`tests/viewer-static-imports.test.ts` canh Three.js không lọt vào nhánh nhập tĩnh của vỏ Planner, trang giới thiệu, kho, tài xế: hình học mà vỏ màn cần (`truck-layout`,
`reefer-box`, `frame-fit`) không import `three`, mảnh vẽ để ở tệp khác.
`src/domain` khai không tác dụng phụ với bộ đóng gói (`vite.config.ts`) để Web Worker chỉ mang đúng hàm nó gọi: file trong đó không chạy gì lúc import ngoài khai báo.
Thêm màn mới thì thêm theo đúng lối này. Màn Thiết lập tối ưu chọn bản kho mẫu / máy chủ ngay lúc tải (`optimization/setup-page-chunk.ts`): nối
máy chủ thì không tải form và bảng lần chạy của kho mẫu. Từ điển `en` cũng là chunk riêng (mục 6). Kho mẫu (`lib/mock-db`) vẫn nằm trong
bundle đầu: `AuthProvider` và mọi `-api.ts` gọi nó đồng bộ. Nhưng **khách chưa đăng nhập không dựng kho** khi mở trang (dựng seed là việc
nặng nhất lúc mở): `restoreSession(null)` chỉ xoá phiên của kho đã dựng (`peekMockDb`), bảng giá công khai đọc `SEED_PLANS` tới khi kho
được dựng, và trang giới thiệu chỉ hỏi danh mục gói khi phần Gói cước hay form liên hệ tới gần khung nhìn (`useNearViewport`). E2E kiểm cả trang giới thiệu thì cuộn hết trang trước (`scrollThrough` ở `e2e/i18n-en.spec.ts`): form liên hệ chỉ hiện sau khi danh mục gói về.
