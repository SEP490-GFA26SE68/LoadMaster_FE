# Luật: vai trò, quyền, đăng nhập (`src/features/auth/`)

Đọc khi sửa code trong `src/features/auth/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

| Vai trò (mã FE · mã backend) | Thiết bị | Đặc điểm |
|---|---|---|
| Quản trị hệ thống (`systemAdmin` · `SYSTEM_ADMIN`) | Desktop | Nền tảng: công ty `/nen-tang/cong-ty` (FE-8-06), người dùng, nhật ký, ma trận quyền, liên hệ của khách `/lien-he-khach`, số đếm xu hướng của trợ lý Lumo `/nen-tang/tro-ly-lumo`, Lumo học `/nen-tang/lumo-hoc`; không có quyền vận hành |
| Quản lý nền tảng (`systemManager` · `SYSTEM_MANAGER`) | Desktop | Nền tảng: danh mục gói cước `/nen-tang/goi` (FE-8-02), lịch sử gói `/nen-tang/lich-su-goi`, công ty, yêu cầu dùng thử, số đếm xu hướng của trợ lý Lumo `/nen-tang/tro-ly-lumo` |
| Hỗ trợ khách hàng (`systemSupporter` · `SYSTEM_SUPPORTER`) | Desktop | Nền tảng: yêu cầu hỗ trợ của mọi công ty `/ho-tro` (FE-8-07), liên hệ của khách `/lien-he-khach`, Lumo học `/nen-tang/lumo-hoc` |
| Quản trị công ty (`companyAdmin` · `COMPANY_ADMIN`) | Desktop | Người dùng, nhật ký, gói cước và credit `/goi-cuoc` (FE-8-03), thông tin công ty `/cong-ty` |
| Quản lý công ty (`companyManager` · `MANAGER`) | Desktop / tablet | Dashboard `/tong-quan`, biểu đồ, xuất báo cáo; kho của công ty `/quan-ly-kho`; bảng lương tài xế, điều phối và kho `/bang-luong`; xem yêu cầu giao, chuyến và phương án chỉ đọc |
| Điều phối viên (`dispatcher` · `DISPATCHER`) | Desktop | Dữ liệu dày, phiên làm việc dài, bảng nhiều cột; lập yêu cầu giao, lập chuyến, tối ưu, duyệt phương án, in nhãn QR |
| Nhân viên kho (`warehouse` · `WAREHOUSE_WORKER`) | Tablet tại kho | Sáng, đeo găng, nhìn xa, một thao tác mỗi màn; quản lý kho kiện (thêm kiện, nhập file), loại kiện, khách gửi hàng |
| Tài xế (`driver` · `DRIVER`) | Điện thoại ngoài trời | Nắng, một tay, mạng yếu |

**Phân quyền**

- Ma trận `features/auth/permissions.ts`: **một bảng** `ROLE_PERMISSIONS` theo PRD v2 mục 5.2 cộng `contacts.handle`, `companyProfile.manage`, `trialRequests.manage`, `companyWarehouses.manage`, `payroll.manage`, `payroll.viewOwn`, `assistantStats.view`, `assistantLearning.manage`, đúng 40 quyền; đọc quyền qua
  `can`/`permissionsOf`; thứ tự `PERMISSIONS` là thứ tự dòng của Ma trận quyền. Ba vai trò nền tảng **không có quyền vận hành**: quản trị hệ
  thống có `companies.manage`, `users.manage`, `audit.view`, `contacts.handle`, `trialRequests.manage`, `assistantStats.view`, `assistantLearning.manage`; quản lý nền tảng `subscriptionPlans.manage`,
  `companies.manage`, `trialRequests.manage`, `assistantStats.view`; hỗ trợ khách hàng `support.handle`, `contacts.handle`, `assistantLearning.manage`. Quản trị công ty có `companyProfile.manage`,
  `users.manage`, `audit.view`, `billing.manage`, `support.create`. Quản lý công ty thêm `companyWarehouses.manage` (`/quan-ly-kho`) và `payroll.manage` (`/bang-luong`). Điều phối viên và nhân viên kho thêm `payroll.viewOwn` (`/phieu-luong`).
- **Quyền theo màn:** `requirements.view` mở `/yeu-cau-giao` (quản lý công ty, điều phối viên; `/don-hang` chuyển hướng sang đó), tạo, sửa, xoá theo
  `requirements.edit` — của **điều phối viên** (như backend); đưa yêu cầu vào chuyến / gỡ khỏi chuyến là sửa chuyến, theo `trips.edit` của điều
  phối viên; kho không xét vai trò cho các hàm yêu cầu giao (D-72). `packages.view` mở Kho kiện `/kien-hang` (nhân viên kho, điều phối viên, quản lý
  công ty); nút ghi của màn đó và `/loai-kien` theo `packages.manage` của **nhân viên kho** — backend giao `PACKAGE_MANAGE`, `PACKAGE_TYPE_MANAGE`
  cho `WAREHOUSE_WORKER`; gỡ cờ kiện: chỉ điều phối viên (`trips.edit`, như máy chủ), "đã tìm thấy" kiện
  mang cờ "Không tìm thấy": chỉ nhân viên kho. Nhân viên kho còn có `/kho-khach-hang` (khách gửi hàng, `warehouse.operate`).
  Trang khách gửi hàng sở hữu vùng cuộn dọc ở main (`min-h-0 overflow-y-auto`, focus được bằng bàn phím); card và accordion cuộn cùng trang, không có scrollbar riêng. AppShell giữ 100dvh/overflow-hidden và navbar ở ngoài vùng cuộn.
  `labels.print` mở In nhãn `/kien-hang/nhan`, `packages.lookup` mở Tra cứu kiện `/tra-cuu-kien` — điều phối viên và nhân viên kho.
  `trialRequests.manage`: `/nen-tang/yeu-cau-dung-thu`; `subscriptionPlans.manage` còn mở `/nen-tang/lich-su-goi`. `assistantStats.view`:
  `/nen-tang/tro-ly-lumo` (quản trị hệ thống, quản lý nền tảng; chỉ khi nhóm `assistant` nối máy chủ — mục 9 "Nối backend").
  `assistantLearning.manage`: `/nen-tang/lumo-hoc` (quản trị hệ thống, hỗ trợ khách hàng; cùng điều kiện nhóm `assistant`).
  `routes.optimize`: khối "Thứ tự điểm giao" ở Chi tiết chuyến — chốt thứ tự và nút "Tối ưu tuyến" (điều phối viên, cùng `trips.edit`). `manualConfirm.approve`: Duyệt / Từ chối ở thẻ "Xác nhận
  tay chờ duyệt" (điều phối viên, FE-6-04). `subscriptionPlans.manage`: `/nen-tang/goi`
  (FE-8-02). `payroll.manage`: `/bang-luong` (quản lý công ty: tab Tài xế, Điều phối và Kho; kỳ và kết quả đứng đầu mỗi tab, mức đang áp dụng là một dòng `PayrollRateSection`, form mức lương và các phiên bản mở trong hộp thoại "Sửa mức lương"). `payroll.viewOwn`: `/phieu-luong` (điều phối viên và nhân viên kho xem phiếu lương của mình — `PayslipPage` chọn phiếu theo `warehouse.operate`; nhân viên kho mở từ thanh điều hướng hoặc menu tài khoản 56 px của `/kho`, màn cảm ứng có nút "Về màn kho"). `billing.manage`: `/goi-cuoc`, `/thanh-toan/gia-lap` và `/thanh-toan/ket-qua` (FE-8-03, FE-8-04). `companies.manage`: `/nen-tang/cong-ty`
  (FE-8-06). `companyProfile.manage`: `/cong-ty` (quản trị công ty).
  `support.create`: mục "Yêu cầu hỗ trợ" của menu tài khoản (năm vai trò công ty); `support.handle`: `/ho-tro` (FE-8-07). `contacts.handle`:
  `/lien-he-khach` (quản trị hệ thống, hỗ trợ khách hàng; gửi yêu cầu liên hệ không cần quyền). Giám sát (FE-6-10 → FE-6-12):
  `trips.view` còn mở `/san-kho` (Sân kho), `monitoring.view` mở `/giam-sat` và vị trí xe ở Chi tiết chuyến (điều phối viên, quản lý công ty), `exceptions.report` ("Báo sự cố" ở `/giam-sat`
  của điều phối viên, "Sự cố trên đường" ở màn điểm giao của tài xế), `exceptions.resolve` (tìm tuyến khác, chuyển quản lý, đã xử lý — điều phối
  viên), `deadlines.renegotiate` (tab "Sự cố cần xử lý" — quản lý công ty).
- **Điều phối viên duyệt phương án** (FE-0-07, D-80): `plans.approve` (chỉnh tay và Duyệt trong Planner) là của điều phối — lập chuyến, chạy tối ưu,
  chỉnh tay, rồi "Duyệt phương án" / "Duyệt bản chỉnh". Quản lý công ty chỉ đọc + xuất báo cáo: mở Planner ở chế độ chỉ xem, một dòng lý do. Không có hàng đợi `/duyet` hay quyền duyệt của quản lý.
- Đường dẫn của các màn đã bỏ (`/lo-hang`, `/nhan-hang`, `/duyet`) là màn 404.
- Bảng điều khiển ở `/tong-quan` (`/dashboard` chuyển hướng sang đó). Ai đã đăng nhập
  trong lúc layout `RequireAuth` đang mở — kể cả phiên Keycloak mở lại **sau** khi layout mount — đăng xuất thì về `/dang-nhap`, không nhớ trang:
  "đã thấy người đăng nhập" là state ghi trong lúc vẽ, không chụp lúc mount. Màn đăng nhập có nút "Về trang giới thiệu" ở cuối cột
  form, cạnh hai liên kết pháp lý (`AuthFrame`).
- **Đăng nhập ở màn của app** — kho mẫu lẫn Keycloak: một form email + mật khẩu (mục 9 "Nối backend"). Ngoại lệ duy nhất: client của realm
  chưa bật Direct Access Grants (`login-not-enabled`) thì app chuyển sang trang đăng nhập của Keycloak (authorization code + PKCE S256, quay về
  `/dang-nhap`, `keycloak-session.ts`). Đăng nhập bằng máy chủ có thêm `/quen-mat-khau` (`PasswordResetPage`, ngoài `RequireAuth`, không đòi quyền): email → mã 6 chữ số
  gửi qua email → mật khẩu mới; mở từ "Quên mật khẩu?" của màn đăng nhập, từ lỗi mật khẩu tạm và từ thẻ Đổi mật khẩu của Hồ sơ (`?email=` điền
  sẵn). Kho mẫu không gửi được mã nên chế độ kho mẫu không có liên kết đó, và mở `/quen-mat-khau` là về `/dang-nhap`.
- **Cảnh kho của màn đăng nhập và quên mật khẩu** (`auth/yard/YardScene`, `useYardVideo`): video 8 giây lặp dựng sẵn từ mô hình 3D
  (`src/assets/auth/kho.webm`, `kho.mp4`, ảnh tĩnh `kho.webp`), không tải Three.js, `aria-hidden`, không chữ. `kho.webp` còn dùng ở màn lỗi, Tra cứu
  kiện, `/cong-ty` và thẻ Hồ sơ; video chỉ ở đăng nhập và quên mật khẩu. Cảnh lặp quá 5 giây nên **luôn có nút
  Tạm dừng / Tiếp tục** ở góc (WCAG 2.2.2). `preload="none"`: video chỉ tải khi cảnh lộ ra; dừng khi cảnh ra khỏi khung nhìn hoặc tab ẩn; người
  xem đã bấm dừng thì không tự chạy lại. Giảm chuyển động, tiết kiệm dữ liệu, không có `IntersectionObserver` (jsdom), hoặc video tải lỗi: chỉ ảnh tĩnh,
  không có thẻ video và không có nút. Hết tệp để thử thì trình duyệt chỉ báo `error` ở `<source>` cuối, `play()` treo — nghe ở đó.

## Mục 1 · Tài khoản, công ty, phạm vi

- Ô đăng nhập nhanh (`DemoAccounts`) thu gọn sau nút "Tài khoản dùng thử" (đóng sẵn), mở ra chia ba nhóm — "Nền tảng" (đủ ba tài khoản `quantri@`, `nentang@`, `hotro@`), Long Bình, Phương Nam (tên
  công ty lấy từ seed).

## Mục 3 · Cấu trúc thư mục

```
    auth/               đăng nhập, phiên, RequireAuth, đặt mật khẩu mới `/quen-mat-khau`; khung hai cột `AuthFrame` + cảnh kho `yard/`, nút
                        chính có xe chạy lúc gửi `RoadButton`, kiểu `auth.css`
```

## Mục 5 · V2.3 đợt 7 — đội xe, quản trị, đăng nhập, hồ sơ, màn lỗi

- **Đăng nhập** và **Quên mật khẩu** (`AuthFrame`): từ 1.024 px hai cột — cột form trắng đặc bên trái, cảnh kho (mục 1) tràn hết phần còn lại;
  hẹp hơn thì cảnh là dải 230 px trên cùng, logo và nút ngôn ngữ nằm đè lên. Không chữ giới thiệu, không card, không kính. Trang không cuộn dọc ở
  1.366×768, kể cả khi mở danh sách tài khoản dùng thử (danh sách tự cuộn); màn thấp tới 820 px thì khoảng cách gọn lại (`auth.css`). Nút "VI | EN"
  nằm trong `<header>` ngoài `main` — test đếm nhóm tài khoản dùng thử đếm trong `main`. Nút "Đăng nhập" lúc đang gửi có xe chạy trên vạch đường
  (`RoadButton`): chữ đổi sang câu đang làm, bề rộng nút giữ nguyên; bị từ chối thì tiêu điểm bàn phím về lại nút (nút khoá làm trình duyệt bỏ nó).

## Mục 9 · Nối backend

- **Đăng nhập Keycloak ngay trong app** (`features/auth/keycloak-session.ts`, không thư viện): form của màn đăng nhập đổi email + mật khẩu
  lấy token ở realm (password grant trên client công khai `VITE_KEYCLOAK_CLIENT_ID` — realm phải bật **Direct Access Grants** cho client đó; realm
  dùng chung với app mobile). Client chưa bật direct grants (`unauthorized_client` → `login-not-enabled`) thì chuyển sang trang đăng nhập của
  Keycloak bằng authorization code + PKCE S256 (`authorizationUrl`, `requestCodeGrant`; trạng thái chờ ở `sessionStorage`
  `loadmaster.dang-nhap-keycloak`), quay về `/dang-nhap` và đổi mã lấy token; `state` không khớp thì bỏ. Không iframe. Form urlencoded không header riêng nên trình duyệt
  không preflight CORS. Lỗi `invalid_grant` đọc theo `error_description` của Keycloak (`GRANT_ERRORS`): sai mật khẩu (kể cả lúc bị khoá tạm vì
  nhập sai nhiều lần) `invalid-credentials`, tài khoản tắt `account-suspended`, mật khẩu tạm `password-change-required` (màn đưa sang
  `/quen-mat-khau`); client chưa bật direct grants `login-not-enabled`. Token truy cập chỉ trong bộ nhớ, tự làm mới khi còn dưới 20 giây (một
  lượt làm mới cho mọi lượt gọi cùng lúc); refresh token ở `sessionStorage` của tab để tải lại trang không bị đăng xuất. Tab mới xin refresh token
  của tab đang đăng nhập qua `BroadcastChannel` `loadmaster-auth-v1` (chờ 300 ms) và chỉ nhận thư trả lời đúng mã hỏi ngẫu nhiên của nó;
  đăng xuất ở một tab đóng phiên ở Keycloak và báo các tab **cùng mã phiên** (sinh mỗi lần đăng nhập, đi cùng refresh token, lưu ở
  `sessionStorage`) — tab của phiên khác không đăng xuất theo;
  phiên hết giữa chừng (`onEnded`) đưa về màn đăng nhập. `useAuth().status` là `restoring` cho tới khi mở lại phiên xong và `RequireAuth` chưa
  quyết gì trong lúc đó. Hồ sơ đọc ở `GET /api/users/me`; mã vai trò backend đổi sang vai trò FE ở `backend-user.ts` (nhận cả `ADMIN` /
  `COMPANY_ADMIN`, `MANAGER` / `COMPANY_MANAGER`); 404 là tài khoản Keycloak chưa gắn người dùng nào (`account-not-linked`), 401 là máy chủ không
  nhận token (`session-rejected`) — cả hai, cùng vai trò lạ và tài khoản bị khoá, đóng luôn phiên Keycloak vừa mở. Lỗi **tạm thời** của bước này
  (`isTransientApiError`: mất mạng, quá giờ, máy chủ 5xx) **giữ** phiên: màn đăng nhập nói không kết nối được máy chủ kèm nút "Thử lại"
  (`retrySession`, `sessionRetryable`) đọc lại hồ sơ mà không phải nhập mật khẩu. Mọi lượt `api()` / `apiFetch` bị **401** với token đã gửi thì
  làm mới token một lần (`session.refreshToken()`, bỏ qua hạn còn lại) và gửi lại đúng lượt đó; vẫn 401 thì `session.reject()` đóng phiên ở mọi
  tab và ở Keycloak, `onEnded` đưa về màn đăng nhập; làm mới hỏng vì mạng thì trả nguyên 401, giữ phiên (`connectApiAuth(token, { refreshToken,
  onUnauthorized })`). `refreshUser()` trả lời hứa và **ném** lỗi đọc lại cho nơi gọi báo ra (toast), người đang đứng giữ nguyên. **Đặt mật khẩu mới**
  (`password-reset-api.ts`): `POST /api/auth/password-reset/request` · `/verify` (trả `resetToken`) · `/reset`, công khai; máy chủ từ chối bằng
  400 kèm mã của lý do (`OTP_INCORRECT`, `OTP_EXPIRED`, `RESET_TOKEN_INVALID`…) và `resetErrorKey` nói đúng lý do; máy chủ cũ trả 400 không mã
  thì màn nói lý do theo bước.
