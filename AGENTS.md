# AGENTS.md — LoadMaster Web

Đọc file này trước khi viết bất kỳ dòng code nào trong repo.

File này là **luật sống**: khi thực tế phát triển cho thấy một luật cũ sai hoặc thiếu,
sửa luật ở đây cùng lúc với sửa code, đừng để code và luật lệch nhau. Mỗi luật mô tả trạng thái **hiện tại**; mã issue trong ngoặc (FE-6-03…)
chỉ để tìm lại lý do.

## 1. Sản phẩm

LoadMaster là hệ thống lập kế hoạch và tối ưu chất xếp hàng hóa 3D cho doanh nghiệp vận tải vừa và nhỏ tại Việt Nam. Đây là repo frontend.

Giao diện **tiếng Việt**. Một codebase responsive phục vụ **8 vai trò** của backend v2 (FE-0-01, FE-0-03, FE-0-06, D-63) — ba vai trò nền
tảng, năm vai trò của công ty logistics (khách hàng của app); `ROLES` là đúng tám vai trò này. Mã FE là nội bộ; mã backend nằm ở
`BACKEND_ROLE_CODES` (`types/user.ts`), `-api.ts` đổi khi nối API:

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

Backend là Spring Boot monolith + PostgreSQL, cộng một Python FastAPI service riêng cho tối ưu. Giao tiếp REST + WebSocket.

**Trạng thái hiện tại:** mặc định toàn bộ dữ liệu là mẫu. Đặt `VITE_AUTH_SOURCE=keycloak` thì đăng nhập qua Keycloak của backend, và các
nhóm đã nối — người dùng, nhật ký, công ty, gói cước và credit, bảng lương tài xế (đơn giá, tính và chốt tháng, phiếu lương), liên hệ của khách,
yêu cầu hỗ trợ, kho kiện, màn kho xếp hàng, màn tài xế (cả Xuất phát), màn Giám sát, bảng điều khiển — đọc ghi backend thật, chuyến (danh sách,
Chi tiết, sửa, huỷ, tối ưu xếp hàng, So sánh,
Planner xem và Duyệt) theo máy chủ, đội xe và loại xe chỉ đọc (`VITE_API_FEATURES` chọn nhóm); phần máy chủ chưa có thì ẩn, chuông đọc
máy chủ khi nhóm `notifications` nối (mục 9 "Nối backend"). Kho nằm trong bộ nhớ từng tab; các tab **cùng trình duyệt** dùng chung
nó qua `BroadcastChannel` (mục 9, FE-BL-06): hai tab mở hai người dùng khác nhau thấy việc của nhau, nhưng không lưu bền (đóng hoặc tải lại
mọi tab là về seed) và không thay backend (trình duyệt hay máy khác không thấy gì). Phân quyền **giả lập ở FE** (LM-084, D-41).

**Phân quyền**

- Ma trận `features/auth/permissions.ts`: **một bảng** `ROLE_PERMISSIONS` theo PRD v2 mục 5.2 cộng `contacts.handle`, `companyProfile.manage`, `trialRequests.manage`, `companyWarehouses.manage`, `payroll.manage`, `payroll.viewOwn`, `assistantStats.view`, `assistantLearning.manage`, đúng 40 quyền; đọc quyền qua
  `can`/`permissionsOf`; thứ tự `PERMISSIONS` là thứ tự dòng của Ma trận quyền. Ba vai trò nền tảng **không có quyền vận hành**: quản trị hệ
  thống có `companies.manage`, `users.manage`, `audit.view`, `contacts.handle`, `trialRequests.manage`, `assistantStats.view`, `assistantLearning.manage`; quản lý nền tảng `subscriptionPlans.manage`,
  `companies.manage`, `trialRequests.manage`, `assistantStats.view`; hỗ trợ khách hàng `support.handle`, `contacts.handle`, `assistantLearning.manage`. Quản trị công ty có `companyProfile.manage`,
  `users.manage`, `audit.view`, `billing.manage`, `support.create`. Quản lý công ty thêm `companyWarehouses.manage` (`/quan-ly-kho`) và `payroll.manage` (`/bang-luong`). Điều phối viên và nhân viên kho thêm `payroll.viewOwn` (`/phieu-luong`).
- Mỗi nhóm route bọc `RequirePermission` (`guarded(…)` trong các file của `app/routes/`, `app/App.tsx` chỉ ghép lại thành `routes`), thiếu quyền là màn 403 (`app/ForbiddenPage.tsx`) có nút về màn chính; thanh
  điều hướng chỉ hiện mục có quyền; nút ghi ẩn qua `useCan()`. Backend thật phải kiểm lại ở server. Màn mới thêm route vào đúng nhóm quyền.
- **Khách hàng Manager:** `/khach-hang` dùng `customers.manage`, API Customer hiện có (chỉ khi nhóm `trips` nối máy chủ; kho mẫu không có mục điều hướng và mở thẳng là về màn chính); danh sách phân trang, tìm tên/điện thoại/địa chỉ, thêm/sửa, không xoá. Dispatcher giữ luồng thêm khách trong yêu cầu giao; hai nơi dùng chung form `NewCustomerFields` (`customer-form.ts`, zod): lỗi nhập nằm dưới ô, không toast.
- **Quyền theo màn:** `requirements.view` mở `/yeu-cau-giao` (quản lý công ty, điều phối viên; `/don-hang` chuyển hướng sang đó), tạo, sửa, xoá theo
  `requirements.edit` — của **điều phối viên** (như backend); đưa yêu cầu vào chuyến / gỡ khỏi chuyến là sửa chuyến, theo `trips.edit` của điều
  phối viên; kho không xét vai trò cho các hàm yêu cầu giao (D-72). `packages.view` mở Kho kiện `/kien-hang` (nhân viên kho, điều phối viên, quản lý
  công ty); nút ghi của màn đó và `/loai-kien` theo `packages.manage` của **nhân viên kho** — backend giao `PACKAGE_MANAGE`, `PACKAGE_TYPE_MANAGE`
  cho `WAREHOUSE_WORKER`; gỡ cờ kiện: điều phối viên hoặc nhân viên kho. Nhân viên kho còn có `/kho-khach-hang` (khách gửi hàng, `warehouse.operate`).
  Trang khách gửi hàng sở hữu vùng cuộn dọc ở main (`min-h-0 overflow-y-auto`, focus được bằng bàn phím); card và accordion cuộn cùng trang, không có scrollbar riêng. AppShell giữ 100dvh/overflow-hidden và navbar ở ngoài vùng cuộn.
  cho `WAREHOUSE_WORKER`; gỡ cờ kiện: chỉ điều phối viên (`trips.edit`, như máy chủ), "đã tìm thấy" kiện
  mang cờ "Không tìm thấy": chỉ nhân viên kho. Nhân viên kho còn có `/kho-khach-hang` (khách gửi hàng, `warehouse.operate`).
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
  `monitoring.view` mở `/giam-sat` và vị trí xe ở Chi tiết chuyến (điều phối viên, quản lý công ty), `exceptions.report` ("Báo sự cố" ở `/giam-sat`
  của điều phối viên, "Sự cố trên đường" ở màn điểm giao của tài xế), `exceptions.resolve` (tìm tuyến khác, chuyển quản lý, đã xử lý — điều phối
  viên), `deadlines.renegotiate` (tab "Sự cố cần xử lý" — quản lý công ty).
- **Điều phối viên duyệt phương án** (FE-0-07, D-80): `plans.approve` (chỉnh tay và Duyệt trong Planner) là của điều phối — lập chuyến, chạy tối ưu,
  chỉnh tay, rồi "Duyệt phương án" / "Duyệt bản chỉnh". Quản lý công ty chỉ đọc + xuất báo cáo: mở Planner ở chế độ chỉ xem, một dòng lý do. Không có hàng đợi `/duyet` hay quyền duyệt của quản lý.
- Đường dẫn của các màn đã bỏ (`/lo-hang`, `/nhan-hang`, `/duyet`) là màn 404.
- **Trang công khai** `/gioi-thieu` (giới thiệu + form liên hệ), `/bang-gia`, `/chinh-sach-bao-mat`, `/dieu-khoan-su-dung` và `/phuong-an-mau` (`features/marketing`,
  hằng `PUBLIC_HOME`, `PUBLIC_PRICING`, `PUBLIC_PRIVACY`, `PUBLIC_TERMS`, `PUBLIC_SAMPLE_PLAN` ở `auth/landing.ts`) nằm **ngoài** `RequireAuth`, không đòi quyền nào; người đã đăng nhập vẫn mở được (nút "Vào ứng dụng" thay "Đăng nhập"). Gốc
  `/` (`RootLandingPage`): khách sang `/gioi-thieu` (giữ query và neo), người đã đăng nhập sang màn chính của vai trò, lúc đang mở lại phiên Keycloak chưa quyết gì; mở trang khác khi chưa đăng
  nhập vẫn về `/dang-nhap` (nhớ trang đó). **Hai trang pháp lý** dùng chung khung `marketing/legal/` (`LegalPage`: dải trời có bộ chuyển hai
  tài liệu, ngày "Cập nhật lần cuối" và nút in; tóm tắt; mục lục dính từ 1.024 px với `aria-current`, hẹp hơn là `<details>` thu gọn; mục đánh
  số có neo, chữ 16 px, dòng khoảng 75 ký tự; hai thẻ cuối "Đọc cùng" — trang kia — và "Còn câu hỏi?" — form liên hệ; không nút chính; bản in
  bỏ đầu trang, chân trang, trợ lý, mục lục). **Chính sách bảo mật** `/chinh-sach-bao-mat` (`marketing/privacy/`, nhánh từ điển `privacy`):
  mười hai mục, **Điều khoản sử dụng** `/dieu-khoan-su-dung` (`marketing/terms/`, nhánh `terms`): mười một mục. Mỗi câu nói đúng điều mã hôm
  nay làm và chọn theo nguồn đang chạy (máy chủ hay bản demo: `usesBackend(…)`, `REGISTRATION_CAPABILITIES`, `backendConfig.authSource`) —
  người đọc yêu cầu liên hệ theo `CONTACT_READER_ROLES` (`contacts/contact-readers.ts`: máy chủ cho thêm quản lý nền tảng), máy chủ trả lời
  qua email (Brevo), email của máy chủ khi đăng ký, VNPay khi thanh toán thật, Goong khi tìm địa chỉ và tính tuyến, nhà cung cấp mô hình AI của trợ lý — không nêu tên, chủ dự án chốt 28/11 — khi trợ lý AI nối máy chủ (nhóm `assistant`: câu hỏi cho Lumo và mô tả hàng của bản thử; câu hỏi đó có thể được đội hỗ trợ xem lại ở màn Lumo học, email và số điện thoại đã che — một câu riêng của mục "Bản thử trên trang giới thiệu và trợ lý"), Expo cùng dịch vụ thông báo của Google / Apple khi máy chủ bật thông báo đẩy của app điện thoại, bằng chứng giao hàng và bản chép offline của app điện thoại (nhóm `driver`); dấu tích đồng ý chỉ để
  form cho gửi, không gửi đi. Mọi số là tham số từ hằng của code (credit, kỳ gói, ngưỡng sắp hết credit từ `BILLING_CONSTANTS`; hạn ký thoả
  thuận dùng thử, ngày xoá và ngày cập nhật ở `legal/legal-facts.ts`). Hạn lưu trữ chỉ nói thứ code có (dùng thử: khoá sau 72 giờ, xoá 30 ngày
  sau khi hết hạn); dữ liệu khác trên máy chủ ghi "chưa ấn định". Không pháp nhân, địa chỉ, mã số thuế, email hay cam kết tuân thủ nào chưa
  có — hỏi về dữ liệu đi qua form liên hệ; thông tin liên hệ chỉ hiện khi `SITE_INFO` có giá trị. Sửa luật thu hay lưu dữ liệu (ô của form,
  nơi lưu phiên, bản đồ, GPS), giá credit hay luật gói thì sửa trang tương ứng và `LEGAL_UPDATED_AT` cùng lúc.
- **SEO** (`lib/seo/`): `index.html` mang thẻ mô tả, Open Graph, Twitter và ảnh chia sẻ `public/og-image.png` (1.200 × 630); `usePageMeta`
  (`app/route-title.ts`, cùng nhịp với tiêu đề tab) đặt mô tả (nhánh `seo`), `robots`, `canonical` và `og:url` theo route. Chỉ năm trang được
  lập chỉ mục (`SEO_PAGES` ở `lib/seo/site-files.ts`): `/gioi-thieu`, `/bang-gia`, `/chinh-sach-bao-mat`, `/dieu-khoan-su-dung`,
  `/phuong-an-mau` (khi route đó có) — mọi màn khác (đăng nhập, đăng ký, trong ứng dụng, 403, 404) `noindex`. Tên miền không viết
  trong code: `VITE_SITE_URL` (tuỳ chọn, `lib/site-config.ts`) bật `canonical`, `og:url`, ảnh chia sẻ tuyệt đối và `sitemap.xml`; plugin
  `seo` của `vite.config.ts` sinh `robots.txt` (luôn) và `sitemap.xml` (khi có `VITE_SITE_URL`). JSON-LD: `SoftwareApplication` ở trang giới
  thiệu và `FAQPage` từ Hỏi đáp (`FaqStructuredData`) — không đánh giá, giá, email hay số điện thoại.
- Bảng điều khiển ở `/tong-quan` (`/dashboard` chuyển hướng sang đó). Ai đã đăng nhập
  trong lúc layout `RequireAuth` đang mở — kể cả phiên Keycloak mở lại **sau** khi layout mount — đăng xuất thì về `/dang-nhap`, không nhớ trang:
  "đã thấy người đăng nhập" là state ghi trong lúc vẽ, không chụp lúc mount. Màn đăng nhập có nút "Về trang giới thiệu" ở cuối cột
  form, cạnh hai liên kết pháp lý (`AuthFrame`).
- **Đăng ký công khai** — ba route ngoài `RequireAuth`, **chỉ khi nối backend** (nhóm `registration`, `REGISTRATION_CAPABILITIES`; hằng
  `TRIAL_REGISTRATION`, `GUEST_REGISTRATION`, `REGISTRATION_SUCCESS` ở `auth/landing.ts`): `/dang-ky-trai-nghiem` đăng ký dùng thử gói Basic
  (thông tin công ty, mã OTP qua email, máy chủ kiểm sơ bộ rồi nền tảng duyệt ở `/nen-tang/yeu-cau-dung-thu`); `/dang-ky` tự đăng ký trả phí
  (thông tin, OTP, điều khoản, chọn gói, thanh toán — máy chủ tạo tài khoản); `/dang-ky-thanh-cong` báo đã tạo tài khoản — máy chủ gửi
  `paymentStatus=failed` thì nói thanh toán chưa hoàn tất, chưa có tài khoản, nút chính "Đăng ký lại"; `success` có dấu "Đã thanh toán"; không gửi
  (máy chủ cũ) thì không nói đã trả tiền hay chưa. Lối vào cho khách
  chưa đăng nhập, dễ thấy nhất trước: **nút chính** của khối mở đầu `/gioi-thieu` là "Đăng ký trải nghiệm" ("Nhận tư vấn" lùi thành nút kính
  cạnh nó); đầu trang có nút kính "Đăng ký trải nghiệm" từ 768 px và "Đăng ký dùng ngay" từ 1.280 px (hẹp hơn hai mục nằm trong nút menu); màn
  đăng nhập có hai thẻ dưới form (`LoginSignUp`) khác hẳn nhau ở nền và hình: "Dùng thử miễn phí 14 ngày" nền cyan nhạt, tờ lịch; "Đăng ký dùng
  ngay" nền tối `--signup-now`, xe đang chạy — cả hai là liên kết, nút chính của màn vẫn chỉ là "Đăng nhập"; thẻ gói có nút phụ ("Đăng ký trải nghiệm" chỉ ở gói Basic). Người đã đăng nhập không thấy
  lối vào nào (đầu trang, khối mở đầu, thẻ gói, chân trang). Câu dưới bảng gói và bước cuối của dải liên hệ (ba bước "Sau khi bạn gửi", chỉ từ 640 px)
  nói đúng theo nguồn: khách tự đăng ký được thì là `signUpNoteSelf`, kho mẫu thì "tài khoản do đội LoadMaster tạo". Kho mẫu (D-20) ẩn mọi lối vào, ba route chuyển về form liên hệ
  của `/gioi-thieu` (dùng thử / báo giá, giữ gói) hoặc trang giới thiệu, và tài khoản công ty do đội LoadMaster mở sau yêu cầu liên hệ. Tài khoản
  dùng thử phải ký thoả thuận dịch vụ trong 72 giờ; quá hạn thì bị gắn cờ (màn khoá `TrialAccountLockedView`, gửi yêu cầu mở khoá) và bị xoá hẳn
  30 ngày sau khi hết hạn dùng thử. Chỉ quản trị công ty đọc và ký thoả thuận (`GET /api/agreements/my-agreement`, máy chủ chỉ cho vai trò
  đó): `useMyAgreementQuery` không gọi máy chủ với vai trò khác, nên banner, hộp ký và phần ký của màn khoá chỉ có ở quản trị công ty.
  **Khung đăng ký** (`registration/RegistrationShell`, dùng chung cho cả ba route): dải trời là con đường có các mốc (`<ol>`, mốc đang đứng mang
  `aria-current="step"`), xe của `FooterTruck` chạy tới mốc hiện tại; dưới là thẻ của bước (`StepCard`: `<h1>` nói việc phải làm, nhận focus khi
  sang bước) và **phiếu đăng ký** bên phải (`RegistrationSlip`; hẹp hơn 1.024 px thì dưới thẻ): công ty, người quản trị, gói và số tiền điền dần
  theo form, không nút chính; "Đổi gói" có ở mọi bước trước bước trả tiền. Đang gửi thì khoá ô bằng `fieldset`, nút giữ nguyên chỗ và có xe chạy —
  không lớp phủ. Sang bước mới không toast, vì màn đã cho thấy. Số tiền trả theo năm là 12 lần giá tháng, đúng số máy chủ thu: không viết "bớt n %"
  khi máy chủ không giảm giá.
- **Khoá theo gói cước** (chỉ khi đăng nhập bằng máy chủ; quyết định tạm của chủ sản phẩm 15/11/2026, sẽ xem lại): công ty **không có gói đang
  hiệu lực** — chưa từng có gói, gói `EXPIRED`, hoặc gói đã quá `expiresAt` — thì máy chủ (`FlaggedUserEnforcementFilter`) trả 403
  `SUBSCRIPTION_EXPIRED` cho mọi API nghiệp vụ của người công ty đó, và `GET /api/users/me` trả `subscriptionExpired: true`. App
  (`AppShell`): quản lý công ty, điều phối viên, nhân viên kho, tài xế chỉ thấy màn khoá `TrialExpiredLockedView` (một nút Đăng xuất); quản trị
  công ty chỉ còn `/goi-cuoc` và `/thanh-toan/**` (thanh điều hướng còn đúng mục "Gói và credit" và nút "Yêu cầu hỗ trợ") để gia hạn hoặc đăng
  ký gói. Ba vai trò nền tảng không bị khoá. App di động khoá tài xế, nhân viên kho theo cùng cờ. Kho mẫu **không** khoá (D-94 còn ở kho mẫu,
  mục 9 "Gói cước, credit, thanh toán") — đổi kho mẫu theo khi chủ sản phẩm chốt luật.
- **Đăng nhập ở màn của app** — kho mẫu lẫn Keycloak: một form email + mật khẩu (mục 9 "Nối backend"). Ngoại lệ duy nhất: client của realm
  chưa bật Direct Access Grants (`login-not-enabled`) thì app chuyển sang trang đăng nhập của Keycloak (authorization code + PKCE S256, quay về
  `/dang-nhap`, `keycloak-session.ts`). Đăng nhập bằng máy chủ có thêm `/quen-mat-khau` (`PasswordResetPage`, ngoài `RequireAuth`, không đòi quyền): email → mã 6 chữ số
  gửi qua email → mật khẩu mới; mở từ "Quên mật khẩu?" của màn đăng nhập, từ lỗi mật khẩu tạm và từ thẻ Đổi mật khẩu của Hồ sơ (`?email=` điền
  sẵn). Kho mẫu không gửi được mã nên chế độ kho mẫu không có liên kết đó, và mở `/quen-mat-khau` là về `/dang-nhap`.
- **Đầu trang công khai** (`PublicHeader`, dải trời dính trên cùng): mục của trang thành hàng từ 1.024 px với chuột, từ 1.366 px trên máy cảm
  ứng (điều khiển 56 px: ở 1.024–1.365 px hàng mục đè lên nút ngôn ngữ khi có nút đăng ký) — nơi bốn mục vừa cả hai ngôn ngữ —, hẹp hơn thì gom
  vào nút menu `PublicNavMenu` (40 px, 56 px trên máy cảm ứng, mỗi mục 56 px; chọn một mục thì focus tới tiêu đề của phần đó, không về nút menu).
  Hàng mục nằm trong khay kính `.glass-nav` có chỉ báo trượt `.glass-follow` (`components/useGlassFollow`): chỉ báo đứng ở trang đang mở,
  và trên `/gioi-thieu` ở phần đang đọc (`useHeaderScroll`, `data-active` — chỉ là hình, không `aria-current`). Qua khỏi khối mở đầu thì
  đầu trang đặc lại (`data-scrolled`, `public-header.css`); trang giới thiệu có vạch tiến độ cuộn 2 px (`PublicPage progress`,
  `.landing-progress`), trang khác không. Để đủ chỗ cho nút đăng ký: lề mục 8 px tới dưới 1.536 px, khe giữa các nhóm 12 px và khe giữa các
  nút 8 px tới dưới 1.280 px. `e2e/public-header.spec.ts` đo đầu trang của khách **có nút đăng ký** ở 360 → 1.440 px, vi / en, chuột / cảm
  ứng (không điều khiển nào tràn khỏi hàng, chồng nhau hay xuống dòng; trang không cuộn ngang) — spec trả lời thay dev server cho module
  `registration-capabilities.ts`, nên dời hay đổi tên module đó thì sửa spec. Đổi mốc, nhãn hay lề ở đầu trang thì chạy lại spec này. Ngôn ngữ là `LanguageSwitch` từ 640 px, hẹp hơn là `LanguageMenu`; logo có vùng bấm 48 px (56 px cảm ứng). Trang có liên kết "Bỏ
  qua tới nội dung chính" (chỉ hiện khi nhận focus; đưa focus vào `<main>` mà không đổi neo). Tới một phần qua neo thì tiêu đề `<h2>` của phần
  nhận focus (`useHashScroll`; neo mã hoá hỏng như `#%` coi như không có neo). Điều khiển trên dải trời của hai trang công khai và màn đăng nhập
  (nút chính, nút kính, nút về, "Đăng nhập") ghép `SKY_FOCUS` (`components/sky-focus.ts`): vòng focus `--cyan-300` thay `--primary` ngay ở
  `className`, không đổi biến thể của `Button`, nên màn trong khung ứng dụng giữ nguyên. Điều khiển của khung 3D trang giới thiệu cũng ghép
  `SKY_FOCUS`, 44 px (56 px cảm ứng). Chip và nhãn nhỏ của hai trang công khai ghép `PUBLIC_TOUCH_TAG` (`public-chrome.ts`): chữ 16 px, xuống
  dòng được trên máy cảm ứng.
- **Cảnh kho của màn đăng nhập và quên mật khẩu** (`auth/yard/YardScene`, `useYardVideo`): video 8 giây lặp dựng sẵn từ mô hình 3D
  (`src/assets/auth/kho.webm`, `kho.mp4`, ảnh tĩnh `kho.webp`), không tải Three.js, `aria-hidden`, không chữ. Cảnh lặp quá 5 giây nên **luôn có nút
  Tạm dừng / Tiếp tục** ở góc (WCAG 2.2.2). `preload="none"`: video chỉ tải khi cảnh lộ ra; dừng khi cảnh ra khỏi khung nhìn hoặc tab ẩn; người
  xem đã bấm dừng thì không tự chạy lại. Giảm chuyển động, tiết kiệm dữ liệu, không có `IntersectionObserver` (jsdom), hoặc video tải lỗi: chỉ ảnh tĩnh,
  không có thẻ video và không có nút. Hết tệp để thử thì trình duyệt chỉ báo `error` ở `<source>` cuối, `play()` treo — nghe ở đó.
- **Trang giới thiệu** `/gioi-thieu`: khối mở đầu tối `.landing-cinema` (tiêu đề, nút chính "Nhận tư vấn" tới `#lien-he` — khi nối backend
  cho khách chưa đăng nhập là "Đăng ký trải nghiệm", mục "Đăng ký công khai" ở trên —, nút kính "Thử với hàng của bạn" tới `#thu-ngay`,
  khung 3D chuyến mẫu,
  dải "Ba chuyện quen thuộc của một chuyến hàng" `LandingProblems` — ba chuyện, mỗi chuyện kèm việc ứng dụng làm thật, không số —, dải "Vì sao
  xếp tay không xuể" (mục dưới)) · "Một chuyến hàng trên LoadMaster" `#cach-hoat-dong` (mục dưới) · "Một chuyến, bốn màn" `#vai-tro` (mục
  dưới) · "Thử với hàng của bạn" `#thu-ngay` (mục dưới) · Gói cước `#goi-cuoc` (cùng truy vấn
  với Bảng giá; gói mang cờ tạm được nói bằng **một câu** dưới tiêu đề kèm tên các gói đó — `landing.plans.provisional` —, không nhãn trên
  từng thẻ, Bảng giá cũng vậy — câu nằm dưới lưới thẻ) · Hỏi đáp `#hoi-dap` (`marketing/faq/`: sáu chủ đề của trợ lý Lumo `FAQ_TOPICS` — câu hỏi là `chip`, câu trả lời và liên kết
  là `TopicAnswer` với cùng `useAssistantContext`, không chữ riêng; mỗi câu một `<details>` gốc, dòng câu hỏi 44 px, 56 px trên máy cảm
  ứng, mũi tên xoay bằng CSS và không quay khi giảm chuyển động) · dải liên hệ tối `.landing-closing` `#lien-he` · chân trang. Menu đầu
  trang bốn mục (`PUBLIC_LINKS`: Cách hoạt động, Thử ngay — tới `#thu-ngay`, neo ở module thuần `try/try-anchor.ts` —, Bảng giá, Liên hệ) —
  Hỏi đáp mở từ chân trang. Cả trang nằm trong
  `RevealProvider`: chữ và thẻ hiện ra **một lần** khi cuộn tới (`features/marketing/reveal`, mục 8). Trên điện thoại cảm ứng 390 px cả trang
  không quá 14 màn hình (đo 20/11/2026: 13,7 tiếng Việt, 14 tiếng Anh): dưới 640 px các phần sáng và dải liên hệ có lề trên dưới 32 px, câu mô
  tả dưới tiêu đề phần 16 px (`SectionHeading`), thẻ gói lề 16 px, hai nút mở đầu cách nhau 8 px để cùng một hàng.
- **"Một chuyến hàng trên LoadMaster"** (`marketing/journey/`, `LandingJourney`): năm chặng theo thứ tự (`CHAPTERS` ở `journey-model.ts`) —
  Lập chuyến và chọn phương án (điều phối viên) · Soạn và xếp ở kho (nhân viên kho) · Trên đường (điều phối viên) · Tại điểm giao (tài xế) ·
  Giao xong, báo cáo và tính lương (quản lý công ty) —, mỗi chặng một `RoleBadge`, một đoạn chữ và một hình dựng từ chính ứng dụng: bảng so các
  phương án của lần chạy mẫu (`JourneyPlans`, bốn chỉ số của bộ chọn phương án, "Tốt nhất" trung tính như màn So sánh) kèm hai số cố định của một lần chạy, ba cách đối chiếu,
  sơ đồ tuyến kèm mức hạn, số của điểm 1 (`JourneyStop`), phiếu lương chỉ có tên dòng (`payroll.statement.*`, không số). Cạnh danh sách là
  thùng xe SVG dính theo cuộn (`JourneyTruck`, `aria-hidden`; từ 1.024 px là cột phải, hẹp hơn là dải dính dưới đầu trang): 35 kiện của
  bốn điểm giao, lên xe ở chặng kho (điểm cuối trước, từ sàn lên), xuống xe ở chặng điểm giao (điểm 1 trước, từ trên xuống) — hình học
  thuần `truckBoxes`, có test. Từ 1.024 px mỗi chặng cao ít nhất 40 % khung nhìn (chặng cuối không) để thùng xe có quãng cuộn mà không để
  khoảng trống lớn giữa các chặng; dưới 640 px chặng cao theo nội dung, không vạch nối và ô icon (còn `RoleBadge`, chữ 16 px trên máy cảm
  ứng), sơ đồ tuyến chỉ còn chip mức hạn, bảng so tràn hết bề ngang, chặng cuối không có phiếu lương — cả phần không quá 2.200 px ở 390 px. `useJourneyProgress` (IntersectionObserver, một khung hình mỗi lần cuộn, mốc 55 % chiều cao khung nhìn) ghi
  thẳng vào DOM `--p`, `data-chapter`, `data-reached` — không state React theo cuộn. Không IntersectionObserver thì không ghi gì, CSS giữ thùng
  đầy (`--p` mặc định 0,5); giảm chuyển động thì hình đổi theo chặng, không theo từng điểm cuộn; chữ không bao giờ ẩn chờ cuộn. Bảng và số của
  điểm 1 đọc **cùng truy vấn** lần chạy mẫu với khung 3D (`useJourneySample`, khoá `['landing', 'sample-candidates']`); không Web Worker hay
  bật tiết kiệm dữ liệu thì không chạy — vạch giữ chỗ và một câu nói vì sao.
- **"Vì sao xếp tay không xuể"** (`marketing/why/`, `LandingWhy`, cuối `.landing-cinema`): khách chọn số điểm giao (thanh kéo gốc, 1–8) và
  số kiện (nhóm radio, mốc cuối là 366 kiện của chuyến mẫu); trang đếm tại chỗ số thứ tự đi qua các điểm (n!) và số cách chọn hướng đặt (6^k)
  — phép đếm thuần `why-count.ts`, có test, không phải số đo; số lớn viết "≈ a × 10^b" kèm số chữ số, trình đọc màn hình đọc thành lời. Không
  nút chính. Cao tối đa 520 px ở 390 px.
- **"Một chuyến, bốn màn"** (`marketing/roles/`, `LandingRoles`, `#vai-tro`, ngay sau "Một chuyến hàng"): bốn vai trò của một chuyến là bốn
  tab Radix (cao 56 px, dưới 640 px lưới 2 × 2) — điều phối viên (màn Giám sát trên máy tính: sơ đồ tuyến, chip mức hạn, nguồn "Mô phỏng",
  dòng giờ nghỉ bắt buộc, tính bằng `@/domain/routing` trên tuyến mẫu `roleRoute`), nhân viên kho (màn xếp trên máy tính bảng), tài xế (màn
  điểm giao trên điện thoại, kèm **một câu** về ứng dụng di động — không huy hiệu, liên kết cửa hàng hay QR), quản lý công ty (KPI và biểu đồ
  khối lượng theo điểm). Mỗi khung thiết bị dựng lại màn thật thu nhỏ theo `em` (`roles.css`), `aria-hidden` kèm bản chữ `sr-only`, không
  nút bấm được trong hình; bốn bảng luôn dựng và chồng một ô lưới nên đổi tab không làm trang nhảy. Số tính từ chuyến mẫu (`roles-model.ts`)
  kèm một câu nguồn, không MOCK RESULT. Cao tối đa 800 px ở 390 px.
- **"Thử với hàng của bạn"** (`marketing/try/`, `LandingTry`, `#thu-ngay`, ngay sau "Một chuyến, bốn màn"): hai tab — "Xếp thử xe của bạn"
  (dưới) và "Tải trục" (`TryAxleTab`: xe mẫu 3,5 tấn có hai trục, hai thanh kéo khối lượng hàng và trọng tâm, số là `axleLoadsOf` của ứng
  dụng, vượt có chữ "Vượt"). Tab xếp thử: khách nhập lòng thùng (cm) và tải
  trọng (kg), một tới bốn loại kiện (cm, kg, số kiện, điểm giao 1–4; tổng tối đa 1.000 kiện — cổng hiệu năng của bộ tối ưu mô phỏng), form
  react-hook-form + zod, lỗi là mã (`try-form.ts`); mở ra với xe 3,5 tấn 520 × 200 × 200 cm và hai loại thùng cho hai điểm giao (84 thùng 60 × 40 × 40 cm,
  20 thùng 80 × 60 × 50 cm — 104 kiện, 1.860 kg) để chạy được ngay và lần chạy đầu đã có màu hai điểm giao, ba phương án khác nhau. Giả định của
  bản thử (cửa bằng lòng thùng, không vật cản, không trục; luật kiện mặc định) nằm trong "Tính thế nào?" cuối form, không thành đoạn văn. Nhóm nghìn của ô số
  không bắt đầu bằng 0 ("0,500" là lỗi, không phải 500); đổi một ô số kiện thì các ô số kiện khác được kiểm lại (`deps`), để lỗi quá trần
  tổng tự hết. Form cao hơn một màn hình nên từ 1.280 px (màn cao từ 768 px) cột kết quả dính dưới đầu trang, và tính xong thì cột được cuộn
  vào khung nhìn nếu đang bị cắt (`try/try-scroll.ts`; nhảy thẳng khi giảm chuyển động; cột cao hơn màn hình thì không cuộn).
  **Mô tả hàng bằng lời** (`TryDescribe`, đầu cột form, **chỉ khi nhóm `assistant` nối máy chủ** — kho mẫu, CI, E2E không có ô này): khách
  gõ mô tả (tối đa 1.000 ký tự, có bộ đếm; một dòng nói Lumo Assistant — trợ lý AI của LoadMaster — hỗ trợ điền form, nhắc kiểm lại số; không nêu nhà cung cấp mô hình), bấm "Điền giúp
  tôi" (nút phụ, luôn bấm được: ô trống thì không gửi, ô báo cần gõ mô tả kèm câu ví dụ và nhận focus) → `try-extract-api.ts` (`POST /api/assistant/public/try-extract`, không token, `{ text, locale, guestKey }` —
  cùng mã khách với trợ lý) → `useTryExtract` (mutation; ô và lượt điền giữ ở `LandingTry` qua `useTryDescribe`, đổi tab vẫn còn). Kết quả
  thành chữ của form (`try-extract-values.ts`: không nhóm nghìn, dấu thập phân theo ngôn ngữ, `null` là ô trống; xe `null` giữ thùng xe đang
  có; một tới bốn loại kiện thay loại cũ; điểm giao không đọc được tạm để điểm 1) rồi `form.reset` và chỉ kiểm các ô còn thiếu — `missing` của
  máy chủ cộng ô trống, quá bốn loại, quá 1.000 kiện mà FE tự thấy. **Bộ tối ưu không chạy**: khách kiểm lại rồi tự bấm "Tính phương án";
  đã có kết quả thì câu báo kết quả cũ hiện như khi sửa tay. Dưới ô: vùng `status` nói đã điền gì (không toast), "Lumo đã giả định" (chữ của
  máy chủ, giữ nguyên) và "Cần bạn nhập thêm" (nhãn ô của form, `try-extract-text.ts`). Không nhận ra kiện nào, hay máy chủ lỗi (`ASSISTANT_*`,
  `INVALID_INPUT`, lỗi mạng): form giữ nguyên, một dòng nói chưa điền được. Chính sách bảo mật nói mô tả đi qua máy chủ tới nhà cung cấp mô hình AI của trợ lý (không nêu tên); dòng
  riêng tư cuối form khi có ô này là `form.privacyWithDescribe` (số trong form ở lại trình duyệt, chỉ mô tả được gửi khi bấm "Điền giúp tôi").
  Chỉ chạy khi bấm "Tính phương án" — **nút phụ**, nút chính của trang ở phần mở đầu —: `try-api.ts` → `useTryRun` (mutation; bấm lại
  thì huỷ lần cũ) gọi `optimizeCandidates` của chính bộ tối ưu mô phỏng (Web Worker khi có, luồng gọi khi không), một lần chạy ra một
  tới ba phương án; không tài khoản, kho mẫu, credit hay máy chủ. Xe của bản thử: cửa sau bằng lòng thùng, không vật cản, **không trục**; kiện theo
  mặc định của kiện thêm lẻ (`cargoFromPackage`). Mỗi thẻ phương án: chữ cái + mục tiêu, hình SVG `PlanThumbnail` (không
  Three.js), bốn chỉ số `TRY_METRICS` — xếp được / tổng, chiều dài dùng, chồng lấn điểm giao (**chỉ khi** hàng có từ hai điểm giao; một điểm thì
  bỏ hàng, kèm câu), chiều cao trọng lượng —, kiện chưa xếp theo loại kèm lý do (`viewer.unplacedReasons`; riêng `DOOR_TOO_SMALL` là "Cao hoặc rộng hơn lòng thùng" — cửa của bản thử bằng lòng thùng,
  nên không nói "lọt cửa"). Bản thử không hỏi trục nên một câu dưới kết quả nói không kiểm tải trục; mục tiêu nào chọn trùng cách xếp thì lần
  chạy ra ít phương án hơn và một câu nói vậy (`landingTry.results.fewer`; `try-outcome.ts`).
  "Tốt nhất" trung tính như màn So sánh. **Pha "đang tính" và nhịp dựng** (`try/try-build.ts`, `try/try.css`; chỉ khi chuyển động của
  trang bật, `useRevealMotion` — giảm chuyển động, jsdom: kết quả về ngay, thẻ là hình cuối ngay). **Pha "đang tính"** (chủ dự án yêu cầu
  29/11/2026: bộ tối ưu mô phỏng xong trong vài trăm mili giây, hiện tức thì trông như giả): `useTryRun({ minMs })` giữ kết quả ít nhất
  `TRY_THINK_MS` (3 giây; lỗi vẫn báo ngay, bấm lại thì huỷ và bắt đầu lại); cột kết quả có danh sách bước `StepList` "Các bước của lần
  tính" — đọc thùng xe và n kiện, xếp phương án A, B, C (kèm mục tiêu), so sánh các phương án — đổi theo hẹn giờ (`TRY_STEP_STARTS`); thẻ giữ
  chỗ đang được xếp có viền azure và dải sáng (`Skeleton`), thẻ đã xếp có dấu kiểm. **Nhịp dựng**: tính xong, số có đủ ngay (vùng `status`
  đọc "đã tính xong" không chờ) và các thẻ **phát lại chỗ xếp thật** lần lượt A → B → C, so le 350 ms — kiện rơi vào chỗ theo thứ tự xếp
  (vách trước → cửa sau, sàn → nóc: `loadingRanks`, qua `build` của `PlanThumbnail`) trong 1 giây, vạch mảnh dưới hình chạy theo, số lăn tới
  số thật (`Odometer`: trình đọc màn hình chỉ nhận số cuối), nhãn "Tốt nhất" bật lên cùng lúc khi số của thẻ cuối lăn xong (~2,7 giây; mỗi
  phần dưới 5 giây của WCAG 2.2.2). Không nhãn MOCK RESULT: câu nguồn nói số do bộ tối ưu mô phỏng chạy trên trình duyệt tính. Form đổi
  sau lần tính thì có câu báo kết quả cũ. Dưới kết quả: "Đăng ký trải nghiệm" khi khách tự đăng ký được, không thì "Nhận tư vấn"; cạnh tiêu
  đề kết quả là liên kết "Xem phương án mẫu ở dạng 3D" (`/phuong-an-mau`). Từ 1.280 px
  form trái, kết quả phải (ba thẻ cạnh nhau từ 640 px); `e2e/landing-try.spec.ts` đo cột kết quả gọn trong một màn hình ở 1.440 × 900 và
  1.280 × 768, cả phần không quá 1.335 px (1.440) / 1.900 px (390, trước lần chạy).
- **"Tính thế nào?"** (`components/HowComputed` — nút `aria-expanded` mở danh sách nhãn + câu, chữ nút ở `common.howComputed`, nơi gọi đổi được bằng `toggleLabel`; `marketing/how/`: `PlanHow` + `how-entries.ts` dựng câu từ số của **chính lần chạy**, nhánh từ điển `landingHow`): dưới số của khung 3D mở đầu, thẻ phương án và tab Tải trục của bản thử, và trang
  `/phuong-an-mau`. Câu nói công thức bằng lời thường kèm số đã tính; số nào phương án không có (xe không trục, một điểm giao) thì bỏ dòng.
  Không tên thuật toán. Giả định của bản thử cũng nằm ở đây thay cho đoạn văn.
- **Phương án mẫu** `/phuong-an-mau` (`marketing/sample-plan/`, `SamplePlanPage`; phần 3D `viewer3d/SamplePlanViewer` tải lười): chuyến mẫu
  366 kiện, bốn điểm giao, **cùng truy vấn** lần chạy mẫu với khung 3D mở đầu (`useLandingSample`) trong khung 3D xoay được, bấm vào kiện
  được (cùng `SceneCanvas`, InstancedMesh). Chọn phương án (`StagePlans`), "Xếp hàng" theo `loadingOrder` hoặc "Dỡ hàng" ở điểm 1–4
  theo `unloadingOrder` (`viewer3d/sample/useSamplePlayback`, `useUnloadPlayback`: kiện điểm sau chắn lối có viền cảnh báo, che kín thì dừng
  kèm nút bỏ qua); `Timeline` phát / dừng / từng bước, phím Space · ← · → · Home trên cả trang; bốn góc nhìn; số của chuyến và của điểm kèm
  "Tính thế nào?". Trạng thái trên URL, slug không dấu (`sample-plan-url.ts`): `phuong-an=a|b|c`, `che-do=xep|do`, `diem=1–4`, `goc=…`
  (không ghi thì là B · xếp · góc chéo; liên kết app dựng luôn ghi `phuong-an` và `che-do`), giữ tham số khác (`lang`, `debug`). "Sao chép liên kết" (`ShareLink`): có `navigator.share` thì
  "Chia sẻ liên kết", không thì bộ nhớ tạm, phản hồi ở `role="status"`; không có cả hai thì không có nút. Không MOCK RESULT: một câu nguồn.
  Lối ra là logo kèm mũi tên về `/gioi-thieu`; một nút chính như khối mở đầu (`SampleCta`). Không WebGL / tiết kiệm dữ liệu / lỗi: `CargoArtwork`
  kèm câu, số vẫn đủ. Giảm chuyển động: không tự phát, thùng đầy. Từ 1.024 px khung 3D trái, cột số phải tự cuộn (trang cao đúng khung nhìn);
  hẹp hơn khung ở trên, cột ở dưới, nút 56 px trên máy cảm ứng. Lối vào: nút "Toàn màn hình" của khung 3D mở đầu (giữ phương án đang chọn) và
  liên kết của bản thử. `e2e/sample-plan.spec.ts`.
- **Chân trang công khai** (`PublicFooter`, `marketing/footer/`): dải đường có xe tải chạy vào một lần, khối thương hiệu (logo, khẩu
  hiệu, nút tới form liên hệ, ngôn ngữ), bốn cột — Sản phẩm (ba neo của trang giới thiệu, Bảng giá, Phương án mẫu 3D) · Dành cho (năm vai trò công ty, là
  chữ) · Hỗ trợ (Hỏi đáp → `#hoi-dap`, Liên hệ tư vấn → `#lien-he`, Chính sách bảo mật → `/chinh-sach-bao-mat`, Điều khoản sử dụng →
  `/dieu-khoan-su-dung`; hàng cuối không lặp lại hai liên kết pháp lý) · Tài khoản ("Đăng nhập" hay "Vào ứng dụng"; khách có thêm hai lối đăng ký khi nối backend)
  — và nút "Lên đầu trang", cùng hàng với bản quyền và phiên bản của web ("Phiên bản v1.5.0" — `APP_VERSION` của `lib/app-version.ts`, Vite thay bằng `version` của `package.json` lúc build; lên phiên bản là sửa `package.json`) ở mọi bề rộng. Dưới 640 px không có câu mô tả của khối thương hiệu và cột "Dành cho"
  (phần "Một chuyến, bốn màn" đã nói các vai trò). Cột chỉ chứa liên kết tới thứ **đang có**. Thông tin liên hệ của công ty ở `lib/site-info.ts` (`SITE_INFO`):
  email, số điện thoại, địa chỉ, mã số thuế đều `null` tới khi chủ sản phẩm đưa số thật, và chân trang không vẽ dòng nào cho giá trị `null`
  — không viết email hay số điện thoại chưa xác nhận vào code.
- **Khung 3D chuyến mẫu** (`LandingStage`; Three.js chỉ ở `viewer3d/LandingStageViewer` và `viewer3d/landing/`, tải lười): bộ tối ưu mô phỏng tính
  chuyến mẫu 366 kiện, bốn điểm giao ngay trên trình duyệt (Web Worker khi có), không backend, không credit: **một lần chạy ba phương án**
  (`optimizeCandidates`, `landing-plans.ts`). **Hai trang công khai không hiện nhãn MOCK RESULT** (quyết định của chủ sản phẩm 19/11/2026): câu mô
  tả khung và câu nguồn dưới bảng ba phương án nói số do bộ tối ưu mô phỏng tính. Dưới khung là bộ chọn **"Một lần chạy, ba phương án"**
  (`StagePlans`): ba nút 56 px (`aria-pressed`, tên "Phương án A — Gọn nhất"), dưới nút là số của phương án đang chọn (`FIGURE_ORDER`: chiều dài
  dùng, chồng lấn điểm giao, chiều cao trọng lượng, xếp được — `usePlanFigures`); chưa tính xong thì cùng bố cục, chỉ nhãn và vạch giữ chỗ. Bảng so các phương án nằm ở
  chặng đầu của "Một chuyến hàng". Giá trị tốt nhất đánh dấu trung tính như màn So sánh
  (`lib/plan-metric-rows.ts`: in đậm + nhãn xám "Tốt nhất"; số bằng nhau hay thiếu ở một phương án thì không đánh dấu).
  Mặc định là B, Gom theo điểm giao (`DEFAULT_PLAN`); chọn phương án khác thì xe xếp lại theo nó từ pha xếp (`replayFrom(LOADING_AT)`), giảm chuyển động thì đổi ngay sang thùng đầy.
  Mọi số trên bộ chọn là của lần chạy. Cảnh là một sân kho thu nhỏ — xe, sàn
  dock, bốn làn chờ theo màu điểm giao, nhà kho — chỉ để minh hoạ, không chữ, không số. Mỗi kiện của lần chạy là **đúng một hộp**: chờ ở làn của điểm
  giao mình tới bước xếp của nó thì rời làn và hiện trong thùng (`laneSlots`); kiện chưa xếp được ở lại làn. Chuyện chạy **một lần**, khoảng 24 giây
  (`STORY_MS`, kịch bản thuần ở `viewer3d/landing/story-timeline.ts`), theo đồng hồ `story-clock` (mỗi nhịp tiến tối đa 250 ms): nhập kiện 0–2 s →
  tối ưu 2–4 s → xếp 4–9 s (`fillStep`, `LANDING_FILL_MS`) → xếp xong, chờ xuất phát → xuất phát 11–15 s: cửa thùng
  đóng, khói ở ống xả, xe lăn bánh 1,3 m (`DEPART_M`) về phía đầu xe, nhún một nhịp → tới điểm 1 15–19 s: khung tối dần, thẻ "Tới điểm 1 ·
  <tên>" giữa khung (`StageArrival`, DOM, `aria-hidden` — thẻ chuyến đã nói điều đó), sáng lại, xe lùi vào chỗ dỡ, cửa mở → dỡ 19–23 s: chỉ kiện
  của điểm 1 rời thùng theo `unloadingOrder` của phương án, thành chồng ở làn của điểm 1; khung 3D dùng `deriveSceneSemantics` kiểu `unloading`
  (kiện đã dỡ ẩn, điểm khác mờ — không thêm draw call) → đã giao điểm 1 (23–24 s). Số của điểm 1 (số kiện của điểm, số kiện phải dời để lấy ra
  theo `checkStopReorder`, đoạn thùng hàng của điểm đó chiếm — `firstStopFacts`, trên phương án B) nằm ở chặng "Tại điểm giao". "Xếp lại" đưa xe về chỗ cũ và chạy lại từ đầu.
  Bắt đầu khi khung đã vẽ, phương án đã tính, khung lộ ít nhất 40 % và trang đã mở 1,2 giây; giữ lại khi
  khung lộ dưới 20 %, khi tab ẩn, hoặc khi người xem bấm. Giữ lại chỉ dừng khung 3D: câu Lumo đang gõ vẫn gõ xong; chỉ nút tạm dừng làm chữ đứng
  lại. Một nút ba trạng thái "Tạm dừng" / "Tiếp tục" / "Xếp lại" (một phần tử, focus giữ nguyên, bề
  rộng giữ chỗ cho cả ba chữ). Ba góc nhìn: Toàn cảnh, Thùng xe (mặc định dưới 768 px), Nhìn từ trên; camera không tự đổi khi chuyện
  chạy. Thẻ chuyến: hai chip đầu chỉ có ở trang giới thiệu, xám trung tính: "Đang tính phương án mẫu…" (chấm quay), rồi "Đã tính phương án"
  (vòng rỗng: chờ kho; không trùng chip trạng thái nào của ứng dụng). Sau đó là đúng chip của ứng dụng: `StatusBadge` Đang xếp hàng kèm
  `TripSubStatusTag` "Đang xếp n / 366" và "Xếp xong — chờ xuất phát"; xe rời kho thì `StatusBadge` Đang vận chuyển kèm nhãn "Đã rời kho" →
  "Tới điểm 1" → "Đang dỡ n / tổng ở điểm 1" → "Đã giao điểm 1" (`landingStage.*`, chỉ trang giới thiệu dùng); không có chip Đã lập kế hoạch vì chuyến mẫu không có tuyến. Giảm chuyển
  động: dừng ngay ở xếp xong (`READY_AT`) — xe đứng chỗ cũ, cửa mở, không lăn bánh, không khói, không dỡ, không nút. Sân kho tốn tối đa ba
  draw call; khung nghỉ ≤ 40 ở mọi tier (`e2e/landing-story.spec.ts`). Lúc tải: hình `DioramaPoster` (SVG, cùng góc nhìn, không số). Không WebGL, không tạo được ngữ cảnh, bật tiết kiệm dữ liệu, lỗi tải, mất ngữ cảnh,
  hoặc tab đang hiện 15 giây mà chưa có khung hình đầu (tab ẩn không tính giờ): `CargoArtwork` kèm Lumo `point` nói một câu, không số nào; `useStageGate` biết trước thì không tải Three.js, không chạy bộ tối ưu. Cổng chỉ mở khi khung cách khung nhìn không quá 250 px
  **và** trình duyệt rảnh: điện thoại (khung nằm dưới chữ) hay khách mở thẳng một neo bên dưới thì chưa tải Three.js.
  `useStageGate` còn chờ khung vào gần khung nhìn (IntersectionObserver, lề 250 px) rồi mới thử WebGL, tải Three.js và chạy bộ tối ưu; tiêu đề và
  câu mô tả vẽ ngay, không chờ phần 3D. Câu mô tả khung
  (`landing.stage.caption`) là `sr-only`, nối bằng `aria-describedby`; canvas `aria-hidden`.
- **Trợ lý "Hỏi Lumo"** (`marketing/assistant/`, gắn ở `PublicPage` nên có ở cả hai trang công khai): trợ lý **thụ động** — không tự mở, không
  lời mời bật lên. **Hai chế độ theo nhóm `assistant`** (`ASSISTANT_USES_AI` ở `assistant-api.ts`). Kho mẫu: trả lời từ **bộ câu trả lời soạn
  sẵn** (`assistant-kb.ts`, 16 chủ đề; câu ở nhánh `assistant` của từ điển), **không phải AI** và không bao giờ nói mình là AI; dòng nhỏ dưới ô
  gõ — cũng là mô tả của hộp thoại — nói Lumo trả lời từ tài liệu của LoadMaster, không phải nhân viên tư vấn. Khớp câu hỏi bằng từ khoá vi +
  en không dấu (`assistant-match.ts`, dưới ngưỡng thì nói thẳng là chưa có câu trả lời). **Nối máy chủ**: Lumo là **trợ lý AI** và
  dòng dưới ô gõ nói vậy, kèm "có thể nhầm" (`panel.disclaimerAi`: tư vấn cả chuyện vận chuyển hàng hoá lẫn LoadMaster, giá cước chỉ để tham
  khảo — chủ dự án chốt 28/12/2026; trong ứng dụng `disclaimerAiApp`). Câu cần mô hình đi tới mô hình qua
  `askAssistant` (`assistant-api.ts`, giới hạn 45 giây): khách `POST /api/assistant/public/messages` kèm `guestKey` — mã ngẫu nhiên 32 ký tự giữ
  ở `sessionStorage` `loadmaster.tro-ly-lumo` —, người đã đăng nhập `POST /api/assistant/messages` kèm đường dẫn và tiêu đề của màn đang mở; cả hai yêu cầu kèm `supports: ['open_page', 'proposal', 'proposal_v2']` (một hằng `ASSISTANT_SUPPORTS` ở `assistant-dto.ts`: bản web này mở được màn Lumo bảo mở, vẽ được thẻ đưa yêu cầu vào chuyến (`proposal`) và các thẻ một việc có chi tiết, cảnh báo, bước tiếp (`proposal_v2`) — máy chủ chỉ đưa công cụ `open_page` và các công cụ soạn thẻ cho mô hình khi yêu cầu nói vậy, nên Mobile và bản web cũ không nhận `navigate` hay `proposal`; máy chủ cũ bỏ qua trường lạ);
  lượt sau gửi `conversationId` máy chủ trả về, "Bắt đầu lại" mở hội thoại mới. **Trong ứng dụng, cuộc trò chuyện sống qua tải lại trang**: mã hội thoại của bề mặt `app` lưu ở
  `sessionStorage` `loadmaster.lumo.hoi-thoai` (`{ person, id }` — `person` là `signedInKey`, khoá của `AssistantSignedIn` và chủ cuộc trò chuyện), chỉ đúng người đó đọc lại; khung chat dựng
  lên (`useRestoredConversation`, một lần mỗi lần tải trang) gọi `GET /api/assistant/conversations/{mã}` và đặt chữ cũ **lên đầu** cuộc trò chuyện dưới một dòng nhỏ "Cuộc trò chuyện trước"
  (`assistant.panel.previous`): **chỉ chữ** — vẽ bằng cùng `AnswerText` với câu trả lời thường, không liên kết, thẻ, lệnh mở màn hay đánh giá. Chữ về muộn (người dùng đã gõ trước) đứng trên các dòng đã
  có, không đè và không đảo chỗ dòng mới; bị bỏ nếu "Bắt đầu lại" hay đổi người xảy trước. Chữ về sau khi một lượt đã xong (GET kẹt lâu) thì bỏ **đuôi** trùng lượt đang hiện: cặp `user` + `ai` liền nhau đang hiện mà hai dòng cuối của chữ cũ là cùng cặp (chữ cắt khoảng trắng hai đầu) thì không vẽ hai lần (`withoutTurnsOnScreen`; chỉ ở đuôi — câu hỏi gợi ý lặp ở giữa thì giữ). 404 → cuộc mới, không báo lỗi; lỗi khác (mất mạng, 5xx) → chưa có chữ cũ nhưng vẫn nói tiếp bằng mã đó. Khoá mất khi "Bắt đầu lại",
  đăng xuất, đổi người, đi sang trang công khai (bề mặt khác). Trang công khai không đổi: mã hội thoại chỉ trong bộ nhớ, mã khách `guestKey` ở `sessionStorage`. **Ba mức trả lời** — bộ định tuyến thuần `routeQuestion` (`assistant-route.ts`,
  trả `{ route, topicId?, reason }`, `reason` là mã): `SMALL_TALK` (chào, cảm ơn, tạm biệt, "ok" → câu ngắn của nhánh `assistant.smallTalk`
  kèm câu hỏi gợi ý ở trang công khai; không gọi mô hình ở mọi bề mặt, kể cả khi đang nói tiếp với mô hình và ở kho mẫu) · `PREPARED` (câu
  soạn sẵn của một chủ đề) · `MODEL`. **Chất lượng trước**: thà gọi mô hình còn hơn trả câu soạn sẵn qua loa hay sai chủ đề — `PREPARED` chỉ
  khi không đang nói tiếp với mô hình, khớp đúng một chủ đề (chủ đề thứ hai dưới `MIN_SCORE`), câu ngắn (`MAX_PREPARED_WORDS`) một ý, không
  có tín hiệu sâu (bực / báo lỗi / gấp, cố lừa, hỏi tiếp lượt trước, nhiều ý, có số, so sánh, điều kiện, kể về công ty mình, chuyện chở hàng
  đời thường như đóng gói, xếp vào thùng (`HAULAGE`), "tại sao", "tính thế nào", "là gì") và mọi chữ đều là chữ chức năng hoặc chữ câu soạn sẵn của chủ đề đã nói tới (`assistant-route-words.ts`). Chữ viết tắt
  kiểu nhắn tin ("ko", "dc", "bn", "thx") mở ở bước chuẩn hoá chung `chatText` (`assistant-chat-text.ts`) của cả bộ khớp và bộ định
  tuyến. Cổng: `assistant-route-corpus.ts` (222 câu khách gõ đã gắn nhãn) — không câu sâu nào bị trả sẵn, không câu soạn sẵn nào sai chủ
  đề, và tỷ lệ câu cơ bản trả sẵn không rớt dưới mức đã chốt; sửa luật thì chạy `assistant-route.test.ts`, không sửa nhãn cho dễ qua. Nối
  máy chủ, trang công khai: câu gõ đi qua bộ định tuyến; câu gợi ý (chủ đề) là câu soạn sẵn; dưới câu soạn sẵn (khi mô hình dùng được) có nút
  phụ "Chưa đúng ý? Hỏi Lumo chi tiết" gửi lại **đúng câu đó** cho mô hình, bỏ qua bộ định tuyến (`escalate`), focus vào vùng trò chuyện như
  nút gợi ý; cạnh nó lối sang form liên hệ đổi chữ thành "Gửi câu hỏi cho đội LoadMaster". Từ lúc có hội thoại với mô hình, câu sau (trừ xã
  giao) nói tiếp với mô hình. Mỗi lượt trang công khai không gọi mô hình (`SMALL_TALK`, `PREPARED`) và mỗi lần bấm "Hỏi Lumo chi tiết"
  (`ESCALATED`) gửi một lượt đếm `POST /api/assistant/public/route-events` `{ route, topicId, locale }` (`recordRoute`): client không
  token, gửi rồi quên, lỗi bỏ qua, không bao giờ có chữ khách gõ hay mã khách; kho mẫu không gửi. Số đếm đó đọc ở màn
  `/nen-tang/tro-ly-lumo` (mục 9 "Nối backend", ý "Số đếm xu hướng của trợ lý Lumo"). Trong ứng dụng chỉ câu xã giao không gọi
  mô hình. Trang Chính sách bảo mật nói đúng điều này. Máy chủ bận, hết
  ngân sách (`ASSISTANT_*`) hay không tới được thì **Lumo nói thật khi không khớp** (chủ dự án chốt 28/12/2026, thay quyết định 28/11; `assistant-unavailable.ts`, cả hai
  bề mặt): câu soạn sẵn chỉ hiện khi câu hỏi kèm sẵn chủ đề hoặc bộ định tuyến, xét riêng câu đó, chọn `PREPARED`; không thì một câu "Mình chưa trả
  lời được câu này lúc này…" (`assistant.unavailable`; quá trần lượt là câu riêng) — không hứa thời gian, không mã lỗi hay thông điệp thô. Dòng
  cuối có nút phụ "Thử lại" gửi lại đúng câu đó thẳng tới mô hình (`retry`, không ghi lượt đếm) và, chỉ ở trang công khai, "Gửi câu hỏi cho đội LoadMaster".
  Câu trả lời của mô hình vẽ bằng phần tử thường (`assistant-text.ts`: đoạn, gạch đầu dòng, bước — bỏ dấu Markdown, không bao giờ đưa HTML vào
  trang); liên kết máy chủ gợi ý chỉ giữ đường dẫn trong app mà người xem mở được (`openableLinks` + `canOpenRoute` của `app/route-access.ts`,
  tối đa ba). **Lumo tự mở màn** (chỉ khi người dùng vừa bảo mở — "mở trang đội xe giúp tôi" — hay vừa bấm Xác nhận ở thẻ đề xuất (bên dưới); không bao giờ tự mở khung chat hay tự đưa người dùng đi nơi họ không
  nhờ): câu trả lời mang thêm `navigate` (một liên kết, cùng đích với liên kết dưới câu trả lời — liên kết đó vẫn còn, là liên kết hoặc là dòng "Bạn đang ở màn …"; máy chủ chưa đưa nó vào danh sách thì `replyOf` thêm vào đầu, để màn bị chốt chặn vẫn có đường mở bằng tay, vẫn tối đa ba liên kết) và màn mở **đúng một lần**, lúc câu trả lời vừa về (`useAskAssistantMutation` gọi `onNavigate`; mở lại khung chat hay dựng lại lịch sử không mở lại), qua `pageToOpen`
  (`assistant-navigate.ts`, thuần). Chỉ mở khi mọi chốt cùng qua: đường dẫn trong app mà vai trò mở được (`openableLinks` + `canOpenRoute`); người dùng vẫn
  ở màn lúc hỏi (`askedAt`; đã đi sang màn khác trong lúc chờ thì không kéo về); khung chat còn dựng, còn mở và không bị hộp thoại modal khác che (người dùng vừa bấm một liên kết của thanh điều hướng trên trang có dữ liệu chưa lưu và hộp "Rời trang" đang hỏi:
  Radix đặt `pointer-events: none` lên khung — `panelCovered` của `useAssistantChat`; không dùng `aria-hidden` vì khung có vùng `aria-live` nên Radix không ẩn nó); Planner không đang Chỉnh sửa và không còn bản chỉnh chưa Duyệt
  (`viewerEditing`: `ViewerHandle.mode` là Chỉnh sửa **hoặc** `hasEdits` — bấm "Xem" xong bản chỉnh vẫn còn, rời màn là mất mà không hỏi); đích không rời khung ứng dụng (`leavesApp` = `isPublicRoute` của `app/route-access.ts`: route
  ngoài `RequireAuth` của bảng route, ví dụ Bảng giá — nút trợ lý ở đó là nút công khai, bề mặt khác, `assistantSession.bind` sẽ đóng cuộc trò chuyện vừa có câu trả lời; liên kết vẫn còn để bấm tay); chưa ở đúng màn đó (so đường dẫn **và query**:
  `/kho?chuyen=42` — phiên đang tải — không phải `/kho`; còn "vẫn ở màn lúc hỏi" chỉ so đường dẫn). Nơi gọi biết thêm một cách gọi khác của cùng màn đó thì truyền `isThere` (thẻ đề xuất: `/chuyen/14` và `/chuyen/TRIP-…` là cùng một chuyến). Một chốt không qua thì không mở gì và không toast — liên kết dưới câu trả lời là đường mở bằng tay. Mở thì
  `navigate(to)`: trang đang có dữ liệu chưa lưu vẫn hiện hộp "Rời trang" của nó (`useBlocker`); khung chat từ 768 px vẫn mở, dưới 768 px (tờ phủ cả
  màn) đóng trước, không trả focus về nút mở. **Liên kết tới màn đang mở** (`AnswerLinks`, dùng chung cho câu trả lời và bản tin "Tóm tắt hôm nay"):
  so `link.to` với đường dẫn **cộng query** của `useLocation()` (`pathname + search`); bằng nhau thì không vẽ chip bấm — bấm cũng không đi đâu — mà vẽ dòng chữ "Bạn đang ở màn {label}"
  (`assistant.ai.linkHere`, biểu tượng `MapPin` `aria-hidden`, `aria-current="page"`, cùng chiều cao chip, không viền / bóng), và quay lại thành liên kết khi người dùng đi
  màn khác; liên kết có `#` luôn là liên kết thường, liên kết có `?` chỉ là dòng chữ khi đúng bằng cả đường dẫn lẫn query hiện tại (ở `/kho?chuyen=42` thì liên kết `/kho` vẫn là liên kết thường). Chip ↔ dòng chữ đổi chỗ trong `role="log"`: chỉ câu trả lời cuối được đọc lên (`isLast`; nhóm liên kết của câu cũ `aria-live="off"`). Bấm liên kết khi khung còn mở thì focus chuyển vào vùng trò chuyện (chip bị bấm biến mất; `AssistantLog.navigated`) để Esc vẫn đóng khung; dưới 768 px khung đóng nên trang đích tự đặt focus. Trong ứng dụng, trợ lý tự mời chuyển câu hỏi cho đội hỗ trợ: hai nút "Có, chuyển cho đội hỗ trợ" / "Không cần" gửi đi như một
  lượt trả lời, máy chủ tạo yêu cầu hỗ trợ và màn nêu mã; lối "Hỏi đội LoadMaster" sang form liên hệ chỉ có ở trang công khai.
  **Thẻ đề xuất** (câu trả lời mang thêm `proposal`: "Đưa N yêu cầu giao vào chuyến X" — một nhóm có nhãn nằm giữa chữ và liên kết, ngay dưới tiêu đề một dòng
  nhỏ tên chuyến khi máy chủ gửi `tripName` (máy chủ cũ không gửi, hay tên trống: không có tên; tiêu đề vẫn dùng mã chuyến), cùng dòng đó "Soạn lúc {giờ}" — lúc câu
  trả lời về tới app (`preparedAt` của mục trong phiên), chỉ khi thẻ còn mở hay đang chạy —, mỗi yêu cầu một dòng
  khách / điểm đến / hạn / số kiện; **luôn có một dòng cảnh báo** khi thẻ còn mở hay đang chạy: chuyến đang Đã lập kế hoạch thì nói chắc (`backToDraft`, kèm biểu
  tượng cảnh báo vàng): thêm yêu cầu sẽ bỏ thứ tự điểm giao đã chốt và tuyến đang có, làm phương án xếp hàng thành lỗi thời (phải tối ưu và duyệt lại) và đưa chuyến về Nháp; không thì nói "nếu"
  (`mayBackToDraft`, chữ nhỏ xám, không biểu tượng: thẻ soạn lúc chuyến còn Nháp vẫn có thể được bấm sau khi chuyến đã Đã lập kế hoạch).
  **Máy chủ chỉ soạn thẻ; không có gì được ghi cho tới khi người dùng bấm "Xác nhận đưa vào chuyến"**. Chỉ trong ứng dụng: máy chủ chỉ soạn thẻ khi
  yêu cầu có `proposal` trong `supports`, và `replyOf` bỏ `proposal` ở bề mặt khách nên trang công khai không bao giờ có thẻ. Nút Xác nhận chỉ có khi người
  dùng có quyền `trips.edit` (như nút "Thêm yêu cầu giao" ở màn chuyến; không có quyền thì thẻ chỉ có "Bỏ qua"). **Planner đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt** (`viewerEditing`, đọc lúc bấm) thì bấm Xác nhận **không gửi gì**
  (thêm yêu cầu làm phương án của chuyến lỗi thời, bản chỉnh mất công): thẻ giữ nguyên, nút còn đó, vùng `status` nói `editsPending` ("Khung 3D đang ở chế độ Chỉnh sửa hoặc
  có bản chỉnh chưa duyệt. Duyệt hoặc hoàn tác bản chỉnh, bấm Xem, rồi bấm lại." — đúng cho cả hai ca: chế độ Chỉnh sửa chưa có bản chỉnh nào, và đã bấm Xem mà bản chỉnh còn đó)
  và nói **lại ở mỗi lần bấm** (`editsBlocked` đếm lần bấm bị chặn, là `key` của dòng lý do: phần tử mới ở mỗi lần bấm để vùng `status` có thay đổi cho trình đọc màn hình; chưa thử với trình đọc thật);
  hết bản chỉnh và về chế độ Xem rồi bấm lại thì gửi bình thường. Bấm (khi gửi được) thì app gọi **đúng API của màn chuyến**
  (`POST /api/trips/{chuyến}/delivery-requirements/{yêu cầu}`, `useAssignBackendRequirementMutation`) bằng token của chính người đó, **từng yêu cầu một, mỗi yêu
  cầu đúng một lần trong một thẻ** (mất mạng thì lời gọi vẫn đi và báo `NETWORK_ERROR` ngay — `networkMode: 'always'`, dùng chung với hộp "Thêm yêu cầu giao" của màn
  chuyến, không treo ở "đang chờ có mạng"; một yêu cầu có trên hai thẻ thì mỗi thẻ gửi riêng và thẻ sau nhận lời từ chối của máy chủ thành một dòng lỗi): `startProposal` đổi thẻ sang `running` ngay lúc bấm, đồng bộ, và việc chạy nằm trong phiên (`assistantSession`) chứ không ở state của
  thành phần — bấm đúp, đóng rồi mở lại khung chat không gửi lại gì. **Thẻ không chờ màn tải lại giữa các yêu cầu**: lời gọi của thẻ tắt việc làm mới của nó
  (`useAssignBackendRequirementMutation(tripId, { refresh: false })`), và sau yêu cầu cuối danh sách yêu cầu giao cùng các truy vấn của chuyến được làm mới **một lần**
  (`refreshAfterAssign`, không `await`, chạy sau khi thẻ đã báo xong và đánh dấu cũ trước khi mở màn chuyến; lỗi văng ngay của nó bị bỏ qua, thẻ không kẹt ở "Đang đưa vào chuyến…") — kể cả khi việc chạy bị dừng giữa chừng hay mọi dòng đều lỗi, miễn đã có ít nhất một yêu cầu được gửi
  (vào được hay lỗi: lỗi mất mạng / hết giờ chờ có thể đã tới máy chủ, lỗi "không còn chờ xếp chuyến" nghĩa là danh sách trên màn đã cũ); chưa gửi yêu cầu nào thì không làm mới. Hộp "Thêm yêu cầu giao" giữ cách cũ (làm mới rồi chờ tải xong). Một dòng lỗi không dừng các dòng còn lại — **trừ mất mạng
  hay hết giờ chờ** (`NETWORK_ERROR`, `TIMEOUT`; `stopsRun`): các dòng sau cũng sẽ hỏng nên không gửi, chúng là "chưa gửi" và không tự gửi lại khi có mạng; lý do là câu của app (`dataErrorMessage`; riêng `INVALID_DELIVERY_REQUIREMENT_TRANSITION` — yêu cầu không còn chờ xếp chuyến — thẻ nói câu riêng `notWaiting`: "Yêu cầu này không còn chờ xếp chuyến, có thể đã được đưa vào một chuyến (kể cả chuyến này).", vì máy chủ trả mã đó cả khi yêu cầu đã nằm trong chính chuyến này; câu chung ở `apiErrors` không đổi), không
  bao giờ chữ thô của máy chủ; tên một dòng ở chỗ báo lỗi / "chưa gửi" là khách kèm điểm đến khi có (`lineName`: "An Phát (Bình Dương)"), để hai yêu cầu của một khách
  phân biệt được. **Việc chạy dừng hẳn** (các dòng còn lại không bao giờ được gửi, đăng nhập lại cũng không chạy tiếp) khi: một yêu cầu báo mất mạng hay hết giờ chờ; "Bắt đầu lại"; đăng xuất; người khác
  đăng nhập; đi sang trang công khai có nút trợ lý (bề mặt khác nên `assistantSession.bind` đóng cuộc trò chuyện); tải lại trang (thẻ và việc chạy chỉ nằm trong bộ nhớ: chữ cũ của cuộc trò chuyện được nạp lại nhưng không kèm thẻ; yêu cầu đã
  vào chuyến vẫn ở đó, các dòng chưa gửi không ai gửi nữa). Dòng nào chưa tới lượt thì thẻ ghi "chưa gửi" (không có nút chạy tiếp) — **chỉ khi chính người đó còn,
  hay đã đăng nhập lại, trong cuộc trò chuyện**; "Bắt đầu lại", người khác, trang công khai và tải lại thì thẻ mất — cùng cuộc trò chuyện, trừ tải lại: chữ cũ về, không kèm thẻ —, không còn gì để ghi. Người đăng nhập do
  `AssistantSignedIn` báo, một thành phần đặt một lần trong `Providers`, không do các nút mở trợ lý (khung ứng dụng và màn toàn màn hình mỗi nơi một nút, có lúc không nút nào đang dựng). Mọi dòng đã vào thì app mở
  màn chuyến qua `useOpenAssistantPage` — cùng các chốt như Lumo tự mở màn (chỗ chung của hai việc; `askedAt` là màn lúc bấm). Có dòng lỗi hay chưa gửi, hoặc
  một chốt không qua, thì không tự đi đâu và thẻ có nút "Mở chuyến" (liên kết qua cùng bước kiểm vai trò và route; vùng bọc `aria-live="off"` như nhóm liên kết của câu cũ,
  vì vùng `log` đã đọc dòng kết quả). **Đang ở màn chuyến rồi thì không có nút và Lumo không tự đi**: `/chuyen/{mã số}` hay `/chuyen/{mã chuyến}` (bỏ `/` cuối và query;
  `proposalOnTripScreen`, nhận mã chuyến đã giải mã; mã chuyến không phân biệt hoa thường như màn chuyến đọc nó — `/chuyen/trip-2026-1101` cũng là chuyến `TRIP-2026-1101`) là cùng một màn chuyến, nên `useOpenAssistantPage` nhận thêm `isThere`; màn con như `/chuyen/14/toi-uu` là màn khác, vẫn có nút. **Báo kết cục về máy chủ** (`reportOutcome` ở `assistant-api.ts`, `POST /api/assistant/conversations/{hội thoại}/cards/{thẻ}/outcome`; thẻ có mã
  `proposal.id` — máy chủ cũ không gửi thì `null`: thẻ vẫn chạy và bỏ qua được, chỉ không báo gì): khi mọi yêu cầu xong (`outcomeOf`: `DONE` / `PARTIAL` / `FAILED`, `okCount` tối đa 50, tối đa 10 dòng lỗi
  `{ itemIndex, code }` — `itemIndex` là vị trí của dòng trong `proposal.items`, `code` là `ApiError.code` khớp `^[A-Z0-9_]{1,64}$`, còn lại `OTHER`; dòng chưa gửi không tính; kể cả khi việc chạy dừng vì mất mạng) và
  khi bấm Bỏ qua (`DISMISSED`), tới hội thoại **ghi trên mục `ai` của thẻ** (`assistantSession.cardConversationId`: hội thoại lúc câu kèm thẻ về tới app — không phải hội thoại hiện tại của phiên, có thể đã khác); việc chạy bị dừng vì đăng xuất, đổi người hay "Bắt đầu lại" thì **không báo**. **Gửi rồi quên**: sau khi thẻ đã báo xong, màn không chờ và không bao giờ hiện lỗi
  của nó; mất mạng thì thử lại một lần sau 1,5 giây — **chỉ khi người đăng nhập vẫn là người đã bấm**: `useConfirmProposal` nhớ `assistantSession.signedIn()` lúc bấm và đưa `reportOutcome` một câu hỏi `stillSender` (đối số thứ tư, hỏi trước **mỗi** lần gửi, kể cả lần thử lại — `api()` lấy token lúc gửi, nên đăng xuất hay đổi người trong lúc chờ mà không hỏi thì lời báo đi không token hay mang token người khác; `assistant-api.ts` không import phiên); không bao giờ ném (kể cả mã có nửa cặp thay thế lẻ làm `encodeURIComponent` ném); hàm trả `Promise<boolean>` (`true`: máy chủ nhận) cho nơi cần chờ; chỗ chung của cả hai loại thẻ là `cardReporter` (`cards/card-report.ts`).
  **Thẻ một việc** (cùng `proposal` của câu trả lời; `type` là `OPTIMIZE_ROUTE` · `APPROVE_ROUTE` · `RUN_OPTIMIZATION` · `APPROVE_PLAN` · `APPROVE_CLAIM` — đủ năm loại): một nhóm có nhãn cùng khung với thẻ đưa yêu cầu vào chuyến
  (`cards/CardFrame.tsx`: `CardFrame`, `CardButtons`, `CardStatus`, `CardTripLink` — `AssistantProposalCard` cũng dùng, DOM không đổi) — tiêu đề theo loại (`assistant.card.title.*`), dòng tên chuyến và "Soạn lúc", các dòng chi tiết `details`
  (`cards/CardDetails.tsx`: `OPTION`, `OBJECTIVE`, `DISTANCE_KM`, `DURATION_MIN`, `LATE_STOPS`, `STOPS`, `PACKAGES`, `VEHICLE`, `VOLUME_PERCENT`, `PLACED`, `UNPLACED`, `DRIVER`, `DEPARTURE`; số qua `useFormat`, mục tiêu tuyến qua `assistant.card.objectives` — mã lạ, giá trị sai dạng hay
  mục tiêu lạ thì cả dòng bị bỏ, màn không bao giờ in giá trị thô), một câu cảnh báo theo `warning` (`STALES_PLANS` · `BACK_TO_DRAFT` · `NO_UNDO` · `USES_CREDIT`, biểu tượng cảnh báo vàng), dòng credit khi có `creditCost` (kèm số dư khi `creditBalance` khác `null`), và "Bước tiếp: …" khi có `nextSteps` (tối đa 4, chỉ tên loại thẻ app biết).
  **`actionCardOf`** (`assistant-proposal.ts`) đọc chặt: loại lạ, mã chuyến sai dạng, hay thiếu **mã số mà loại đó cần** (`REQUIRED_TARGET`: duyệt tuyến `target.routePlanId`, duyệt phương án `target.loadPlanId`, duyệt tài xế `target.claimId`) thì không có thẻ và câu trả lời chỉ là chữ; phần còn lại đọc lỏng.
  **Loại nào có thẻ do bảng việc `CARD_EXECUTORS` (`cards/card-executors.ts`) quyết — nguồn duy nhất** (`hasCard`, lọc ở `cardOf` của `assistant-api.ts`): thêm một loại thẻ là thêm một mục ở đó cộng chữ ở từ điển. Bốn loại trừ `RUN_OPTIMIZATION` mỗi việc là **đúng một lần gọi API** bằng token của người bấm, và thẻ **không đọc thân trả về** (chỉ cần biết thành công hay không — thân sai dạng sau khi máy chủ đã làm xong không thành "lỗi"): tối ưu tuyến `optimizeTripRoute`
  (`cards/card-actions-api.ts` → `waitForRouteOptimizationJob` của `trips/trips-backend-api.ts`, dùng chung với nút "Tối ưu tuyến" của Chi tiết chuyến: `POST /api/trips/{chuyến}/optimize-route` — máy chủ nhận việc, trả 202 kèm `jobUuid` và chạy nền, dịch vụ bản đồ lỗi thì job ở `RETRY` và tự thử lại — rồi đọc `GET /api/trips/route-optimization-jobs/{jobUuid}` 2 giây một lần tới `COMPLETED`, tối đa 15 phút (`ROUTE_OPTIMIZE_TIMEOUT_MS`); `FAILED` / `CANCELLED` ném `failureCode` của máy chủ; nút của màn báo "đã nhận", "đang thử lại" bằng toast theo trạng thái job), duyệt tuyến `approveRoutePlan` (cùng tệp, `POST /api/route-plans/{id}/approve`), duyệt phương án `approveLoadPlan` (cùng tệp, `POST /api/load-plans/{id}/approve`; Planner dùng `approveBackendLoadPlan` và đọc cả phương án), duyệt tài xế `approveTripClaim` (sẵn có, `POST /api/trips/{chuyến}/claims/{phiếu}/approve`);
  sau lời gọi — cả khi lỗi, vì "đã duyệt rồi" cho thấy màn đã cũ — đánh dấu cũ `['trips']` và `['dashboard']`, không chờ. Executor không bao giờ ném: kết cục `DONE` (`okCount` 1) hay `FAILED` (`okCount` 0, một dòng `{ itemIndex: 0, code }`, `code` là `ApiError.code` đúng dạng — `NETWORK_ERROR` và `TIMEOUT` giữ nguyên —, còn lại `OTHER`);
  lỗi gốc chỉ để màn nói lý do (`CardOutcome.error`; `wireOutcome` bỏ nó trước khi gửi). **Quyền** (`CARD_PERMISSIONS`, đúng quyền của màn tương ứng): `trips.edit` cho tối ưu tuyến, duyệt tuyến (chưa có màn riêng nên theo màn chuyến — giả định) và duyệt tài xế; `plans.approve` cho duyệt phương án; `optimization.run` cho `RUN_OPTIMIZATION`.
  Không có quyền thì thẻ không có nút Xác nhận, chỉ "Bỏ qua" kèm một dòng `assistant.card.noPermission`. **Planner đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt** chặn **duyệt tuyến luôn** (nó làm mọi phương án xếp hàng của chuyến lỗi thời — không dựa vào `warning`, một trường tuỳ chọn) và thẻ có `warning` là `STALES_PLANS` hay `BACK_TO_DRAFT` (`blocksWhileEditing`), cùng cách và cùng câu `editsPending` như thẻ đưa yêu cầu vào chuyến. Thẻ **duyệt phương án** bị chặn riêng khi Planner đang mở **chính phương án đó** với bản chỉnh chưa duyệt (`viewerEditsPlan`, so `loadPlanId`; Planner không duyệt phương án nguồn khi còn bản chỉnh — `plannerAccess`); chế độ Chỉnh sửa chưa có bản chỉnh, hay phương án khác, thì không chặn. Thẻ khác không bị chặn.
  **Thẻ duyệt tuyến nói trước thứ tự điểm giao có đổi không** (`cards/RouteOrderPreview.tsx`; thẻ là lần hỏi duy nhất, không mở thêm hộp thoại): còn chờ bấm và người xem có quyền thì đọc Chi tiết chuyến và các đề xuất tuyến của chuyến (chỉ đọc) — đề xuất đổi thứ tự thì đặt hai thứ tự cạnh nhau (`StopOrderCompare`, dùng chung với `StopOrderDialog`), giữ nguyên thì một câu; đang đọc thì nút Xác nhận mờ; không đọc được hay đề xuất không còn trong danh sách thì nói chưa biết, nút vẫn bấm được; đề xuất tính theo danh sách điểm cũ (máy chủ sẽ từ chối `STOP_ORDER_INVALID`) thì nút mờ kèm lý do (`aria-describedby`).
  Vòng đời dùng chung với thẻ đưa yêu cầu vào chuyến: `useConfirmCard.ts` — `startProposal` đồng bộ lúc bấm nên bấm đúp chỉ gửi một lần; kết quả ghi vào `ProposalRun.results` dưới khoá `ACTION_KEY`; việc chạy bị cắt bởi đăng xuất, đổi người hay "Bắt đầu lại" (`proposalRunning`) thì không ghi, không báo, không mở màn —; báo kết cục qua `cardReporter` (gửi rồi quên, chỉ khi người đăng nhập vẫn là người bấm).
  **Thẻ `RUN_OPTIMIZATION` (chạy tối ưu 3D) khác bốn thẻ kia** — tốn **credit** và dài — nên việc của nó là `cards/run-optimization.ts`, không phải một lần gọi API; mọi thứ xoay quanh **một lần bấm là đúng một lần tính credit**. Nút là "Chạy tối ưu · N credit" (`assistant.card.runCredit`; `creditCost` là `null` thì chỉ "Chạy tối ưu"), dưới thẻ có dòng "Số dư: n credit" (`assistant.card.balance`; `creditBalance` `null` thì không có dòng). Bấm thì: (1) đọc hành động sẵn có của chuyến trong `sessionStorage` bằng **đúng** `restoreOptimizationAction` / `saveOptimizationAction` của màn Thiết lập tối ưu (cùng phạm vi người / công ty / chuyến — người bấm không thuộc công ty nào, hay `sessionStorage` bị chặn thì không gọi gì); hành động **chưa xong** thì không tạo lần chạy mới — có mã job thì **nối theo job đó** (dòng `assistant.card.run.attached`, không trừ thêm credit), không có mã job thì thẻ nói `assistant.card.run.pending` và nhường màn Thiết lập tối ưu (cùng luật `mayStart` của màn đó; job đã xong thì chạy mới được phép); (2) tạo **một** `Idempotency-Key` (`crypto.randomUUID()`), **lưu vào `sessionStorage` trước** lời gọi `createBackendOptimizationJob`, rồi gọi **đúng một lần** — thẻ **không bao giờ thử lại bằng khoá khác**, và thêm mã job vào hành động khi máy chủ nhận (như `useInitialOptimizationAction`; `reservedJobId` ở `initial-optimization-action.ts` là phần đọc mã job giữ chỗ khi máy chủ từ chối hướng đóng gói, dùng chung hai nơi); (3) đọc job (`fetchBackendOptimizationJob`) mỗi `POLL_MS` (2 giây), tối đa `POLL_LIMIT_MS` (5 phút) — hai hằng ở `cards/run-timing.ts` để test thay; lần đọc lỗi tạm thời được thử lại tới hết giờ, lỗi dứt khoát (404, 403…) dừng ngay. Vòng đọc sống trong closure của việc chạy: **đóng khung chat không dừng nó**; đăng xuất, đổi người hay "Bắt đầu lại" (`alive` = `proposalRunning`) thì dừng, không báo, không mở màn. Tiến độ (`ProposalRun.progress`: `RunProgress`) cho thẻ nói trạng thái job (`getBackendJobStatusKey`) và ba kết thúc chưa biết.
  Kết cục: job `COMPLETED` / `PARTIAL` (`SUCCESS` cũ thì chỉ khi `fetchBackendLoadPlans` có phương án) → `DONE` `okCount` 1; `NO_SOLUTION` / `FAILED` / `TIMEOUT` / `CANCELLED` → `FAILED` kèm **chính trạng thái làm mã** (thẻ đọc thêm `failureCode` của job để nói đúng lý do, ví dụ `STOP_ORDER_CHANGED` — thứ tự điểm giao vừa đổi —, `TRIP_INPUT_CHANGED` — hàng hoặc xe của chuyến vừa đổi; mã báo về máy chủ vẫn là trạng thái); máy chủ từ chối lần tạo (hết credit, chuyến không chạy được…) → `FAILED` kèm mã của nó, thẻ nói bằng câu của app; riêng **402** (hết credit) thì khoá vừa lưu bị bỏ khỏi `sessionStorage` (`clearOptimizationAction`: chỉ khi còn là khoá của thẻ này và chưa có mã job), để thẻ sau của chuyến không gặp `pending` vô cớ. Thẻ nhận ra 402 **theo mã HTTP** (`error.status === 402`), không theo mã chữ: máy chủ thật trả 402 với phong bì `{ success: false, message }` **không có `code`** (`GlobalExceptionHandler`; việc nhận lần chạy — `OptimizationSubmissionService` / `OptimizationAdmissionService` — hoàn tác khi hết credit, nên không có job và không giữ khoá nào), api-client đổi nó thành `PAYMENT_REQUIRED` — mã đó là mã thẻ báo về máy chủ và câu thẻ nói là câu `apiErrors.PAYMENT_REQUIRED` ("Không đủ credit hoặc gói cước…"); đường cũ `LoadingOptimizationServiceImpl` ném `INSUFFICIENT_CREDITS` (cũng 402) không phải đường đang chạy. **Kết cục chưa biết thì không báo gì** (`CardOutcome.unreported` — với Lumo thẻ vẫn `OPEN`): mọi lỗi lúc **tạo** không phải lời từ chối có mã của máy chủ — mất mạng / hết giờ / 502-504 / phản hồi 200 không có mã job (lỗi thường `OPTIMIZATION_RESPONSE_UNKNOWN`, không phải `ApiError`) — đều là `RunProgress` `unknown` (thẻ nói `assistant.card.unknown` và chỉ còn nút **"Xem tiến độ"** — `CardProgressLink`, mở `/chuyen/{mã chuyến}/toi-uu`, nơi biết nối tiếp đúng khoá), quá 5 phút mà job chưa xong (`assistant.card.run.long`, "vẫn đang chạy"), hành động cũ chưa rõ job (`pending`), `sessionStorage` không lưu được (`storage`). Thành công mà không còn `nextSteps` thì mở màn So sánh của lần chạy `/chuyen/{mã chuyến}/so-sanh?lan-chay={job}` (`CardOutcome.openTo`, như màn Thiết lập tối ưu); còn `nextSteps` thì người dùng ở lại với thẻ. **Thẻ tối ưu 3D của một chuyến chạy từng thẻ một**: có thẻ tối ưu khác của chính chuyến đó đang chạy (`assistantSession.optimizationRunning`) thì bấm không gửi gì, thẻ nói `assistant.card.run.busy` (`busyBlocked`). **Màn Thiết lập tối ưu của chính chuyến đó đang mở** (`onSetupScreen`, `cards/setup-screen.ts`: `/chuyen/{mã số hoặc mã chuyến}/toi-uu`) thì thẻ **không có nút Xác nhận**, chỉ dòng `assistant.card.run.onSetup` ("Dùng nút Chạy tối ưu ở màn này.") — màn đó chỉ đọc hành động trong `sessionStorage` lúc dựng nên không thấy lần chạy của thẻ và nút của nó vẫn bật: bấm cả hai là hai lần tính credit. Lúc bấm hỏi lại đồng bộ, cả `window.location.pathname` (đổi trước khi React vẽ lại) — bấm đúng lúc trang vừa chuyển thì không gửi gì (thẻ vẽ lại ngay sau đó và nói dòng `onSetup` cố định; không có dòng riêng cho lần bấm bị chặn, nên rời màn đó là dòng biến mất và thẻ có lại nút). Màn đó mở **trong lúc thẻ đang chờ** lần đọc job của hành động cũ đã xong (`CardRunContext.setupOpen`, hỏi `window.location` ngay sau lần chờ, trước khi lưu khoá) thì việc chạy dừng với `CardOutcome.notStarted`: không lưu khoá, không gọi, không báo, và thẻ về `open` (`assistantSession.reopenProposal`) như lần bấm bị chặn.
  **Chuỗi bước** (`assistant-chain.ts`; dùng cho **mọi** loại thẻ, kể cả thẻ đưa yêu cầu vào chuyến): thẻ `DONE` còn `nextSteps` **và** `reportOutcome` trả `true` (máy chủ đã nhận lời báo) thì Lumo gửi **đúng một** lượt hiện trong cuộc trò chuyện — chữ `assistant.chain.continue` ("Tiếp tục các bước còn lại", đúng ngôn ngữ đang chọn, và là chữ gửi lên máy chủ) qua đường hỏi thường, kèm dòng nhỏ `assistant.chain.auto` ("Lumo tự tiếp tục"; mục `user` có `auto: true`). Mốc (`chainWatch`: hội thoại, người gửi, đời phiên, số lượt người đã gõ) chụp **đồng bộ ngay lúc bấm Xác nhận** (trong `confirm()` của `useConfirmCard` và `useConfirmProposal`, truyền vào `continueChain`) — câu gõ giữa lúc thẻ chạy ("dừng lại") cũng dừng chuỗi; các chốt hỏi **sau** khi chờ lời báo: cùng hội thoại, cùng người đăng nhập, không có lượt đang chờ, người dùng **chưa gõ gì** từ lúc bấm, chưa "Bắt đầu lại", khung chat còn dựng (`registerChainSender`, do `useAssistantChat` đăng ký khi là bề mặt `app`) **và đang mở**, và chưa quá `CHAIN_MAX` (6) lượt tự gửi liên tiếp (người dùng gõ một lượt thì đếm lại). `PARTIAL` / `FAILED` / `DISMISSED` hay kết cục chưa biết không bao giờ đi tiếp. Khung đóng thì không gửi gì, kết quả vẫn ở thẻ khi mở lại. Thẻ đưa yêu cầu vào chuyến có `nextSteps` cũng không tự mở màn chuyến khi xong.
  **Mất mạng, hết giờ chờ, và 502 / 503 / 504 không kèm mã nghiệp vụ là kết quả chưa biết** (`resultUnknown`; kết cục báo mã app có: `NETWORK_ERROR`, `TIMEOUT`, `SERVER_ERROR`): lời gọi có thể đã chạy xong, nên thẻ không nói là lỗi mà nói `assistant.card.unknown` ("app chưa biết lệnh đã được thực hiện hay chưa. Kiểm tra chuyến trước khi bấm lại.") và có nút "Mở chuyến"; việc chạy bị cắt giữa chừng (không có kết quả) cũng nói câu đó. Lỗi khác (mã nghiệp vụ, 500) nói bằng câu của app
  (`dataErrorMessage`; `ROUTE_PLAN_ALREADY_APPROVED`, `ROUTE_PLAN_NOT_CANDIDATE`, `MISSING_STOP_COORDINATES` đã thêm vào `apiErrors`). Chữ của máy chủ trong thẻ (giá trị chi tiết dạng chữ, tiêu đề, tên chuyến) bị cắt ở 200 ký tự kèm "…" (`clipText`) và ngắt chữ dài (`break-words`); HTML chỉ là chữ. Thành công thì mở màn chuyến như thẻ đưa yêu cầu vào chuyến (`useOpenAssistantPage`) — **trừ khi `nextSteps` không rỗng**: khi đó người dùng ở lại với thẻ (có nút "Mở chuyến"), việc dẫn tiếp là của chuỗi bước (đoạn trên).
  Thẻ đưa yêu cầu vào chuyến cũng mang `nextSteps` (`proposalOf`, mặc định rỗng). Bản dịch mục tiêu tuyến (`SHORTEST` · `AVOID_CONGESTION` · `DEADLINE_FIRST`) lấy từ `RouteOptimizationService` của backend. Code: `cards/card-types.ts` (kiểu, hằng, quyền, `wireOutcome` — thuần), `cards/card-executors.ts`, `cards/card-outcome.ts` (`DONE_OUTCOME`, `failedOutcome`), `cards/card-actions-api.ts`,
  `cards/run-optimization.ts` (việc của thẻ chạy tối ưu 3D), `cards/run-timing.ts` (nhịp đọc job và giới hạn), `cards/setup-screen.ts` (`onSetupScreen`, `setupPath`), `assistant-chain.ts` (chuỗi bước), `cards/card-report.ts`, `cards/useConfirmCard.ts`, `cards/CardFrame.tsx`, `cards/CardDetails.tsx`, `AssistantActionCard.tsx`. **Đánh giá câu trả lời** (`AssistantFeedback`, cuối bong bóng của mỗi câu `ai` **có `replyId`** — mã của chính câu trả lời,
  máy chủ mới gửi: vào `AssistantReply.replyId` và mục `ai`, kèm `conversationId` **lúc câu về tới app**; máy chủ cũ không gửi thì `null` và không có nút): hai nút icon (`ThumbsUp` / `ThumbsDown`, `aria-pressed`, tên `assistant.feedback.up` / `down`,
  32 px, 48 px trên máy cảm ứng, 56 px ở bản cảm ứng). Bấm là gửi ngay `sendFeedback` (`assistant-api.ts`): `POST /api/assistant/feedback` (token của người dùng) hay `POST /api/assistant/public/feedback` kèm `guestKey` (trang công khai; client **không
  token** như `recordRoute`, kể cả khi đang đăng nhập), thân `{ conversationId, replyId, rating: 'UP' | 'DOWN', reason? }` — chỉ enum, không có ô ghi chú (máy chủ nhận `note` tối đa 300 ký tự, bản web không dùng). "Chưa tốt" gửi `DOWN` rồi mở hàng chip lý do
  (`assistant.feedback.reasons`: Sai · Thiếu thông tin · Khó hiểu · Khác, chọn một; chọn thì gửi lại kèm `reason`); đổi ý được, bấm lại nút đang chọn không đổi gì. **Mỗi lúc một lời gọi cho một câu, theo thứ tự**: lựa chọn ghi vào `rating` của mục
  (`choice` người dùng chọn, `saved` máy chủ đang giữ, `sending`, `failed` — `chooseRating` / `nextRating` / `savedRating` / `failRating` của `assistantSession`), vòng gửi (`useReplyFeedback.ts`) lấy lựa chọn **mới nhất** sau mỗi lời gọi nên bấm đúp hay đổi
  liên tiếp kết thúc ở lựa chọn cuối (lựa chọn giữa chừng bị thay thì không gửi), và sống ngoài thành phần (đóng khung chat không làm mất hay gửi lại); "Bắt đầu lại" hay đổi người thì không gửi tiếp, và người đăng nhập đổi giữa lúc đang gửi thì lựa chọn còn
  lại không gửi bằng token của người mới. Lỗi: nút về điều máy chủ đang giữ kèm một dòng `assistant.feedback.failed` ở vùng `status` — không toast. 503 `ASSISTANT_LEARNING_UNAVAILABLE` (`isLearningUnavailable`) thì `feedbackOff` của phiên: ẩn mọi nút tới khi tải lại
  trang, không câu nào (focus về vùng trò chuyện nếu nút đang có focus bị ẩn). Câu soạn sẵn, xã giao, bản tin, câu lỗi, chữ nạp lại (`restored`) và câu không có `replyId` không có nút. Code:
  `assistant-proposal.ts` (kiểu và `proposalOf`, `resultsOf`, `outcomeOf`, `stopsRun`, `notWaiting` — thuần), `useConfirmProposal.ts` (vòng gửi), `AssistantProposalCard.tsx` (thẻ),
  `assistant-feedback.ts` (kiểu đánh giá, `NO_RATING` — thuần), `useReplyFeedback.ts` (vòng gửi đánh giá), `AssistantFeedback.tsx` (hai nút và hàng lý do),
  `useOpenAssistantPage.ts` (mở màn), `useRestoredConversation.ts` (nạp lại chữ cũ sau khi tải trang), `AssistantSignedIn.tsx`. Lớp mạng
  → `useAskAssistantMutation`. **Trong ứng dụng** (`AppAssistant`): nút "Trợ lý AI" 36 px trên **thanh điều hướng**, ngay sau Tìm
  nhanh (ảnh Lumo `wink` trong vòng gradient, tên ở `aria-label` / `title`) — không nổi đè lên bảng như nút góc dưới phải —, **chỉ khi nhóm
  `assistant` nối máy chủ**, người dùng không bị gắn cờ và công ty còn gói hiệu lực (vai trò nền tảng không bị khoá; `appAssistantShown`, thanh
  cũng hỏi hàm này để chừa chỗ). Khung chat neo **góc dưới phải khung nhìn**, cách mép 24 px, cao 560 px (màn thấp hơn thì tới dưới thanh 60 px
  cộng khe 8 px) — không theo chỗ nút, không theo cột `--shell-max` (`data-surface="app"`; trước đây neo theo cột nên màn 2K đẩy khung vào giữa trang). **Màn cảm ứng tài xế**
  (không có thanh điều hướng) có nút "Trợ lý AI" 56 px trên thanh dải trời `TouchTopBar` (`TouchAssistant`, prop `assistant`; điều khiển đặc
  `--sky-solid` như các nút của thanh, cùng điều kiện `appAssistantShown` — kho mẫu không có nút): `/tai-xe`, điểm giao, tổng kết,
  màn thông báo (gồm "đã giao xong" của bản máy chủ). Màn kho (`/kho` và các màn con) nằm dưới thanh điều hướng nên chỉ có nút của thanh, không thêm nút thứ hai. Khung chat bản cảm ứng (`data-dock="touch"`, lớp
  `assistant-touch`: chữ 16 px, nút 56 px qua biến thể `in-[.assistant-touch]:`): dưới 768 px phủ cả màn (`100dvh`, modal), từ 768 px neo
  góc phải ngay dưới thanh — nút đo đáy thanh và ghi `--assistant-touch-top` lên `<html>`. Cùng cuộc trò chuyện, câu hỏi gửi kèm màn đang
  mở (chỉ đường dẫn, không kèm query như `?chuyen=`). **Planner bản máy chủ** (`BackendPlannerSession`) có nút "Trợ lý AI" riêng ở hàng góc dưới phải khung 3D
  (`PlannerAssistant`, mục 7 "Operations"; khung chat `data-dock="planner"` đứng trên hàng nút đó), cùng cuộc trò chuyện. Ở đó câu hỏi gửi kèm
  `viewer` (mã chuyến, mã số phương án, mã kiện đang chọn) và câu trả lời mang `uiActions` — `selectPackage`, `setCameraPreset`, `setStep`,
  `setColorMode`, `openTab` — qua cầu nối thuần `viewer-bridge.ts` (`registerViewer` / `viewerContext` / `dispatchUiActions`, không Three.js):
  kiểm lại từng lệnh (lệnh lạ, tham số sai, mã kiện phương án không có thì bỏ im lặng, không toast), tối đa 5 lệnh mỗi lượt, chỉ chạy lệnh của
  câu trả lời **vừa về** (không chạy lại khi mở lại khung chat), bỏ hết khi đang Chỉnh sửa, khi không có Planner hay Planner đã sang phương án
  khác. Không có lệnh dời, xoay, ghim hay duyệt. Đang chạy giả định (mục 7 "Operations") thì mọi lệnh giao diện cũng bị bỏ. Màn chào trong ứng dụng gợi ý câu theo vai trò (`app-starters.ts`: màn đang mở, chuyến — tài xế: chuyến của mình và điểm kế tiếp —, việc của kho và tra kiện (nhân viên kho), credit, phiếu
  lương (tài xế, nhân viên kho), yêu cầu hỗ trợ, gói cước — chỉ câu máy chủ có công cụ trả lời cho vai trò đó), gửi cho mô hình như câu gõ. Điều phối viên và quản lý
  công ty có thêm nút phụ **"Tóm tắt hôm nay"** ở màn chào (`briefingAvailable`, `briefing-api.ts` → `useBriefingQuery`: `enabled: false`,
  chỉ gọi `GET /api/assistant/briefing` khi bấm): máy chủ đếm số theo công ty và đệm bản tin 2 giờ, mô hình chỉ viết câu; bản tin vào cuộc
  trò chuyện như câu trả lời của Lumo (gạch đầu dòng, "Số liệu lúc HH:mm", liên kết qua `AnswerLinks`), không toast; lỗi nói đúng lý do bằng
  `apiErrors` (`ASSISTANT_*`, quyền, mạng) — không có câu soạn sẵn thay thế. Cuộc trò chuyện gắn với
  bề mặt và người xem (`assistantSession.bind`): đổi người đăng nhập hay đi từ trang công khai vào app thì cuộc trò chuyện cũ đóng và mất. Người xem nhận ra bằng
  `signedInKey` (mã người dùng **và** email, `signed-in-key.ts`), không bằng mã một mình: ở chế độ Keycloak `User.id` là mã của tài khoản mẫu cùng vai trò
  (`userFromBackend`), nên hai người thật cùng vai trò dùng chung mã — cùng một khoá cho chủ cuộc trò chuyện và cho người đăng nhập mà `AssistantSignedIn` báo.
  Ngoài khung chat, trợ lý còn đọc tin nhắn đặt giao của khách thành bản nháp ở form tạo yêu cầu giao (mục 9 "Yêu cầu giao"). Trên
  hai trang công khai nút mở góc
  dưới phải (chữ từ 640 px, 48 px / 56 px cảm ứng, chừa vùng an toàn) có **viền gradient quay** kiểu nút trợ lý AI của AWS (`animated gradient border`: `conic-gradient` theo gradient AI của AWS Cloudscape —
  token `--genai-1…5` ở `index.css`, xanh nhạt → xanh dương → chàm → tím, ngoại lệ duy nhất của luật không tím, quyết định của chủ sản phẩm
  19/11/2026 —, viền 2 px thay viền xám + quầng màu ngoài nút; đứng yên lúc nghỉ, quay khi rê chuột / focus và khi Lumo đang trả lời
  `data-thinking`; khi trang mở quay hai vòng ~4,8 s — dưới mốc 5 s của WCAG 2.2.2; giảm chuyển động thì đứng yên); khung chat có vạch
  gradient 2 px chạy ngang dưới đầu khung chỉ trong lúc đang trả lời (`assistant-thinking-bar`). Khung chat: chưa hỏi gì thì là màn chào
  (`AssistantWelcome`: Lumo `idea` chào một câu, bốn câu hỏi gợi ý thành lưới 2 × 2 có icon); câu trả lời có ảnh Lumo nhỏ bên trái; ảnh ở
  đầu khung có vòng gradient 2 px, quay khi đang trả lời (`assistant-avatar-ring`); chữ "Lumo đang trả lời…" có dải gradient chạy ngang
  (`assistant-shimmer`, phần lớn chữ vẫn `--ink-3`; giảm chuyển động thì chữ xám đứng yên). **Nhịp trả lời**: câu trả lời — soạn sẵn, xã giao
  hay của mô hình — hiện sau 2–6 giây tính từ lúc gửi, theo độ dài câu hỏi và câu sẽ hiện (`thinkingDelayMs` ở `assistant-pace.ts`, đặt một
  chỗ ở `useAskAssistantMutation`; câu về muộn hơn đích thì hiện ngay, lỗi báo ngay), hiệu ứng đang trả lời chạy trong lúc đó; giảm chuyển
  động thì hiệu ứng đứng yên nhưng nhịp chờ vẫn vậy; phép tính gói trả lời ngay; test DOM đặt nhịp 0 ở `src/test/setup-dom.ts`. Ô gõ là một khung bo góc chứa ô gõ tự cao tới
  bốn dòng (Enter gửi, Shift + Enter xuống dòng, xuống dòng gửi đi thành dấu cách) và nút gửi — nút chính của khung chat, mờ khi ô trống;
  focus là viền khung đổi cyan và dày thêm 1 px. Bấm một nút gợi ý (nút biến mất cùng lượt cũ) thì focus vào vùng trò chuyện, không về ô
  gõ (khỏi bật bàn phím ảo). Khung đang mở thì nút mở thành nút thu gọn (mũi tên xuống); tên truy cập vẫn là "Hỏi Lumo", trạng thái nằm ở
  `aria-expanded`. Nút nâng lên khi chạm phần tử mang `data-assistant-avoid` (nút chính của
  phần mở đầu, nút "Tạm dừng / Tiếp tục / Xếp lại" của khung 3D, bộ chọn phương án dưới khung, "Lên đầu trang" —
  `useLauncherLift`; nâng lên chạm phần tử khác thì nâng tiếp qua nó); khung chat là chunk lười: từ 768 px thẻ trắng không modal cạnh nút, hẹp hơn tờ phủ
  cả màn modal. Từ 768 px đầu khung có nút "Phóng to khung chat" / "Thu nhỏ khung chat" (nhãn đổi theo trạng thái): khung rộng 720 px, cao
  tới dưới đầu trang (đỉnh khung cách mép trên 5 rem, không che nút nào của đầu trang); trạng thái `expanded` nằm trong phiên trò chuyện —
  giữ khi đóng mở lại và qua "Bắt đầu lại". **Kéo thả khung chat** (từ 768 px, mọi khung không modal — trang công khai, ứng dụng, Planner,
  màn cảm ứng; `usePanelPlacement`, hàm thuần `panel-position.ts` có test): kéo bằng **đầu khung** (dải trời; nút trong đầu khung vẫn là nút),
  con trỏ `grab` / `grabbing`, `touch-action: none`, pointer capture, vị trí ghi thẳng vào `style` trong lúc kéo (không state React mỗi lần
  di chuột); lúc đang kéo bóng `--e3`. Khung luôn trọn trong khung nhìn — cách mép trái, phải, dưới ít nhất 8 px, đỉnh không lên trên thanh điều
  hướng / đầu trang / thanh dải trời —, kẹp lại khi thả, khi đổi cỡ cửa sổ và khi phóng to / thu nhỏ; thả cách một mép không quá 24 px thì hút
  vào lề 24 px của mép đó (không có chuyển động). **Bàn phím** (WCAG 2.5.7): tay nắm `GripVertical` đầu khung là nút "Di chuyển khung chat"
  (`aria-keyshortcuts`) — mũi tên dời 16 px, Shift + mũi tên 64 px, Home về chỗ mặc định; vùng `sr-only` `aria-live="polite"` nói vị trí mới.
  Nút "Về chỗ mặc định" (`LocateFixed`) chỉ hiện khi khung đã bị dời. Chỗ đã chọn (`placement`, lưu theo mép gần nhất nên đổi cỡ cửa sổ vẫn
  bám góc đã chọn) nằm trong phiên trò chuyện như `expanded`: giữ khi đóng mở lại và qua "Bắt đầu lại", tải lại trang là về mặc định, không
  `localStorage`. Dưới 768 px (tờ phủ cả màn) không có tay nắm, không kéo. `e2e/assistant-drag.spec.ts` đo ở 1.366 × 768. Mỗi câu trả lời tối đa ba câu kèm liên kết tới phần của trang hay Bảng giá; lối đăng ký chỉ khi khách tự đăng ký được. Tính
  gói: số lần chạy × `BILLING_CONSTANTS.optimizationCost` → gói đang bán rẻ nhất đủ credit (`assistant-advisor.ts`), không nói tiết kiệm.
  Phần Gói cước của trang giới thiệu dùng cùng phép tính cho thanh kéo "số lần chạy mỗi tháng" (`PlanAdvisorSlider`: thanh kéo gốc của
  trình duyệt, 15 mức từ 50 tới 10.000, đứng sẵn ở 300); thẻ gói rẻ nhất đủ dùng có viền `--primary` kèm nhãn chữ theo hạng của chính gói đó (`adviceVoice`, `plan-names.ts`: Basic "Rẻ nhất đủ dùng", Pro "Phù hợp nhu cầu", Ultimate "Tối đa hiệu năng"; hạng lạ dùng chữ của Basic) — câu gợi ý dưới thanh kéo đổi theo cùng luật ("Phù hợp nhu cầu của bạn: …", "Tối đa hiệu năng: …"); luật chọn gói không đổi. Bảng
  giá có cùng thanh kéo, đặt trên lưới thẻ (mục 9 "Liên hệ của khách").
  "Hỏi đội LoadMaster" mở form liên hệ (Hỏi thông tin) và điền sẵn câu hỏi qua `state` của điều hướng (không lên URL;
  `ContactSection` đọc một lần mỗi lần điều hướng) — không hứa thời gian trả lời. Cuộc trò chuyện chỉ trong bộ nhớ
  (`assistant-session.ts`): giữ qua hai trang, tải lại là mất (riêng bề mặt `app` giữ mã hội thoại ở `sessionStorage` để nạp lại chữ cũ — xem "Trong ứng dụng, cuộc trò chuyện sống qua tải lại trang"); không `localStorage` (nối máy chủ thì máy chủ lưu hội thoại — Chính sách bảo
  mật nói vậy và nêu nhà cung cấp mô hình AI của trợ lý là bên nhận dữ liệu, không nêu tên). Thêm điều sản phẩm làm được thì thêm chủ đề; câu
  soạn sẵn chỉ nói điều đang đúng của sản phẩm (tư vấn vận chuyển nói chung là việc của mô hình); điều theo nguồn dữ liệu đi qua `AssistantContext` (luật nghỉ bắt buộc chỉ khi giờ đến là của mock).
- **Số trên trang giới thiệu** đều có nguồn, mỗi số kèm câu nguồn: số dưới bộ chọn của khung 3D, bảng ba phương án và số của điểm 1 ở "Một
  chuyến hàng" — đều của lần chạy mẫu vừa tính; hai số cố định cạnh bảng — credit một lần chạy (`BILLING_CONSTANTS.optimizationCost`) và cổng
  bench 1.000 kiện, đủ ba phương án, dưới 1 giây (chép từ `services/optimization/mock-optimization.bench.ts`; đổi cổng thì sửa `JourneyPlans`
  cùng lúc); giá và credit từ danh mục gói. Không lời khen, logo khách hay thống kê sử dụng.
- E2E đăng nhập bằng `login(route, role)` (`login('/')` mở thẳng `/dang-nhap`, vì khách mở `/` là sang trang giới thiệu); không còn vai trò toàn
  quyền nên kịch bản đi qua nhiều vai trò **đăng nhập đúng vai trò của từng bước**, đổi người trong app bằng `switchUser`
  (`e2e/spec-flow-helpers.ts` — tải lại trang là mất kho); test DOM đăng nhập đúng người bằng `signedInAs(vai trò | mã người dùng seed)`.

**Tài khoản, công ty, phạm vi**

- Tài khoản công ty gắn `User.companyId`; ba tài khoản nền tảng không có công ty và không có kho (`User.depot` tuỳ chọn; kho bỏ cả hai khi vai
  trò là nền tảng). Hai vai trò quản trị mở cùng màn `/nguoi-dung`, `/nhat-ky` (FE-0-08, D-65); **phạm vi theo vai trò, kho kiểm như server**
  (`lib/mock-db/user-scope.ts`, `db-users.ts`), màn chỉ làm mờ trước kèm lý do (`admin/account-guards.ts`, dùng cùng `isLastActiveAdmin`,
  `userScopeOf` với kho).
- Quản trị hệ thống: thấy mọi tài khoản (cột Công ty, bộ lọc `cong-ty` — mã công ty hoặc `nen-tang`); **tạo, sửa, xoá** tài khoản nền tảng (form chỉ
  mời ba vai trò nền tảng, không có ô kho); với nhân sự công ty chỉ **khoá, mở khoá, đặt lại mật khẩu** — sửa, xoá là `USER_MANAGED_BY_COMPANY`.
  Quản trị công ty: chỉ người của công ty mình (kho không trả tài khoản nền tảng hay người công ty khác: đọc `NOT_FOUND`, ghi `FORBIDDEN_COMPANY`);
  tạo, sửa, khoá, đặt lại mật khẩu, xoá với năm vai trò công ty; tài khoản mới nhận công ty của người tạo. Tạo hoặc đổi sang vai trò ngoài phạm vi
  là `ROLE_OUT_OF_SCOPE` — không tài khoản nào đổi giữa nhóm vai trò nền tảng và nhóm vai trò công ty, nên vai trò công ty luôn có công ty. Không
  ai tự khoá, xoá, đổi vai trò mình (`SELF_CHANGE_FORBIDDEN`); `LAST_ADMIN` **theo phạm vi**: nền tảng giữ một quản trị hệ thống đang hoạt động,
  mỗi công ty giữ một quản trị công ty đang hoạt động. Kho **không kiểm quyền** (`users.manage`) — đó là việc của route; kho chỉ xét phiên thuộc
  phạm vi nào.
- Nhật ký: quản trị hệ thống đọc cả hệ thống, lọc theo công ty (`cong-ty`); quản trị công ty đọc sự kiện của công ty mình. **Sự kiện về một tài
  khoản thuộc công ty của tài khoản đó**, ai làm cũng vậy (`auditEventCompany` — một luật cho seed và `ctx.log`; ghi nhật ký trước khi xoá tài
  khoản): quản trị hệ thống khoá một nhân viên thì quản trị công ty của người đó đọc được, kèm tên người làm (`listAuditNames` trả thêm người
  làm ngoài công ty); việc trên tài khoản nền tảng không thuộc công ty nào.
- **Màn công ty** `/nen-tang/cong-ty` (`companies.manage`, màn chính của quản trị hệ thống, FE-8-06): danh sách công ty (tên, gói, trạng thái gói,
  số người dùng), tạo công ty **kèm Quản trị công ty đầu tiên** (mật khẩu tạm hiện một lần, như màn Người dùng), sửa thông tin và kho xuất phát;
  công ty mới chưa có gói — khi nối máy chủ, nhân viên của nó bị khoá tới khi quản trị công ty đăng ký gói ("Khoá theo gói cước" ở trên).
  Chi tiết ở mục 9.
- Kho **lọc dữ liệu theo công ty của phiên** (mục 9 "Lớp dữ liệu", FE-0-02, D-64): người của một công ty chỉ thấy xe, loại xe, loại kiện, kiện,
  yêu cầu giao, chuyến, phương án, người dùng và nhật ký của công ty mình; ba vai trò nền tảng bị mọi hàm dữ liệu vận hành từ chối
  (`COMPANY_REQUIRED`), chỉ đọc người dùng, nhật ký và danh sách công ty. Mỗi công ty có kho xuất phát kèm toạ độ (`Company.depot`).
- **Seed:** hai công ty logistics, 20 tài khoản, mỗi công ty đủ năm vai trò công ty. Nhân viên seed thuộc `LOG-001` (Long Bình); năm tài
  khoản `@phuongnam.vn` thuộc `LOG-002` (Phương Nam; `viet.lam@phuongnam.vn`, `US-0015`, là nhân viên kho). Dữ liệu vận hành có từ trước
  thuộc Long Bình; Phương Nam có bộ nhỏ riêng ở `seed-phuong-nam.ts` (`TRIP-PN-001` đã duyệt, gán `taixe@phuongnam.vn`; `TRIP-PN-002` nháp). Mã của
  Phương Nam và tài khoản seed thêm ở FE-0-03 mang `PN` / `NT` / `LB` (`TRIP-PN-…`, `VEHICLE-PN-…`, `REV-PN-…`, `US-NT-…`, `US-LB-…`, `US-PN-…`)
  nên `nextId` không tính: mã kế tiếp ghi trong test giữ nguyên (ví dụ `US-0016`).
- Ô đăng nhập nhanh (`DemoAccounts`) thu gọn sau nút "Tài khoản dùng thử" (đóng sẵn), mở ra chia ba nhóm — "Nền tảng" (đủ ba tài khoản `quantri@`, `nentang@`, `hotro@`), Long Bình, Phương Nam (tên
  công ty lấy từ seed).

**Điều hướng**

- Mục điều hướng khai **theo vai trò** ở `app/nav-items.ts` (FE-0-04): `NAV_SCREENS` là các màn có mục — chỉ màn đang có route (D-20) — và
  `NAV_ITEMS` là danh sách của từng vai trò theo thứ tự của vai trò đó, màn chính đứng đầu (riêng nhân viên kho: Kho đứng đầu, màn chính Tra cứu kiện ngay sau); quyền vẫn là cổng (`navItemsFor` bỏ mục thiếu quyền).
  Quản trị hệ thống: Công ty · Người dùng · Nhật ký · Liên hệ của khách · Yêu cầu dùng thử · Trợ lý Lumo. Quản trị công ty: Người dùng · Nhật ký · Gói và credit ·
  Thông tin công ty. Quản lý công ty: Bảng điều khiển · Yêu cầu giao · Kho kiện (chỉ đọc) · Chuyến hàng · Giám sát · Đội xe · Quản lý kho (`/quan-ly-kho`) · Bảng lương (`/bang-luong`). Mục không vừa thanh dồn vào nút "Thêm" (mục "Thanh ngang 60 px" dưới). Điều phối
  viên: Chuyến hàng · Giám sát · Kho kiện (chỉ đọc) · Yêu cầu giao · Đội xe · Bảng điều khiển · Phiếu lương (`/phieu-luong`). Nhân viên kho: Kho · Tra cứu kiện (màn mở sau đăng nhập) · Xe trong kho · Kho kiện · Khách hàng · Phiếu lương (`/phieu-luong`). Tài xế: một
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
- **Màn kho** (`/kho`, soạn, xếp, xếp xong, chờ duyệt lại; V2.3 đợt 6) có thanh trên là dải trời cao 80 px (`components/TouchTopBar`) với điều
  khiển **đặc**, không kính: nền `--sky-solid`, viền `--sky-solid-border` (token ở `index.css`), nút `variant="skySolid"`, và `tone="sky"` của
  `ExitIconButton`, `LanguageSwitch`, `NotificationBell variant="touch"`, `AccountMenu` — mặc định vẫn nền sáng. **Màn tài xế** (`/tai-xe`, điểm
  giao, tổng kết, màn thông báo) dùng cùng thanh và điều khiển đặc: không logo ở thanh; `wrap` cho thanh cao theo nội dung và dưới 480 px đẩy
  tiêu đề xuống hàng riêng (hàng trên là thoát, ngôn ngữ, chuông, tài khoản — bốn điều khiển 56 px). Nút "Trợ lý AI" 56 px
  (`TouchAssistant`, mục 1 "Trợ lý") đứng ở hàng trên, trước ngôn ngữ; riêng "Chuyến của tôi" hàng trên 360 px đã đủ bốn điều khiển nên nó
  xuống cuối hàng tiêu đề (`assistantBesideTitle`); màn điểm giao và tổng kết cũng `wrap` để tiêu đề có hàng riêng. `below` đặt dải tiến độ theo điểm giao
  ngay trong dải trời; thanh thấp hơn offset 152 px của toast nên toast không che điều khiển nào. Panel và nút nổi trên khung 3D của kho và
  tài xế cũng là bề mặt tối đặc (`--panel-dark`, `--border-dark`), không `glass`. Kính ở hai màn này chờ số đo thiết bị thật (mục 5, luật kính).
- **Tìm nhanh theo vai trò** (FE-0-04): quản trị hệ thống, quản trị công ty tìm người dùng; quản lý công ty tìm chuyến, kiện, yêu cầu giao
  (`requirements.view`), kho kiện (`packages.view`), xe; điều phối viên như quản lý công ty; nhân viên kho tìm kho kiện và loại kiện
  (`packages.manage`); tài xế, quản lý nền tảng, hỗ trợ khách hàng không có nhóm nào nên không có nút và không bắt Ctrl+K. `search-api.ts` chỉ
  gọi hàm kho mà nhóm của vai trò cần; kho kiện, loại kiện và đội xe có ở cả hai nguồn nên chỉ theo quyền (`quickSearchGroups`); chuyến nối
  backend thì nhóm chuyến đọc máy chủ, nhóm kiện của chuyến bỏ.

**Chuông thông báo theo vai trò**

`NOTIFICATION_ACTIONS` quyết định ai nhận gì; vai trò không có nguồn nào (quản lý nền tảng, hỗ trợ khách hàng) không có chuông; sự kiện của
luồng mới thêm ở issue của luồng đó. Các ý dưới đây là chuông của kho mẫu; nhóm `notifications` nối backend thì chuông đọc máy chủ theo
cùng ý đó, trừ sự kiện máy chủ chưa ghi (mục 9 "Nối backend").

- Điều phối viên: đồng nghiệp duyệt phương án, kho báo thiếu kiện lúc soạn / kiện hỏng lúc xếp / xếp xong, sự cố giao, chuyến hoàn thành,
  chuyến bị huỷ, xác nhận tay mới gửi (`manualConfirm.requested`), tài xế báo sự cố (`exception.reported`), kho tự chuyển sự cố
  cho quản lý sau 30 phút (`exception.escalated`, sự kiện của hệ thống), quản lý đã nhập hạn mới (`exception.deadlineRenegotiated`, để xử lý tiếp).
  Còn nhận **nguy cơ trễ hạn giao** (`delivery.etaRisk`, sự kiện của hệ thống, không có người làm) ở chuông **và toast**: `EtaRiskWatcher`
  (`features/monitoring`, đứng cạnh chuông, không vẽ gì) đọc giám sát của các chuyến Đang vận chuyển theo nhịp điểm vị trí; cảnh báo kho phát sau
  lần đọc đầu thành toast (sát hạn: cảnh báo; trễ hạn dự kiến: lỗi) và chuông đọc lại ngay, cảnh báo có từ trước chỉ nằm ở chuông.
- Quản lý công ty: chuyến hoàn thành, chuyến bị huỷ, sự cố giao, kiện **của một yêu cầu giao** bị bỏ khỏi chuyến vì thiếu hoặc hỏng (yêu cầu
  thành giao thiếu, D-92), sự cố chuyển lên mình (`exception.escalated`). Không nhận `delivery.etaRisk`. `EtaRiskWatcher` chạy cho cả hai vai trò
  (kho chỉ tự chuyển sự cố khi có người đọc giám sát) và hiện toast cảnh báo khi một sự cố vừa chuyển lên — trừ sự cố chính người đó vừa chuyển.
- Nhân viên kho: quyết định của điều phối viên với kiện **mình báo thiếu** và chuyến bị huỷ **lúc đang xếp** (dỡ phần đã xếp). Nhân viên kho và
  tài xế có thêm đúng một loại cá nhân: xác nhận tay **của chính mình** bị từ chối (`manualConfirm.rejected`, lọc theo `requestedBy` —
  `PERSONAL_ACTIONS`); chuông của họ là nút 56 px ở thanh màn chính `/kho`, `/tai-xe` (`NotificationBell variant="touch"`, chữ 16 px), và thông
  báo về một chuyến mở chuyến đó ở màn của vai trò (`operationHrefs`), vì họ không mở được Chi tiết chuyến.
- Tài xế: việc của **chuyến mình** — chỉ sự kiện nêu đúng người đó ở tham số `driverId` (`DRIVER_TRIP_ACTIONS`; xác nhận tay bị từ chối vẫn lọc
  theo người gửi). Kho chỉ nêu tài xế khi họ đã biết chuyến (`isKnownToDriver`): chuyến đang hiện ở "Chuyến của tôi" (`isShownToDriver`: từ lúc
  kho bắt đầu soạn hàng tới khi giao xong) hoặc đang tạm dừng sau lần quay về Đã lập kế hoạch (`Trip.replan`, tới khi kho soạn lại).
  `loading.started` (chuyến mới; kho soạn lại sau lần quay về thì sự kiện mang `replanReason` và câu là "Kho đang soạn lại hàng cho chuyến"),
  `loading.completed` (xếp xong — chờ xuất phát), `loading.damaged` có kiện tựa lên và `loading.shortageDropped` (chuyến tạm dừng, chờ điều phối
  lập lại phương án — báo tài xế của chuyến, không theo người báo thiếu; kiện hỏng bị bỏ lại kho mà kho xếp tiếp không nêu tài xế),
  `trip.cancelled` (huỷ lúc còn lập kế hoạch lần đầu không báo tài xế nào), đổi tài xế (`trip.updated` mang `driverId` của người mới — chuyến mới
  — và `previousDriverId` của người bị thay — không còn chạy chuyến này; thông báo của chuyến đó thôi mở chuyến với người bị thay),
  `trip.stopsReordered` khi điều phối viên đổi thứ tự điểm (FE-BL-03). Mỗi sự kiện về chuyến của tài xế
  nói bằng câu của tài xế (`driverNotice` → `notifications.driver.*`) và chỉ giữ chi tiết họ làm theo (`DRIVER_NOTICE_PARAMS`, theo từng câu): số
  kiện đã lên xe (xếp xong, huỷ), lý do huỷ, số kiện hoàn trả, số điểm trễ hạn dự
  kiến theo thứ tự mới. Vai trò khác vẫn nhận đúng những gì đã nhận; nhật ký đọc thêm dòng "Tài xế" / "Tài xế trước" / "Lý do soạn lại".
- Quản trị hệ thống, quản trị công ty: việc trên tài khoản và đăng nhập sai. Quản trị công ty còn nhận **"Sắp hết credit"** (`credit.lowBalance`,
  sự kiện hệ thống khi số dư sau một lần chạy tối ưu 3D xuống tới ngưỡng `lowCreditThreshold` — 25 % credit tháng của gói, làm tròn lên; gói không giới hạn không báo): bấm
  mở `/goi-cuoc`; đối tượng `company` của sự kiện là liên kết tới đó cho người có `billing.manage`, nhật ký cũng vậy.
- Mọi vai trò công ty: **trả lời yêu cầu hỗ trợ của chính mình** (`ticket.replied`, lọc theo người gửi — tham số `requestedBy`).
- Chuông không tự lọc theo công ty — kho lọc: quản trị công ty chỉ nhận sự kiện tài khoản của công ty mình (kể cả việc quản trị hệ thống làm
  trên người của công ty), không nhận gì về tài khoản nền tảng hay công ty khác.

**Quy tắc nền của Spec**

- **Bắt buộc theo Spec** ([docs/build-spec.md](docs/build-spec.md); quyết định ở [docs/prd.md](docs/prd.md) D-01 → D-39): đơn vị cm/kg, hệ toạ độ, mô hình
  dữ liệu và contract `OptimizationService`, validation, nhãn **MOCK RESULT**, acceptance criteria mục 15. Khi luật trong file này mâu thuẫn
  với phần bắt buộc của Spec, Spec thắng và phải sửa luật. Cấu trúc thư mục, component, thư viện được điều chỉnh cho khớp repo.
- Mọi kết quả từ mock có badge **MOCK RESULT** (không dịch). Ngoại lệ: hai trang công khai `/gioi-thieu`, `/bang-gia` không hiện nhãn
  (mục 1 "Khung 3D chuyến mẫu") — số ở đó vẫn kèm câu nguồn. Không có chữ kiểu "AI optimized", không đặt tên service là `AIService`.
- Giao diện chuyển được **vi / en** (D-07); tiếng Việt là ngôn ngữ mặc định và nguồn chuẩn của từ điển.
- Quyết định và issue của giai đoạn sau Review 1 nằm ở [docs/prd-v2.md](docs/prd-v2.md) và [docs/issues-2-fe/](docs/issues-2-fe/README.md) — tài liệu
  nội bộ, chỉ có trên máy của nhóm (mục 13); đọc hai tài liệu đó trước khi làm việc thuộc giai đoạn này. Luật ở các mục dưới mô tả code hiện tại;
  issue nào đổi luật thì sửa luật ở đây cùng lúc (danh sách ở `docs/prd-v2.md` mục 15). Tiến độ: [docs/progress.md](docs/progress.md).

## 2. Tech stack

Khóa version trong lockfile, không tự nâng major. Dùng **pnpm**, không dùng npm/yarn
(`package-lock.json` và `yarn.lock` đã bị chặn trong `.gitignore`).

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

Riêng cho 3D viewer (chỉ trong `src/features/viewer3d`):

```
three  ·  @react-three/fiber  ·  @react-three/drei
@react-spring/three
camera-controls (qua drei)
```

Kiểm thử (devDependencies):

```
vitest 5                 — unit (node) và dom (jsdom), cấu hình ở vitest.config.ts
@testing-library/react   — test component qua hành vi người dùng (+ user-event, jest-dom)
@playwright/test         — E2E trình duyệt thật
```

Bản đồ (FE-4b-07): màn import `RouteMap` từ `@/components/map`, không import `maplibre-gl`. **Không dùng nền
OpenStreetMap** hay nguồn gạch nào ngoài Goong (D-75: không bảo đảm thể hiện Hoàng Sa, Trường Sa). Khoá map tiles chỉ nằm ở `.env.local`
(mẫu: `.env.example`; mọi `.env*` khác bị `.gitignore` chặn); dev, CI và test chạy không khoá. Khoá REST của Goong không bao giờ ở FE.

**Không dùng:** `@react-three/postprocessing` (chưa hiệu ứng nào cần; cờ `postprocessing` của `usePerformanceFlags` luôn tắt) · `framer-motion-3d` (deprecated, không hỗ trợ React 19) · Redux · Zustand (state dùng chung đi qua mock repository + TanStack Query, D-06) · thư viện i18n (từ điển tự viết, D-07) · axios (dùng fetch) · moment.js · thư viện UI khác · `keycloak-js` (chuyển sang trang đăng nhập của Keycloak; app đăng nhập ngay trên màn của mình, mục 9).

### Radix trực tiếp, không dùng shadcn CLI

shadcn bản hiện tại sinh code trên **Base UI** chứ không phải Radix, và variant mặc định của nó lệch spec design (nút `h-8` thay vì 40/56px,
`active:translate-y-px` vi phạm luật hover ở mục 5, `disabled:opacity-50` thay vì nền `--border`). Nên: cài thẳng `@radix-ui/react-*` cho phần cần
hành vi và khả năng truy cập (Select, Dialog, DropdownMenu, Checkbox, Switch, RadioGroup, Tabs, Tooltip, Slot), rồi **tự
viết lớp giao diện** trong `components/ui/`. Không chạy `shadcn add`.

### TanStack Table v9

API v9 khác hẳn v8: dùng `useTable` + `tableFeatures({})` + `createColumnHelper`, **không** dùng `useReactTable`/`getCoreRowModel`. Tài liệu chính
chủ nằm trong `node_modules/@tanstack/react-table/skills/`.

## 3. Cấu trúc thư mục

```
src/
  app/                  router, providers, app shell, thanh điều hướng, route-title.ts (tiêu đề tab)
    design-system/      2 trang tài liệu bàn giao (/kieu-dang, /thanh-phan)
    routes/             bảng route theo nhóm màn (`planning-routes`, `admin-routes`, `goods-routes`, `fullscreen-routes`, `public-routes`), mỗi
                        file có `lazy()` của màn mình; hàm khai route `route-entry.tsx` (`guarded`, `titled`); `App.tsx` ghép và export `routes`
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
  features/
    auth/               đăng nhập, phiên, RequireAuth, đặt mật khẩu mới `/quen-mat-khau`; khung hai cột `AuthFrame` + cảnh kho `yard/`, nút
                        chính có xe chạy lúc gửi `RoadButton`, kiểu `auth.css`
    registration/       đăng ký dùng ngay `/dang-ky`, `/dang-ky-thanh-cong`: khung con đường `RegistrationShell`, thẻ bước `StepCard`, phiếu
                        `RegistrationSlip` / `GuestSlip`, ô công ty `CompanyFields`, luật form thuần `company-info-form.ts`, `payment-form.ts`
    trial-registration/ đăng ký dùng thử `/dang-ky-trai-nghiem`, dùng lại khung, ô công ty và phiếu của `registration/`
    trips/              danh sách, chi tiết, form chuyến, so sánh phương án
    monitoring/         vị trí xe và ETA trực tiếp của chuyến Đang vận chuyển (`LiveLocationBar`, `EtaRiskWatcher`), màn Giám sát `/giam-sat`
                        (`MonitoringPage` → `MonitoringBoard`; hàm thuần `monitoring-view.ts`), kênh sự kiện `monitoring-events.ts`
                        (`subscribeTrip`), sự cố cấp chuyến (`exceptions-api.ts`, `ReportExceptionDialog`, `RerouteDialog`,
                        `TripExceptionList`; màn tài xế mở `ReportExceptionDialog` từ tờ "Thêm" của `driver/StopMoreActions`), tab của quản lý
                        (`EscalationTab`, `RenegotiateDialog`), việc màn làm được theo nguồn dữ liệu `monitoring-capabilities.ts`
    optimization/       chạy job, theo dõi tiến trình
    viewer3d/           toàn bộ code Three.js, tách biệt hoàn toàn; dáng xe van liền khối ở `scene/`: `van-shape.ts` (thuần, bốn dáng
                        + suy dáng), mặt cong `van-profile.ts` + `van-surface.ts` + `van-mesh.ts` (thuần), vỏ sơn `van-skin.ts` +
                        `van-trim.ts`, kính `van-glass.ts`, thân quanh lòng thùng `van-body.ts` (vỏ trong) + `van-ghost.ts` (khung đặc, vỏ
                        mờ), đuôi `van-rear.ts`, cửa `van-doors.ts`, gầm `van-underbody.ts`, bánh `van-wheel.ts`; component `VanCab.tsx`,
                        `VanBody.tsx`, `VanDoors.tsx`; bốn cabin xe tải: mặt cong `cab-surface.ts`, dáng từng loại `cab-looks.ts`, các mảnh
                        `cab-*.ts` (thuần), `TruckCabin.tsx`; bốn thân xe tải: `TruckBody.tsx`, `TruckTailgate.tsx`, `truck-body-shells.ts`,
                        `truck-body-exterior.ts`, `body-pieces.ts` (thuần); số khung gầm `truck-chassis-numbers.ts`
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
    platform/           màn của nền tảng: danh mục gói cước `/nen-tang/goi`, Công ty `/nen-tang/cong-ty`, số đếm xu hướng của trợ lý
                        Lumo `assistant-stats/` (`/nen-tang/tro-ly-lumo`, luật thuần `assistant-stats.ts`), màn duyệt câu Lumo trả lời yếu
                        `assistant-learning/` (`/nen-tang/lumo-hoc`, luật thuần `assistant-learning.ts`)
    support/            yêu cầu hỗ trợ: màn `/ho-tro`, hộp thoại `SupportTicketDialog` của người dùng công ty, cuộc trao đổi dùng chung `TicketThread`
    marketing/          bốn trang công khai ngoài `RequireAuth`: giới thiệu `/gioi-thieu` (kèm form liên hệ của khách `ContactForm`), bảng giá
                        `/bang-gia`, chính sách bảo mật `privacy/` (`PrivacyPage`, `/chinh-sach-bao-mat`) và điều khoản sử dụng `terms/`
                        (`TermsPage`, `/dieu-khoan-su-dung`) trên khung pháp lý chung `legal/` (`LegalPage`, `LegalHeader`, `LegalToc`,
                        `LegalFooterCards`, `useActiveSection`, số dùng chung `legal-facts.ts`); Hỏi đáp `faq/` (`LandingFaq`,
                        chủ đề `faq-topics.ts`, JSON-LD `FaqStructuredData`); khung chung `PublicPage` (đầu trang `PublicHeader`, chân trang `PublicFooter` + `footer/`, cuộn tới neo
                        `useHashScroll`); khung 3D chuyến mẫu `LandingStage` (cổng `useStageGate`, phần 3D ở `viewer3d/LandingStageViewer`);
                        "Ba chuyện quen thuộc" `LandingProblems`; "Một chuyến hàng" `journey/` (`LandingJourney`, thùng xe `JourneyTruck`,
                        hình học + tiến độ thuần `journey-model.ts`, `useJourneyProgress`, `useJourneySample`); "Vì sao xếp tay không
                        xuể" `why/` (`LandingWhy`, phép đếm `why-count.ts`); "Một chuyến, bốn màn" `roles/` (`LandingRoles`, khung
                        `DeviceFrame`, bốn màn thu nhỏ, số mẫu `roles-model.ts`); "Thử với hàng của bạn"
                        `try/` (`LandingTry`, luật form `try-form.ts`, request `try-request.ts`, số của các phương án `try-outcome.ts`,
                        `try-api.ts` → `useTryRun`; ô mô tả bằng lời `TryDescribe`, `try-extract-api.ts` → `useTryExtract`, giá trị
                        điền form `try-extract-values.ts`);
                        chữ và khối hiện một lần `reveal/` (`RevealProvider` — một IntersectionObserver —, `Reveal`, `RevealWords`,
                        `FlowHeading`, `LineRise`, `TextRibbon`, `Odometer`, `LumoSays`, `split-text.ts` thuần, `reveal.css`); trợ lý "Hỏi Lumo"
                        `assistant/` (nút mở `AssistantLauncher`, khung chat lười `AssistantPanel`, bộ câu trả lời `assistant-kb.ts` + khớp
                        `assistant-match.ts` + định tuyến `assistant-route.ts` + tính gói `assistant-advisor.ts` thuần, `assistant-api.ts`, `assistant-session.ts`; nút của Planner
                        `PlannerAssistant` + cầu nối thuần `viewer-bridge.ts`; nút trên thanh màn cảm ứng kho, tài xế `TouchAssistant`)
    contacts/           yêu cầu liên hệ của khách `/lien-he-khach` (quản trị hệ thống, hỗ trợ khách hàng): bảng, khung xử lý `ContactPanel`
  lib/                  format, helper, mock dùng chung, api client
    i18n/               từ điển vi/en (mỗi nhánh một file trong vi/, en/), provider, hook
    seo/                thẻ của trang công khai (mô tả, robots, canonical, Open Graph), JSON-LD, `robots.txt` / `sitemap.xml`
                        (`site-files.ts` không import gì — `vite.config.ts` cũng dùng)
    mock-db/            kho in-memory (LM-026). Quy ước tên: `<x>-model.ts` kiểu + hằng số + luật thuần, `db-<x>.ts` hàm kho (mọi hàm
                        đọc/ghi qua `ctx.scope`), `db-api-<x>.ts` hàm công khai, `seed-<x>.ts` dữ liệu mẫu. Đáng biết: `tenancy.ts` (cách ly theo
                        công ty của phiên; `tenancy.test.ts` liệt kê mọi hàm công khai), `session-role.ts` (người đăng nhập và kiểm vai trò),
                        `db-revisions.ts` + `revisions.ts` (revision bất biến, Duyệt, lần chạy tối ưu), `seed-phuong-nam.ts`, `seed-shift.ts`, `clock.ts` (đồng hồ mô phỏng), `tab-sync.ts` + `tab-sync-tables.ts` (đồng bộ
                        kho giữa các tab cùng trình duyệt; `app-db.ts` nối nó vào kho của app), `trip-stops.ts` (điểm giao tự sinh, thuần),
                        `trip-route.ts` (tuyến của chuyến), `trip-report.ts` (báo cáo chuyến, thuần), `verify-model.ts` (đối chiếu kiện ba
                        mức), `source-types.ts` + `db-api-review1.ts` (kiểu và hàm của loại kiện, loại xe, lần chạy, nhãn QR)
    plan-metric-rows.ts chỉ số của bảng so phương án: thứ tự, cách viết, chiều tốt hơn, "Tốt nhất" (thuần)
  types/                type dùng từ hai feature trở lên
  domain/               logic nghiệp vụ THUẦN theo Spec — không React, không Three.js
    geometry/           số (roundCm, EPSILON), hộp, chồng lấn, biên thùng, 6 hướng đặt, lưới không gian
    models/             type contract Spec + zod schema; ba mục tiêu của phương án ứng viên `plan-objective.ts`
    constraints/        validation và ràng buộc, trả mã lỗi; phân tách hàng `segregation.ts`; luật duyệt `approval.ts`; xe có chở được hàng của
                        chuyến không `vehicle-fit.ts`; kiện còn trên xe có dỡ được theo thứ tự điểm mới không `stop-reorder.ts` (`checkStopReorder`)
    metrics/            tỷ lệ sử dụng, trọng tâm; tải trục trước / sau theo mô hình đòn bẩy `axle-load.ts`; độ lệch tải giữa hai nhóm trục
                        `axle-balance.ts`
    plan-metrics/       chỉ số của một phương án `planMetricsOf` (chiều dài dùng, chồng lấn điểm giao, chiều cao trọng lượng, tỷ lệ đỡ nhỏ
                        nhất), từng điểm giao `stopMetricsOf`, kiện dễ đổ / trượt khi phanh và vào cua `restraint.ts`
    fixtures/           dữ liệu mẫu Spec mục 12
    cargo/              mở rộng quantity thành instance, trùng ID, mã kiện mới, luật "Hàng dễ vỡ" / tải trên của một kiện `stacking-rule.ts`
    routing/            mock tối ưu tuyến: haversine, thứ tự điểm, ETA, mức hạn; hằng số ở `ROUTING_CONSTANTS`; xe mô phỏng dọc tuyến
                        `simulate.ts` (`simulateVehicle`, nhịp 30 giây ở `SIMULATION_CONSTANTS`) và ETA từ vị trí xe `liveEta`; mock tuyến thay
                        thế `reroute.ts` (`REROUTE_CONSTANTS`); luật thứ tự khi đổi điểm lúc xe đang chạy `reorder.ts` (`checkProposedOrder`)
    handling/           thời gian bốc tay ước tính: rơi tự do, hình thang vận tốc, lượt xếp / dỡ kèm kiện phải dời (`MANUAL_HANDLING`)
  services/
    optimization/       interface OptimizationService, MockOptimizationService, worker; mock xếp kệ (`shelf-packer.ts`,
                        `shelf-walls.ts`); một tới ba phương án mỗi job (`mock-candidates.ts`, `candidate-layouts.ts`, `mock-plan.ts`)
  embed/                bản nhúng cho app mobile (WebView), dựng riêng: `pnpm build:embed` (`vite.embed.config.ts` → `dist-embed/`, đúng hai file
                        tên cố định, không mạng, không biến `VITE_*`). `position/`: khung 3D kho (`PositionViewer showVehicle`) — app gửi lệnh qua
                        `window.__lmEmbed` (DTO thô, `embed-command.ts`), bản nhúng báo `ready` / `shown` / `select` / `unavailable` qua
                        `ReactNativeWebView.postMessage` (`embed-events.ts`); scene dựng bằng chính hàm của web (`embed-view.ts`)
  test/                 setup và dữ liệu test dùng chung (setup-dom.ts, spec-13.ts, placements.ts, engine-plans.ts; `intersection-observer.ts`,
                        `match-media.ts` giả hai API trình duyệt cho test chuyển động)
tests/                  unit test của viewer3d (Vitest)
e2e/                    Playwright
```

Mỗi feature tự chứa component, hook, type của nó. Chỉ đưa lên `components/`, `lib/`
hoặc `types/` khi có **từ hai feature trở lên** dùng chung.

**`src/domain` và `src/services`** (D-19): không import React, Three.js, router hay
component. Mọi hàm tính toán ở đây là pure function có unit test. Feature và engine 3D gọi vào
domain, không bao giờ ngược lại. Three.js không quyết định tính hợp lệ của placement.

**Đặt mock ở đâu**: mock chỉ một feature dùng thì để trong feature đó
(`features/viewer3d/benchmark.mock.ts`). Dữ liệu nghiệp vụ nhiều feature dùng chung nằm ở kho `lib/mock-db`, không
thêm mock riêng lên `lib/`.

## 4. Design tokens

Đặt trong `src/index.css`. Mọi màu, khoảng cách, bo góc **phải** lấy từ đây, không hardcode hex trong component.

Tailwind v4 nối token qua khối `@theme inline`, nên `bg-surface`, `text-text-2`,
`rounded-md`… trỏ thẳng vào `var()` chứ không sao chép giá trị. Sửa token chỉ ở một chỗ.

### V2.3 "Cyan kính"

Bản thiết kế đã chốt nằm ở `design/v2.3/` (`README.md` thứ tự làm, `SCREENS.md` màn → route, `CHANGES.md` việc cần làm). Token **giữ tên cũ**,
giá trị cyan, thêm thang `--cyan-*`, `--n-*`, `--amber/azure/green/red-*`, `--sky`, `--card-shadow`, `--glass-dark*`, `--primary-fill-*`,
`--on-primary`, `--font-display`. Khối dưới đây là trạng thái hiện tại; chỗ nào luật cũ ở mục 4–5 khác V2.3 thì theo V2.3.
`design/v2.3/tokens/v3.css` chỉ để tham chiếu, không import vào `src/`.

- `@theme` xoá thang mặc định `cyan/amber/green/red` của Tailwind rồi khai lại bằng token (cùng `violet`/`purple` để không lọt màu tím): `bg-cyan-600`, `text-red-700`… là màu
  của bảng này, không có bậc nào ngoài bảng (`bg-red-300` không sinh class).
- `font-display` là họ chữ trong `cn()` (`THEME_FONT_FAMILIES` của `lib/utils.ts`); thêm họ chữ mới vào `@theme` thì thêm tên vào đó.
- Token riêng của dải trời và thành phần: `--sky-end`, `--sky-h`, `--sky-dots`, `--sky-overlap`, `--sky-text*`, `--sky-glass*`, `--sky-solid*`,
  `--nav-on*`, `--avatar-fill`, `--logo-*` (ba màu logo), `--scrim`, `--danger-shadow`, `--meter-fill`, `--focus-ring`, `--error-ring`,
  `--table-head`, `--spring` (chuyển động của chỉ báo trượt). Lớp dùng chung trong `index.css`: `.sky`, `.glass-nav`, `.glass-dark`,
  `.glass-follow` (chỉ báo điều hướng, mục 1), utility `sky-overlap`.

```css
:root {
  /* thang gốc: --cyan-50 … --cyan-950 (#E7FCFD → #02222D), --n-0 … --n-900 xám ánh cyan (#FFFFFF → #0E1C21),
     --{amber|azure|green|red}-{50|200|500|700} — giá trị đầy đủ ở src/index.css */

  /* nền và chữ */
  --bg: #FFFFFF;
  --surface: var(--n-25);        /* #F8FCFD */
  --app: var(--n-50);            /* #F2F8F9 — nền vùng làm việc dưới dải trời */
  --border: var(--n-200);        /* #D9E4E7 */
  --line-soft: var(--n-100);     /* #E7EFF1 — đường chia trong card, dòng bảng */
  --line-strong: #8398A0;        /* viền ô nhập, 3,0:1 trên trắng */
  --text: var(--n-900);          /* #0E1C21 */
  --text-2: var(--n-700);        /* #394D54 */
  --text-3: var(--n-600);        /* #52676F */
  --text-disabled: var(--n-400); /* #9BADB3 — chữ trên nền vô hiệu hoá */

  /* thương hiệu: --primary cho chữ và đường (link, focus, ô đã chọn, biểu đồ); nút chính dùng --primary-fill-* */
  --primary: var(--cyan-700);    /* #006F81 */
  --primary-hover: var(--cyan-800);
  --primary-bg: var(--cyan-50);
  --primary-fill-from: #2ED6E4;  --primary-fill-to: var(--cyan-400);  --primary-fill-border: #00B5C6;
  --primary-fill-hover-from: var(--cyan-400);  --primary-fill-hover-to: var(--cyan-500);
  --primary-fill-shadow: inset 0 1px 0 rgba(255,255,255,.45), 0 8px 22px -10px rgba(0,195,212,.9);
  --on-primary: var(--cyan-950); /* #02222D — chữ trên nút chính */

  /* ngữ nghĩa */
  --success: var(--green-700);   /* #156F41 */
  --warning: var(--amber-700);   /* #9D580C */
  --danger: var(--red-700);      /* #B02A2D */
  --danger-hover: #8E2224;
  --info: var(--cyan-700);

  /* điều khiển */
  --switch-off: var(--n-500);    /* #70848B — rãnh switch khi tắt */
  --highlight: #F7CF40;          /* kiện "Hiện tại" trên nền 3D */

  /* vùng 3D, luôn tối (theme dầu) */
  --canvas-1: #031F29;
  --canvas-2: #021C25;
  --panel-dark: var(--cyan-950);
  --border-dark: #1F4A55;
  --glass-dark: linear-gradient(180deg, rgba(10,44,55,.62), rgba(4,30,39,.55));
  --glass-dark-border: rgba(155,237,242,.16);
  --glass-dark-text: #E7FCFD;  --glass-dark-muted: rgba(203,247,249,.7);

  /* vật cản trong thùng trên canvas tối (LM-033), không trùng màu điểm giao */
  --obstacle: #64748B;          /* không chịu tải */
  --obstacle-bearing: #A3B1C2;  /* chịu tải */
  --restraint-mark: var(--red-200);  /* viền kiện dễ đổ, dễ trượt lúc "Chạy giả định", chỉ trên canvas tối; --red-500 lẫn vào cam và xanh lá
                                        của điểm giao với người mù màu — khoảng cách tới tám màu có test canh (viewer-restraint-mark) */

  /* màu định danh điểm giao, an toàn cho người mù màu (Okabe–Ito) */
  --stop-1: #E69F00;  --stop-2: #56B4E9;  --stop-3: #009E73;  --stop-4: #F0E442;
  --stop-5: #0072B2;  --stop-6: #D55E00;  --stop-7: #CC79A7;  --stop-8: #555555;

  /* 7 tông badge, mỗi tông 3 biến bg/fg/border:
     --badge-{neutral|info|cyan|success|warning|danger|azure}-{bg|fg|border}
     azure (V2.3, xanh lam #1D4FAE trên #ECF3FF, 6,8:1) = đang chạy / đang tối ưu / đã xếp xong */

  /* thang mực bốn cấp (V2): tiêu đề và số quan trọng → dữ liệu vận hành → thông tin phụ → chú thích */
  --ink-strong: var(--n-900);  --ink-1: var(--n-800);  --ink-2: var(--n-700);  --ink-3: var(--n-600);
  /* --ink-3 #52676F: 5,9:1 trên trắng, 5,5:1 trên --app (đo 26/09/2026). Đổi token này thì đo lại cả hai nền. */

  /* năm cặp tint cho nền icon và chip. Nghĩa cố định, không mượn sang mục đích khác:
     blue = vận hành (V2.3: sắc cyan, giữ tên) · green = sẵn sàng/xong · amber = cần chú ý
     azure = phân tích phụ · slate = ngữ cảnh (không phải số đo) */
  --tint-blue: var(--cyan-50);     --tint-blue-fg: var(--cyan-800);
  --tint-green: var(--green-50);   --tint-green-fg: var(--green-700);
  --tint-amber: var(--amber-50);   --tint-amber-fg: var(--amber-700);
  --tint-azure: var(--azure-50);  --tint-azure-fg: var(--azure-700);
  --tint-slate: var(--n-100);      --tint-slate-fg: var(--n-700);

  /* dải trời đầu trang (thanh điều hướng + tiêu đề + tab), hai vệt cyan trên nền #02222D → #053341 */
  --sky: radial-gradient(…), radial-gradient(…), linear-gradient(180deg, #02222D 0%, #053341 100%);
  --field: linear-gradient(var(--n-50), var(--n-50));  /* V2.3: nền trang phẳng */

  /* bề rộng tối đa vùng làm việc. Màn 2K trở lên không kéo giãn nội dung:
     điều phối cần thêm dòng, không cần thêm chiều ngang */
  --shell-max: 1680px;

  /* bo góc V2.3 */
  --r-sm: 6px;   /* tag, mốc điểm giao */
  --r-md: 10px;  /* nút, ô nhập, chip */
  --r-lg: 14px;  /* card, toast */
  --r-xl: 18px;  /* hộp thoại, bề mặt kính lớn */

  /* đổ bóng: card chỉ --card-shadow rất nhẹ; e1–e3 cho lớp nổi */
  --card-shadow: 0 1px 2px rgba(2,34,45,.05), 0 10px 28px -14px rgba(2,34,45,.18);
  --e1: 0 1px 2px rgba(2,34,45,.06);
  --e2: 0 18px 40px -16px rgba(2,34,45,.35), 0 0 0 1px rgba(2,34,45,.07);
  --e3: 0 30px 80px -24px rgba(2,34,45,.6), 0 0 0 1px rgba(2,34,45,.06);

  /* chữ */
  --font-display: 'Archivo Variable', 'Archivo', 'Be Vietnam Pro', sans-serif;
  --font-text: 'Be Vietnam Pro', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;

  /* chuyển động */
  --dur-fast: 120ms;  --dur-md: 250ms;  --dur-slow: 500ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-decelerate: cubic-bezier(0.05, 0.7, 0.1, 1);
  --ease-accelerate: cubic-bezier(0.3, 0, 0.8, 0.15);
}
```

Tám màu `--stop-*` là màu định danh điểm giao; ngoại lệ trang trí duy nhất là kiện của thùng xe minh hoạ ở Bảng giá (mục 5 "Cấm tuyệt đối").

Font: **Be Vietnam Pro** cho giao diện, **JetBrains Mono** cho số, mã kiện, kích thước, khối lượng. Mono luôn kèm `font-variant-numeric: tabular-nums`.
Thêm **Archivo** (variable, `--font-display`, độ rộng 106–112 %) cho tiêu đề màn, tiêu đề card /
hộp thoại và số tổng hợp lớn; file font trong `design/v2.3/tokens/fonts/` (có dải tiếng Việt). Không dùng Archivo cho chữ thân.
Ba file Archivo (tiếng Việt, latin mở rộng, latin) chép vào `src/assets/fonts/`, khai `@font-face` đầu `src/index.css` để Vite đóng
gói cùng app; Be Vietnam Pro và JetBrains Mono vẫn nạp từ Google Fonts ở `index.html`.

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
đo đọc trong bảng, số tổng hợp là nội dung thông thường. Không phát sinh thêm cỡ ngoài danh sách này. Ngoại lệ: hai trang công khai có thêm
bốn cỡ, chỉ dùng trong `features/marketing` — `hero` 34–68 px, `section` 28–44 px, `figure` 36–52 px (`clamp`), `intro` 18/28; đã khai trong
`THEME_FONT_SIZES`.

Spacing bội số 4px.

**Token cỡ chữ và `cn()`** (LM-055): `cn()` trong `lib/utils.ts` dùng
tailwind-merge đã khai báo các cỡ chữ của `@theme` (`display`, `h1`, `h2`, `h3`, `body-lg`, `body`,
`caption`, `micro`, `note`, `lede`). Thiếu khai báo thì tailwind-merge coi `text-body` là màu chữ và **bỏ mất `text-white`**
của nút. Thêm token `--text-*` mới vào `@theme` thì phải thêm tên vào `THEME_FONT_SIZES`.

**Nguồn quét class của Tailwind** (LM-005): `src/index.css` khai báo
`@import 'tailwindcss' source('.')` — chỉ quét `src/`. Không bỏ `source('.')`: mặc định Tailwind v4 quét
cả gốc repo (`AGENTS.md`, `docs/` và các thư mục tạm) và **tải lại toàn trang** dev server
mỗi khi một file ngoài app đổi, làm mất state và làm E2E đỏ ngẫu nhiên. Class chỉ được sinh từ code
trong `src/`; muốn dùng class từ nơi khác thì thêm `@source` tường minh.

## 5. Luật thành phần

### Nút

- Nút chính: cao 40px desktop, **56px tablet và điện thoại**. Padding ngang 16px. Chữ 14px weight 600. Nền gradient dọc `--primary-fill-from → --primary-fill-to`,
  viền 1 px `--primary-fill-border`, **chữ tối `--on-primary`** (7,7:1), bo `--r-md` (10 px), phản sáng trong 1 px và quầng
  cyan nhẹ. `--primary` (cyan-700) dành cho link, vòng focus, ô đã chọn và biểu đồ — không tô nền nút bằng nó. Vẫn một nút chính mỗi màn.
- Màn **điều phối** (danh sách/chi tiết/form chuyến, kiện, thiết lập tối ưu, so sánh, đội xe, dashboard) tạm thời
  **chỉ hỗ trợ desktop**: nút giữ 40px, không bắt buộc 56px. Luật 56px áp cho màn cảm ứng: kho, tài xế, Planner 3D.
- Hover chỉ đổi nền, **không** phóng to, **không** nhấc lên. Nút chính: gradient trượt xuống một bậc cyan (`--primary-fill-hover-from →
  --primary-fill-hover-to`, chữ tối vẫn 5,8:1). Vô hiệu hoá: bỏ gradient, nền `--border`, chữ `--text-disabled`, không bóng.
- Focus: vòng 2px `--primary` cách 2px. Tailwind v4: `outline-none` tắt biến `--tw-outline-style`,
  nên `index.css` đặt lại `solid` cho `:focus-visible` ngoài `@layer` để `focus-visible:outline-2` vẽ được vòng — không bỏ rule đó.
- Loading: giữ nguyên chiều rộng, thêm spinner 16px bên trái chữ.
- Nút phụ: nền trắng, viền 1px `--border`. Nút ghost: trong suốt. Nút nguy hiểm: nền đặc `--danger`. Nút phụ có bóng 1 px (`--e1`), nút nguy hiểm có quầng đỏ (`--danger-shadow`); thêm `variant="glass"` cho
  nút phụ **trên nền tối** (dải trời, khung 3D) và cỡ `sm` 32 px / `lg` 48 px. Nút phụ trên dải trời dùng `glass`, không dùng nút trắng.
- Nút chỉ có icon: 36×36 desktop, 48×48 di động.
- Nút dùng `asChild` bọc `<Link>` thì **không kèm spinner** — Radix `Slot` chỉ nhận đúng một phần tử con.
- Hành động bị chặn vì luật (tự khoá mình, người quản trị cuối cùng, ngoài phạm vi của vai trò…; LM-092) hiện mờ kèm lý do ngay tại chỗ, không để
  bấm rồi mới báo lỗi; luật cần dữ liệu khác thì để kho trả mã và hiện bằng `dataErrorMessage`.
- Lớp nổi mở từ trong hộp thoại (Select) phải cao hơn lớp phủ Dialog (`z-300`): `SelectContent` dùng `z-400`.
- Biểu đồ 2D (LM-090) dùng token qua `var()`: một chuỗi một màu `--primary`, không chú giải; tám màu điểm giao chỉ cho điểm giao;
  lưới `--border` 1 px; nhãn trục micro 11 px, số mono; cột ≤ 24 px bo 4 px đầu dữ liệu; cột vẽ dần **một lần** ≤ 500 ms (`useChartMotion`), đổi kỳ thì chạy tới giá trị mới, rê chuột thì cột
  khác nhạt đi, giảm chuyển động thì đặt thẳng; tooltip là lớp nổi (`--e2`).
  Hình `aria-hidden`, có bảng số `sr-only` cùng giá trị (`ChartCard`/`ChartTable`).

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
  dùng, hộp tài khoản dùng thử, thẻ nhận diện của Hồ sơ. **Trong bảng** (cột Vai trò của Người dùng, dưới tên người làm ở Nhật ký) là
  `components/RoleText`: cùng icon, chữ thường, không nền.
- **Đội xe**: dòng dưới tiêu đề là số đếm từ danh sách xe (`FleetHeroSummary`). Cột lòng thùng vẽ hình nhìn từ trên bằng SVG, cùng tỉ lệ cho
  mọi dòng (`vehicle-top-view.ts`; vật cản xám, cạnh cửa sau cyan) kèm thể tích m³. Cột trạng thái ghi mã chuyến kèm pha của chuyến
  (`fetchVehicleStates` đọc thêm `listTrips` khi có xe đang chạy) hoặc "Từ ngày · ghi chú bảo dưỡng". Bảng máy chủ có cùng cột lòng thùng, số
  lấy từ loại xe (`FleetTypesContext`); trang một xe của máy chủ là `PageHero` + khung 3D và `VehiclePreviewReadout` cạnh nhau (`VehicleModelCard`). Bốn `KpiTile` vẫn là công tắc lọc.
- **Form xe**: `PageHero` (crumbs, chip trạng thái ở `badge`, nút Lưu là nút chính duy nhất), một thẻ ba phần đánh số (`VehicleFormSection`),
  thẻ xem trước 3D nền tối đặc, tóm tắt lỗi đánh số; bảng vật cản giữ hai dòng mỗi vật cản và gọi vật cản bằng số thứ tự
  (mã `OBS-…` không hiện ở form). Ô số viết theo nhóm nghìn (`NumberField`, ô chữ `inputMode="decimal"`). Loại xe gắn ở ô "Loại xe" của form
  (`vehicleTypes.edit`), không ở trang Loại xe. Lưu mờ kèm lý do khi chưa đổi gì; Xoá nằm trong menu "Thao tác". Mọi ô bắt buộc có dấu `*` (`aria-hidden`):
  test tìm ô bằng role + `name`, không bằng `getByLabel` khớp cả chuỗi.
- **Người dùng**: không có dòng số đếm dưới tiêu đề (bảng đã nói số dòng); tab Ma trận quyền nằm trên URL (`?tab=ma-tran-quyen`); dòng đang chọn có vạch cyan bên trái; nút thao tác của panel
  rộng hết panel. Kho không lưu ai khoá và khoá lúc nào nên panel không có dòng "Khoá lúc … bởi …".
- **Ma trận quyền** dựng bằng `<table>` riêng, không qua `DataTable` (có dòng khu vực và dòng tổng giữa các dòng dữ liệu). Quyền xếp theo khu vực
  ở `admin/permission-groups.ts` — suy từ tiền tố mã quyền, giữ đúng thứ tự `PERMISSIONS`, có test canh; thêm quyền thì thêm tiền tố và nhãn
  `admin.permissions.groups`. Số tài khoản dưới tên vai trò: quản trị hệ thống thấy đủ tám vai trò, quản trị công ty chỉ năm vai trò công ty
  (không liệt kê được tài khoản nền tảng, ghi "0" là sai).
- **Nhật ký** vẫn là bảng. Khoảng ngày là nút `AuditDateRange` mở bảng nhỏ (Dialog Radix không modal; tham số `tu`, `den` giữ nguyên); nút ghi
  ngày bằng `format` của app, hai ô nhập bên trong là ô ngày của trình duyệt. Sự kiện có `before` + `after` hiện chip "trước → sau"
  (`audit-change.ts`, chữ đầy đủ ở `sr-only`). Không có nhãn "Chỉ đọc": màn không có nút ghi nào. Ô icon của cột Hành động xám, chỉ xoá /
  khoá / huỷ là đỏ (`isRemovalAction`); tint theo nghĩa của từng hành động chỉ còn ở chuông. Bảng sắp theo thời điểm thì chỉ dòng đầu của
  mỗi ngày in ngày, dòng sau giữ ngày ở `sr-only` (`TimeCell`). Không có ô số liệu trên bảng: kho mẫu có công tắc "Ngày … · n sự kiện"
  (`AuditLatestDay`, đếm trên cả nhật ký) cạnh nút khoảng ngày, bấm là lọc đúng ngày đó; hai nút đó ở hàng của ô tìm (`actions` của
  `FilterBar`), các ô chọn ở hàng dưới. Ô của hai bảng (mẫu, máy chủ) ở `audit-cells.tsx`.
- **Đăng nhập** và **Quên mật khẩu** (`AuthFrame`): từ 1.024 px hai cột — cột form trắng đặc bên trái, cảnh kho (mục 1) tràn hết phần còn lại;
  hẹp hơn thì cảnh là dải 230 px trên cùng, logo và nút ngôn ngữ nằm đè lên. Không chữ giới thiệu, không card, không kính. Trang không cuộn dọc ở
  1.366×768, kể cả khi mở danh sách tài khoản dùng thử (danh sách tự cuộn); màn thấp tới 820 px thì khoảng cách gọn lại (`auth.css`). Nút "VI | EN"
  nằm trong `<header>` ngoài `main` — test đếm nhóm tài khoản dùng thử đếm trong `main`. Nút "Đăng nhập" lúc đang gửi có xe chạy trên vạch đường
  (`RoadButton`): chữ đổi sang câu đang làm, bề rộng nút giữ nguyên; bị từ chối thì tiêu điểm bàn phím về lại nút (nút khoá làm trình duyệt bỏ nó).
- **Ô mật khẩu** dùng `components/ui/PasswordInput`: nút mắt `type="button"` có `aria-pressed`, tên "Hiện mật khẩu" / "Ẩn mật khẩu"
  (`auth.passwordToggle`); khi đang hiện thì tắt soát chính tả / tự sửa chữ, và tự ẩn lại lúc form gửi đi. Tên truy cập của ô vẫn là chữ nhãn.
- **Nhãn, gợi ý và lỗi của ô nhập** (`field-styles.tsx`) lên 16 px trên máy có con trỏ cảm ứng; máy bàn giữ 13 / 12,5 px.
- **Hồ sơ** `/ho-so` (`features/profile`): từ 1.536 px ba cột, 1.024–1.535 px hai cột (thẻ Công ty, Tuỳ chọn xuống dưới form ở cột rộng, thẻ Quyền dưới thẻ nhận diện), hẹp hơn một
  cột; nằm dưới dải trời. Cột trái thẻ nhận diện (`ProfileIdentity`: ảnh chữ cái, vai trò, email; trạng thái chỉ khi không hoạt động; máy chủ thêm tên đăng nhập và nhãn tài khoản dùng thử, kho mẫu thêm kho trực thuộc; số điện thoại chỉ ở form, không lặp); cột giữa *Thông
  tin cá nhân* ("Lưu" là nút chính duy nhất) → *Công việc của bạn* → *Đổi mật khẩu*; cột phải *Công ty* (vai trò công ty) → *Tuỳ chọn* (ngôn ngữ) →
  *Quyền của bạn* (đọc `permissionsOf`; quá tám quyền thì hiện các khu vực đầu kèm nút mở hết).
  **Công việc của bạn** (`ProfileWorkCard`, dòng ở `profile/work/`): mỗi vai trò vài dòng, mỗi dòng một truy
  vấn sẵn có của màn đích và là liên kết tới màn đó (phiếu lương tài xế không có màn web nên chỉ là chữ; "Yêu cầu hỗ trợ" mở hộp thoại); dòng tải
  lỗi ghi "—" kèm lý do, dòng khác không bị ảnh hưởng; nguồn không có dữ liệu thì không có dòng (`PROFILE_WORK_SOURCES`), không còn dòng nào thì
  không có thẻ. Chuyến của máy chủ chỉ đọc `totalElements` (`size=1`). Không đọc giám sát ở đây: mỗi lần đọc gọi dịch vụ chỉ đường.
- **Màn lỗi** 404 / 403 / lỗi tải dùng
  `ErrorScreen`: card trắng bo 18 giữa trang, Lumo, chip mã, "Về màn chính" là nút chính, "Tải lại trang" chỉ khi là lỗi (404 không có), 403 nói ai
  giúp được theo vai trò (quản trị công ty · đội LoadMaster · quản trị hệ thống); ngoài khung ứng dụng có dải trời mang logo.

### Thanh tiêu đề màn

**Planner** (LM-094, LM-107): từ 1.366 px thanh trên 56 px là hàng điều khiển duy nhất (mã chuyến, MOCK RESULT, chỉ số, Xếp/Dỡ, góc nhìn,
trạng thái duyệt, Chỉnh sửa, So sánh, Duyệt); hẹp hơn thì điều khiển mô phỏng và Chỉnh sửa xuống thanh công cụ riêng (tablet hai hàng 56
px). Thêm gì vào hàng này phải đo lại ở 1.366 px (`e2e/planner-compact.spec.ts`). Ô góc nhìn đủ rộng cho nhãn dài nhất của cả hai ngôn ngữ (160
px từ 1.280 px). **Mỗi bề rộng đúng một chỗ chọn điểm giao đang tập trung**: từ 1.280 px là các dòng của danh sách điểm ở góc trái khung 3D (nút
`aria-pressed`; lượt xếp bấm lại dòng đang chọn là về mọi điểm), 768–1.279 px là ô chọn ở thanh công cụ, hẹp hơn là ô chọn ở hộp Chi tiết; chế độ
Chỉnh sửa vẽ trọn phương án nên không có. Thanh công cụ Planner dùng `PlannerSelect` (Select Radix); ô
chọn kiện (tới 1.000 dòng) giữ `<select>` gốc. Trang Planner nền tối `--canvas-1`; thanh trên là kính tối (`.glass-dark`) nổi cách mép 14 px từ
1.280 px, vẫn cao 56 px. Tiêu đề là tên tuyến **chỉ từ 1.680 px**; hẹp hơn là mã chuyến; dòng dưới chỉ ghi mã mà tiêu đề chưa nói (`headerLines`),
không còn mã nào thì không có dòng đó — không cắt chữ bằng dấu ba chấm (`layout-1366`). Nhãn "Duyệt bởi <tên> lúc" mang họ tên người duyệt (FE-0-07): rộng tới 208 px (điện thoại 160 px; tên dài hơn cắt bằng
dấu ba chấm, tên đầy đủ ở `title`), và từ 1.536 tới dưới 1.760 px — nơi nút So sánh phương án có chữ (chỉ icon dưới 1.536 px) — nhãn chỉ hiện
"Đã duyệt lúc", tên người duyệt ở `title`; không làm vậy thì nhãn "Đã chỉnh tay" (1.536 px) và tên tuyến (1.680 px) đè lên chỉ số. `planner-compact` đo
thêm bản đã duyệt ở 1.680 px và bản đã duyệt có chỉnh tay ở 1.536 px. Revision là phương án ứng viên (hoặc bản duyệt dựng từ nó) của một lần
chạy nhiều phương án thì khối tiêu đề có nhãn **một chữ cái** A · B · C cạnh MOCK RESULT (tên đầy đủ "Phương án C" ở `title` và cho trình đọc màn
hình — nhãn có chữ không vừa 1.366 px; FE-5b-06), và nút So sánh mở `/chuyen/:id/so-sanh?lan-chay=<mã lần chạy>`; revision khác vẫn mở ma trận mọi
revision (`fetchPlanApproval` trả `candidate`). Bản đã chỉnh tay không kèm chữ cái — nhãn "Đã chỉnh tay" nói thay, hai nhãn cùng lúc không vừa 1.536
px — nhưng nút So sánh vẫn mở lần chạy đó. Xe của chuyến và nút "Đổi xe" **không** nằm trên hàng này mà ở thẻ xe góc dưới phải khung 3D (mục 7 "Operations", FE-5b-08).
Thanh thông báo (lỗi thời, khoá theo pha, bản chưa duyệt, chỉ xem) nằm trong luồng trang giữa thanh trên và khung 3D (`PlannerNotices`), không
nổi đè lên cảnh. Panel trong khung 3D dùng kính tối; bề mặt đọc lâu (hộp Chi tiết / Hiển thị, thẻ kiện đang chọn) nền tối đặc. Nhãn neo trên
kiện là thẻ tối hai dòng (vai trò · điểm giao / mã kiện) dựng bằng DOM/SVG, nền đặc 85 % thay `backdrop-filter` vì chúng di chuyển mỗi khung hình.
Nút nhấn giữ (Xếp/Dỡ, Theo bước) là nền cyan mờ + viền trong, không gradient. Số đo và mã giữ JetBrains Mono; đơn vị có khoảng trắng thật sau số
("120 × 100 × 100 cm", "200,0 kg").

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

### Thương hiệu

Nguồn: `design/brand/` (`source/` là file người dùng giao; `logo-mark*.svg`, `logo-horizontal*.png` là bản xuất). Kế hoạch và quyết định (LM-105):
[LM-105](docs/issues/LM-105-thuong-hieu.md).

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
  · `warehouseWaiting` kho chờ hàng · `driverWaiting` tài xế chờ chuyến. Bảy tư thế **chỉ của hai trang công khai**: toàn thân `point`
  chỉ vào việc đang diễn ra · `carry` mang kiện · `scan` đối chiếu kiện · `tablet` phương án trên máy tính bảng; bán thân ló lên trên một
  cạnh ngang `explain` giải thích · `idea` gợi ý · `wink` mời liên hệ. Ảnh không lật gương (mũ và áo có chữ). Trạng thái rỗng dùng `EmptyState mascot`
  (`compact` 96 px trong card); `ErrorScreen` bắt buộc `mascot`; `WarehouseEmpty` / `DriverNotice` mặc định tư thế chờ. Luôn `alt=""` +
  `aria-hidden`, không động — trừ trang giới thiệu, nơi Lumo đổi tư thế và bong bóng `LumoSays` gõ chữ một lần (lời trong bong bóng là
  nội dung đọc được, ảnh vẫn `aria-hidden`). Trợ lý "Hỏi Lumo" của hai trang công khai dùng Lumo bán thân làm ảnh đại diện trong ô vuông bo
  góc (`AssistantAvatar`): `wink` ở nút mở, `explain` ở đầu khung chat và cạnh câu trả lời, `idea` ở màn chào — đứng yên, `aria-hidden`. **Không** ở bảng, form, Planner, bảng điều khiển (kể cả kỳ không có dữ liệu), toast, hộp thoại; ở màn kho và
  tài xế chỉ màn rỗng, màn lỗi và màn xong việc.

### Cấm tuyệt đối

- Không dùng chữ gạch chân làm nút hành động. Gạch chân chỉ cho link trong đoạn văn.
- Không gradient trên nút, card hay thanh tiêu đề. Ngoại lệ, đều khai trong token: nền **nút chính** (`--primary-fill-*`), **dải trời** `--sky`
  đầu màn (thanh điều hướng + tiêu đề + tab) và thanh tiến độ/thước đo. Card, bảng, form, hộp thoại vẫn nền đặc; nền trang là `--app` phẳng.
  Trang giới thiệu thêm nền `--landing-cinema`, `--landing-closing` và khung 3D `--landing-stage` (quầng `--landing-stage-glow`, bóng
  `--landing-stage-shadow`): token ở `index.css`, chỉ cyan và xám ánh cyan, không dùng ở màn khác. Thẻ "Đăng ký dùng ngay" của màn đăng nhập có
  nền tối `--signup-now`, chỉ thẻ đó.
- Kính (blur nền, viền sáng) dùng **theo lớp**, không rải tuỳ ý. **Được** ở chrome điều hướng (`.glass-nav` trên dải trời) và panel điều khiển
  nổi đè lên khung 3D nền tối (`.glass-dark`): kính là kính **tối**. Ô số liệu là card nền đặc. **Không** ở bảng, form, inspector và mọi bề mặt
  người dùng đọc lâu — những chỗ đó giữ nền đặc, phân tách bằng viền 1px. Không lồng kính trong kính. Luôn có nền đặc dự phòng khi trình duyệt
  thiếu `backdrop-filter`, và tôn trọng `prefers-reduced-transparency`. Viền phát sáng không dùng ngoài các chỗ kể trên, gradient quay của trợ lý "Hỏi Lumo" — viền nút mở, vòng ảnh đầu khung chat (mục 1, `assistant.css`) — và viền gradient AI kèm quầng mờ của thẻ gói hạng AI ở Bảng giá (xoay chậm khi thẻ ở trong khung nhìn, mục 8; `pricing.css`). Màn kho và tài xế dùng
  điều khiển đặc (mục 1); blur ở đó (tablet trong kho sáng, đeo găng; điện thoại ngoài nắng) chưa có số đo tương phản và FPS trên thiết bị thật,
  phải đo trước khi coi kính ở hai màn đó là đã chốt.
- Toast nằm dưới thanh tiêu đề (`offset` trên 80 px): không che nút hành động ở góc phải header — rê chuột lên toast làm nó dừng đếm giờ
  (LM-101 phát hiện toast che nút Duyệt của Planner). Thanh trên của màn kho cao 80 px, thấp hơn `offset` 152 px của toast nên toast không che nút
  nào của thanh; `offset` không đổi. Đổi chiều cao thanh `TouchTopBar` thì kiểm lại con số này.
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

### Bố cục: màn có dữ liệu và màn không có dữ liệu

- **Màn vận hành** (có dữ liệu): nội dung căn trái, bám mép trên, không tiêu đề khổng lồ căn giữa, không hình minh hoạ lớn. Đây là mặc định.
  Khung chờ của màn có cùng bố cục với màn thật (dải trời, thẻ, bảng), không dùng spinner giữa trang.
- **Màn không có dữ liệu** (đăng nhập, hai trang công khai, 404, trạng thái rỗng): được phép bố cục hai cột, căn giữa theo chiều dọc, và có hình
  minh hoạ. Hình minh hoạ phải dựng từ chính sản phẩm (phép chiếu đẳng cự ở `lib/isometric.ts`, bảng màu điểm giao — `components/CargoArtwork`,
  hình dự phòng của trang giới thiệu; cảnh kho dựng 3D riêng cho LoadMaster ở màn đăng nhập) hoặc là linh vật **Lumo** (LM-105, theo bảng tư thế ở mục "Thương hiệu"); không mượn
  ảnh trang trí bên ngoài, không số liệu hay lời khen của khách hàng nghĩ ra. Hai trang công khai nằm ngoài khung ứng dụng nên cuộn cả tài liệu
  (đầu trang dính trên cùng). Hình của trang giới thiệu dựng từ chính sản phẩm: khung 3D chuyến mẫu, sơ đồ đẳng cự, mã QR mẫu không thuộc kiện
  nào; thùng xe SVG của "Một chuyến hàng".
  Sân kho quanh xe trong khung 3D trang giới thiệu là cảnh minh hoạ dựng bằng chính bộ máy 3D: không chữ, không số, không biển hiệu; hộp trên làn chờ
  là kiện thật của lần chạy.

**Cuộn trong khung ứng dụng**: trang không bao giờ cuộn; mỗi màn tự cuộn vùng nội dung của nó. `AppShell` đặt màn
trong một **hàng** flex `relative min-h-0` dưới thanh điều hướng. Gốc màn `flex min-w-0 flex-1 flex-col`, vùng cuộn
`min-h-0 flex-1 overflow-auto`. Ba lỗi đã gặp, cả ba chỉ lộ khi lăn chuột thật:
- Đặt màn thẳng vào cột flex: gốc màn cao theo nội dung (`min-height: auto`), `overflow-hidden` của khung cắt phần dưới.
- Con `overflow-hidden` trực tiếp của cột flex (khung bo góc quanh bảng) được **co về 0** — phải `flex-none`, không thì bảng bị
  cắt còn chiều cao khung và vùng cuộn không có gì để cuộn (nhật ký 50 dòng chỉ thấy 10).
- Phần tử `absolute` không có tổ tiên định vị (`sr-only` của biểu đồ, ô ẩn của Radix) kéo cả tài liệu dài ra, trang cuộn và đẩy thanh
  điều hướng khỏi màn — hàng chứa màn phải `relative`.

### Chi tiết chuyến

Hai nguồn cùng một bố cục: **cột chính** rồi **cột phụ** từ 1.280 px, hẹp hơn thì một cột theo đúng thứ tự đó. Việc đang chờ người (kiện kho báo
thiếu, xác nhận tay, phiếu xin chuyến) đứng đầu: ở máy chủ là đầu cột phụ, ở kho mẫu là đầu cột chính; một cột thì trên cùng.

- **Máy chủ** (`BackendTripDetailPage`): cột chính là phương án xếp hàng → tuyến (đề xuất, điểm giao và bản đồ) → bằng chứng giao; cột phụ là "Hàng và xe"
  (`BackendTripOperationsCard`), gợi ý xe, "Các lần tối ưu" (`BackendLoadPlansCard`, thu gọn các lần cũ). Yêu cầu giao gỡ ngay ở
  dòng của điểm (`ServerStopList`), không có thẻ điểm giao riêng. Không có đề xuất tuyến thì không có thẻ "Phương án tuyến".
  **Lối tối ưu xếp hàng chỉ ở đầu màn** (`backend-trip-headline.ts`: nút chính khi chưa có phương án dùng được, không thì nút phụ "Tối ưu lại"), chỉ
  khi chuyến Đã lập kế hoạch và người xem có `optimization.run`; "Các lần tối ưu" chỉ là lịch sử, không có nút chạy. Thẻ phương án: từ 640 px hàng
  chọn A · B · C và "Mở 3D" nằm trên hình, hẹp hơn đứng trước hình; không dựng được hình thì không có khung rỗng.
- **Kho mẫu** (`TripDetailPage`): cột chính là tuyến → bảng kiện → yêu cầu giao → kiện từ kho kiện; cột phụ là kiểm tra sẵn sàng, phân nhóm
  hàng, tóm tắt hàng và xe.
- **Danh sách điểm giao xếp dọc, cạnh bản đồ** từ 1.024 px (`SortableStops` là vỏ dnd-kit chung): kéo bằng chuột, Space rồi ↑ / ↓, hoặc hai nút
  dời ở từng điểm.
- **Mỗi số một chỗ, thẻ rỗng một dòng.** Đủ điều kiện tối ưu thì `TripReadinessCard` còn một dòng "Sẵn sàng tối ưu", chưa đủ thì chỉ liệt kê mục
  chưa đạt và cảnh báo; nút mũi tên mở danh sách đủ. Yêu cầu giao, kiện từ kho kiện khi trống, và phân nhóm hàng khi không có gì phải xử lý, chỉ
  còn tiêu đề kèm số hoặc loại hàng. Cột "Lỗi" và chip "Chỉ kiện có lỗi" của bảng kiện chỉ có khi có kiện lỗi.
- **Chip chỉ cho điều cần chú ý.** Cột Yêu cầu của bảng kiện: chỉ "Dễ vỡ" là chip, yêu cầu khác (giữ đứng, không xếp chồng, được xoay) là chữ thường nối bằng " · ".
  Danh sách chuyến: dòng phụ của tên là số điểm giao (kho mẫu: tên các điểm ở `title`), thêm "Chưa có tuyến" chỉ khi chuyến Đã lập kế hoạch mà thiếu
  tuyến; đã có tuyến thì không nói.

### Phân cấp thị giác

Mỗi màn hình chỉ có **đúng một** hành động chính dùng nút primary. Mọi hành động khác dùng nút phụ hoặc ghost.

Không phải thứ gì cũng cần card. Nhóm nội dung bằng khoảng trắng trước, viền sau, nền surface cuối cùng.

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
Với `serverPagination=true`, DataTable luôn dùng manualSorting và giữ thứ tự server; mặc định không có nút sort. Chỉ bật `serverSorting=true` cùng controlled `sorting`/`onSortingChange` khi API/caller thực sự hỗ trợ sort toàn tập. Bảng client vẫn sort trước pagination. Bảng đọc theo trang của máy chủ giữ dòng cũ khi đổi trang / lọc: `placeholderData: keepPreviousData` trên truy vấn, `isRefreshing={query.isPlaceholderData}` cho `DataTable` (không phải `isFetching`: đọc ngầm không làm mờ bảng); vòng quay chỉ ở lần đọc đầu. TripListTable có manualSorting riêng, không đổi.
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

## 6. Ngôn ngữ giao diện

### Đơn vị nghiệp vụ

Spec bắt buộc **cm/kg** và cấm trộn đơn vị trong state và payload (D-03):

| Đại lượng | Đơn vị | Làm tròn khi vào domain |
|---|---|---|
| Dài, rộng, cao, toạ độ, clearance | cm | `roundCm` — bội 0,1 cm |
| Khối lượng, tải trọng, tải tối đa | kg | `roundKg` — bội 0,01 kg |
| Thể tích | cm³ (hiển thị thêm m³ cho dễ đọc) | — |

- Chỉ `viewer3d/scene/units.ts` được đổi scale sang đơn vị Three.js (`SCENE_SCALE = 0.01`).
- `roundCm`/`roundKg` áp **tại biên**: khi lưu dữ liệu form, khi nhận placement từ service, khi
  editor commit. Không làm tròn giữa các phép tính trung gian.
- So sánh số thực trong `src/domain` qua `eq/lt/gt` có `EPSILON = 1e-6` của `@/domain/geometry`,
  **không** dùng `<` `>` `===` trực tiếp giữa toạ độ hoặc kích thước. Oxlint không có rule tự
  động cho việc này — reviewer phải chặn. Ví dụ đã gặp: `100.4 + 120.7 = 221.10000000000002`
  làm hai kiện chạm mặt bị báo chồng lấn giả.
  Ngoại lệ duy nhất là vòng trong của lưới (`geometry/spatial-grid.ts`): mép câu hỏi được cộng / trừ `EPSILON` một lần rồi so thẳng
  với từng hộp; test so nó với quét mọi hộp theo `lt` / `gt`.
- Mọi ví dụ số thực đưa vào test phải được chạy thử bằng máy trước; ba giả định viết tay trong
  issue gốc đã sai (`45.1 + 45.1 + 45.1` thực ra bằng đúng `135.3`).
- Code không được thêm giá trị mm. `src/domain`, engine 3D, editor, màn kho và tài xế dùng cm (màn kho, tài xế đọc revision đã duyệt qua
  `adaptResult`); kiểu điều khiển viewer nằm ở `viewer3d/viewer-types.ts`.

### Định dạng số và ngày theo ngôn ngữ

Dùng `Intl`, không tự nối chuỗi hay thay dấu (`toFixed().replace('.', ',')` là sai).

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

Đặt các hàm format trong `src/lib/format.ts` và dùng lại, không viết rải rác. Từ LM-027 hàm
format nhận locale đang chọn.

### i18n vi/en (D-07, D-08)

- Từ điển TypeScript tự viết trong `src/lib/i18n/`. *(LM-080)* Mỗi nhánh cấp 1 một file ở `vi/<nhánh>.ts` và `en/<nhánh>.ts`;
  `vi.ts`/`en.ts` chỉ ghép — màn mới thêm nhánh bằng file mới, không sửa nhánh của màn khác. `vi` là nguồn chuẩn; `en` khai báo sao cho
  **thiếu hoặc thừa key là lỗi TypeScript** lúc build. `vi` nằm sẵn trong bundle; `en` là chunk tải lười (`loadLocale`): `main.tsx`
  tải ngôn ngữ đầu trước khi vẽ app, `I18nProvider` tải xong mới đổi ngôn ngữ, Vitest tải sẵn ở `src/test/setup-i18n.ts`. Hàm thuần cần
  chữ của cả hai ngôn ngữ (dòng tiêu đề file nhập kiện) `await` `loadLocale` trước — `createTranslator` của ngôn ngữ chưa tải dịch theo `vi`.
- Ngôn ngữ đọc theo thứ tự `?lang` → `sessionStorage` → `vi`. Không dùng `localStorage`.
  Đổi ngôn ngữ không tải lại trang, không mất dữ liệu đang nhập.
- Chuỗi hiển thị viết qua `t()`, kể cả `aria-label`, `title`, `sr-only`.
  `src/lib/i18n/no-hardcoded-vietnamese.test.ts` chặn chữ có dấu tiếng Việt ngoài từ điển, `*.mock.ts`, seed kho, fixture và test.
  Lỗi bất biến cho lập trình viên (`throw new Error(...)`) được viết tiếng Việt. Ngoại lệ khác ghi vào `ALLOWED` kèm lý do.
  Module thuần (domain, snapping, mô tả vị trí) trả mã; component dịch.
- Không dịch: badge **MOCK RESULT**; tên riêng trong dữ liệu (tên kho, điểm giao, người).
- `src/domain` **không chứa câu chữ hiển thị**: validation và constraint trả **mã lỗi + tham số**
  (`{ code, severity, params }`, D-28); zod schema dùng mã làm message. UI dịch mã và format số
  theo locale. Test so mã, không so câu.
- Tham số sự kiện nhật ký (LM-091) là dữ liệu: số format theo locale, mã (tên trường, loại sự cố, vai trò) dịch qua `audit.log.*`; chữ
  người dùng nhập (lý do huỷ, ghi chú) giữ nguyên. Thêm tham số mới vào `ctx.log` của kho thì thêm nhãn `audit.log.params.<tên>`.
- Nhãn một mã nghiệp vụ dùng ở nhiều màn (loại sự cố giao: `common.deliveryIssueKinds`; mức hạn của điểm giao:
  `common.deadlineStatuses` — chi tiết chuyến và Planner, FE-5b-07; giờ đến thật so với hạn: `common.arrivalStatuses` — báo cáo chuyến và
  màn điểm giao của tài xế) khai một lần, không chép vào nhánh của từng màn.
- Tiêu đề tab (LM-100): mỗi route trong `app/routes/` khai `handle: titled(...)` bằng chữ của nhánh `titles` (màn có mã thì kèm mã);
  `useRouteTitle` chạy trong `RouteOutlet` của mọi nhóm route — trang không tự đặt `document.title`; 404/lỗi router dùng `useDocumentTitle`.
  Thêm màn mới thì thêm tiêu đề.
- Câu số nhiều tiếng Việt: hai dạng `one`/`other` phải giống hệt nhau (tiếng Việt luôn dùng dạng `other`, LM-087).
- Câu cho mã ràng buộc nằm ở nhánh `issues` của từ điển, key trùng tên mã, và chỉ gọi qua
  `formatIssue(issue, t, format)` của `@/lib/i18n` (LM-028). Thêm mã vào `CONSTRAINT_CODES` mà
  chưa có câu thì `tsc -b` báo lỗi. Bản en giữ đúng từng chữ câu mẫu Spec mục 13 (`src/test/spec-13.ts`).

### Không để từ vựng kỹ thuật rò ra màn vận hành

Màn vận hành viết bằng ngôn ngữ của người dùng, không phải của thuật toán hay của
backend. Ví dụ: hộp thoại tối ưu không ghi "Thế hệ 128" (thuật ngữ giải thuật di truyền, vô nghĩa với điều phối viên và **sai hẳn** nếu đổi thuật toán) mà
chỉ hiện số service báo thật: "Đã xét 80 / 132 kiện" (LM-048).

Tên trường dữ liệu trong code vẫn giữ đúng hợp đồng với backend (`generation`);
giao diện làm lớp dịch. Ngoại lệ: màn **So sánh phương án** được dùng từ vựng thuật
toán (tên phương pháp, random seed, LIFO) vì ở đó người đọc đang so sánh thuật toán (LM-051). Màn này
chỉ hiện thiết lập và metrics có trong revision đã lưu; không đặt nhãn thuật toán nào chưa thật sự chạy.
Người dùng **không chọn mục tiêu hay thuật toán** (FE-5b-05, FE-5b-06, D-77): một lần chạy ra **một tới ba phương án khác nhau** — "Gọn
nhất" (`GON_NHAT`), "Gom theo điểm giao" (`GOM_DIEM_GIAO`), "Vững nhất" (`VUNG_NHAT`); tên và câu nói nó ưu tiên gì ở `runs.objectives`,
là ngôn ngữ của điều phối viên, dùng được ở màn vận hành. **Nhãn A · B · C là thứ tự trong lần chạy**, không gắn cố định với tên phương án;
gói Basic của máy chủ chỉ ra một phương án. Hai tiêu chí chọn trùng một cách xếp thì máy chủ lấy cách đủ kiện tốt kế tiếp cho tiêu chí sau và trả
`alternative: true`: thẻ ở So sánh và dòng ở danh sách phương án mang nhãn trung tính "Cách xếp kế tiếp", thẻ kèm một câu nói vì sao. **Tên thuật toán đã chạy** chỉ hiện trong hộp chạy của máy chủ và các phần
gập: dòng chỉ đọc của "Thiết lập nâng cao" và phần cuối lịch sử ở Thiết lập tối ưu, "Chi tiết lần chạy" (hay "Thiết lập đã chạy") ở màn So sánh. Mock chạy dưới tên "EP + DBLF" của hạng Basic cho mọi công ty nên nhãn luôn
kèm chữ **"(mock)"** — `runs.algorithms.EP_DBLF` là "EP + DBLF (mock)"; **hạng thuật toán của gói** (FE-8-05) hiện ở thẻ "Credit" của Thiết lập tối ưu (`optimization.credit.tiers`: "EP-DBLF + Heuristic-4", "… + SA",
"… + tìm kiếm nâng cao" — lõi tối ưu mới ghi cùng mã `LUMO_ULTIMATE` mà không dùng AI nên app không gọi tên AI — theo `plan_algorithms_for` của dịch vụ tối ưu) — đó là hạng gói được dùng, **không phải** thuật toán đã chạy. **Hệ thống tự chọn thuật toán** trong hạng của
gói, người dùng không chọn (D-77, như dịch vụ tối ưu của backend); có backend thì phương án ghi tên thuật toán backend trả về. Mock vẫn chạy "EP + DBLF (mock)" cho mọi hạng,
thẻ nói rõ và phương án ghi đúng tên đã chạy; không bao giờ có chữ "AI optimized". Màn So sánh theo lần chạy
(`/chuyen/:tripId/so-sanh?lan-chay=<mã lần chạy>`): dải đầu (`RunSummaryStrip`) trả lời bằng một câu xếp được bao nhiêu kiện, kèm giờ
chạy và người chạy; thuật toán, seed, LIFO, trọng tâm thấp, giới hạn thời gian, thời gian tính nằm trong phần gập "Chi tiết lần chạy". Dưới đó mỗi phương
án một thẻ (`RunPlanCard`: nhãn, tên phương án, **tối đa một nhãn** — "Đã duyệt" hay số kiện chưa xếp —, ảnh thu nhỏ SVG kèm MOCK RESULT, câu nói phương án
hơn ở đâu, nút Planner), rồi **một bảng chỉ số** đặt các phương án cạnh nhau (`PlanMetricsTable` ở `components/plan-metrics`, luật dòng thuần ở
`lib/plan-metric-rows.ts`, dùng chung với bản máy chủ), rồi **mức hạn các điểm giao một lần** — các phương án cùng một tuyến. Hai màn Thiết lập tối ưu
và So sánh không hiện mã phương án, mã lần chạy hay mã job. Bảng đưa chỉ số **đọc ra khác nhau** lên trước; chỉ số bằng nhau và nhóm "Tham khảo" gập
lại, mỗi nhóm một dòng nói trong đó có gì. Các chỉ số: chiều dài dùng, lấp đầy thể tích, lấp đầy
tải trọng, kiện xếp được, chồng lấn điểm giao, tỷ lệ đỡ nhỏ nhất, chiều cao trọng lượng, kiện dễ đổ, kiện dễ trượt (kèm giả định
`RestraintNote`); nhóm "Tham khảo" là tải trục trước / sau và trọng tâm hàng — không dùng để chọn hay chặn phương án; xe chưa khai trục thì bảng
nói "chưa kiểm tải trục", không vẽ số. Không có điểm tổng của phương án. **Giá trị tốt nhất đánh dấu trung tính**: in đậm kèm nhãn xám "Tốt
nhất" (`Badge` `shape="tag"` tông mặc định, `bestPlanMetrics`) — không tô xanh lá / đỏ cho tốt / xấu; chỉ số mà các phương án bằng nhau, hoặc
có phương án không có số, thì không đánh dấu; hoà — kể cả hai số khác nhau mà viết ra giống nhau — thì đánh dấu mọi phương án hoà (nhóm Tham khảo không
có "tốt nhất"). Phương án xếp ít kiện hơn chỉ được đánh dấu ở lượng hàng (kiện xếp được, lấp đầy thể tích, tải trọng): thùng thiếu hàng thì tự ngắn,
nhẹ và ít kiện dễ đổ hơn; một câu dưới bảng nói vậy (`comparePlanMetrics` → `uneven`). Câu "hơn ở đâu" của thẻ (`planLeads`) chỉ nói chỉ số phương án đứng đầu trong bảng; bảng không so được chỉ số nào thì thẻ không có câu
đó. **MOCK RESULT ghi một lần cho cả nhóm chỉ khi mọi phương án trong nhóm đều là kết quả mock**; lẫn lộn thì ghi ở từng thẻ, từng cột. Phương
án thiếu kiện nói vì sao kèm mã kiện (`PlanUnfitNotice`) và không duyệt được. Màn **không có nút primary**: mỗi thẻ một nút phụ "Mở trong Planner", duyệt ở Planner; thẻ của phương án
đã duyệt mang nhãn cyan "Đã duyệt" và liên kết tới bản đã duyệt. Không có `lan-chay` thì là **mọi phương án đã lưu** của chuyến (D-37, `RevisionComparison`): `RevisionPicker` chọn một
bản — gom theo lần chạy —, nút primary duy nhất "Mở trong 3D" mở bản đang chọn, dưới là cùng `PlanMetricsTable` và phần gập "Thiết lập đã chạy"; bản duyệt
giữ nguyên chỗ xếp của phương án gốc thì không có cột riêng. Lối chạy tối ưu ở cả hai dạng chỉ có khi chuyến còn lập kế hoạch và người xem có
`optimization.run`.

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

- Biểu đồ được phép (LM-090, D-48) khi kho có chuỗi thật: bảng điều khiển có 3 biểu đồ (lấp đầy theo ngày,
  chuyến theo trạng thái, khối lượng đã giao theo xe) tính bằng hàm thuần `summarizeDashboard` từ chuyến, revision đã duyệt, tiến độ
  giao và trạng thái xe của kho. Ngày không có số để trống, không nối, không điền 0; kỳ không có dữ liệu hiện câu rỗng thay trục trống;
  tỷ lệ chưa tính được hiện "—" kèm lý do. Mỗi KPI một dòng nói nguồn; số lấy từ kết quả mock mang MOCK RESULT. Vẫn không có "so với
  kỳ trước", so sánh thuật toán, hay "kế hoạch vs thực tế".
- "So với kỳ trước" cũng là số bịa khi chưa có kỳ trước: `KpiTile` chỉ còn nhãn, số và một dòng
  ghi chú nói số đến từ đâu.
- Trang tài liệu `/thanh-phan` được dùng số mẫu để trình bày component, nhưng lấy từ dữ liệu seed
  thật (132 kiện của chuyến mẫu), không phải số nghĩ ra.
- **Hình của hộp thoại chạy tối ưu** (`optimization/run-stage`, `RunStage` → `RunTruck`; SVG, không Three.js): thùng xe đúng tỷ lệ lòng thùng của
  chuyến trên nền `--canvas-1`, nhìn nghiêng dọc xe (vách trước bên trái, cửa sau bên phải; `run-truck-shape.ts`). Hộp chạy của máy chủ có **ba
  mức hình**, mức nào có số thì có đúng một câu dưới hình (`serverRun.figure`):
  (0) **chưa có số kiện** (chờ, máy chủ cũ không trả `progress`): thùng rỗng và một dải khối chạy vòng, không dừng ở mức đầy nào;
  (1) **có số kiện**: khối mẫu (`sampleLoad`, thuần) theo `bestPlacedCount / totalPackages`, làm tròn xuống nên không đi trước tiến trình; có
  chiều dài đã dùng thì khối nằm đúng tới vạch đó — luôn kèm câu "Hình minh hoạ theo số kiện đã xếp được", khối không phải kiện thật, tô thang
  azure ("đang chạy"), không dùng màu điểm giao; một lượt không quá 24 phần tử cùng rơi (`drawColumns`: từng khối, nhiều thì từng hàng ngang,
  nhiều nữa thì từng cột);
  (2) **máy chủ gửi cách xếp thật** (`progress.layoutSeq` có số → `GET …/optimization-jobs/{jobId}/best-layout`; máy chủ gửi khi bật công tắc của nó,
  mặc định tắt):
  từng kiện thật màu điểm giao kèm chú giải có số (`real-layout.ts`, `RunRealCargo`), câu "Cách xếp tốt nhất tới lúc này", hay "… trước đó" khi các
  số trên màn đã thuộc cách mới hơn. Vẽ tối đa `REAL_MAX_BOXES` (260) kiện, quá thì nói "Vẽ n / m kiện". Gói có một hàng sai dạng, hay một kiện
  nằm ngoài lòng thùng, là bỏ **cả gói** và về mức 1 — không vẽ thiếu mà không nói. Kiện mới vào trang theo từng nhóm 90 ms đúng lúc nhóm đó
  rơi (`useDropWave`): cả trăm kiện trong một khung hình thì máy chậm đứng hình.
  Hàng rơi — khối mẫu, kiện thật, thẻ cảnh kết — nằm trong nhóm `run-one-layer` (`will-change: contents`): không có nó thì trình duyệt tách
  mỗi kiện đang rơi thành một lớp đồ hoạ. Chấm số của chú giải là SVG (`LegendDot`), không phải `StopDot`: chấm HTML bo tròn bắt trình duyệt dịch
  thêm một shader ngay khung hình hiện kiện thật. **Máy không có card đồ hoạ** (`useRunLight`: vẽ bằng phần mềm hay không dựng được WebGL — hỏi
  lúc màn rảnh, trước khi bấm chạy) thì hộp mang `data-run-light`: mọi chuyển động của hộp đi từng nấc, mười lăm nấc mỗi giây, và số đang đếm,
  kiện rơi, khung trượt cùng đổi ở một nhịp chung của trang (`run-beat.ts`, `run-stage.css`) — ở máy đó mỗi khung hình là một lần bộ xử lý tô lại
  mọi vùng đang đổi. Ở máy đó nhóm `run-one-layer` không gộp lớp (gộp thì mỗi nấc tô lại cả nhóm) và kính của màn nằm dưới hộp tắt trong lúc hộp
  mở; luật tắt kính chọn đúng tên class, không `[class*=…]` — chọn theo thuộc tính class sau `body:has(…)` thì mỗi lần hộp đổi cả trang phải tính
  lại kiểu, ở mọi máy. Từ 768 px hộp chạy không cắt theo góc bo (`md:overflow-visible`, chân hộp tự bo góc) ở mọi máy: cắt thì mỗi khung vẽ lại cả
  hộp qua một mặt riêng. Hình và số giữ nguyên; máy có card không đổi gì khác.
  Thêm chuyển động vào hộp thì thêm bản từng nấc của nó.
  `e2e/optimization-run-smooth.spec.ts` đếm số lớp, số phần tử phải tính lại kiểu và đọc nhịp ở hai loại máy.
  **Thân hộp chạy** (`RunBody`) dựng sau vỏ hộp một nhịp ở lượt vẽ nền: dựng cả hộp trong lượt mở là một tác vụ dài. Chỗ giữ cao đúng bằng
  thân sắp vào — đổi chiều cao thân (`BackendRunProgress`, `MockRunProgress`) thì đo lại chỗ giữ, không thì hộp nhảy. Cảnh kết đi cùng lối
  (`RunBody key="finale"`, `FINALE_HEIGHT`): lượt vẽ đầu chỉ gỡ thân cũ, ba thẻ vào ở lượt nền kế tiếp; nút "Xem các phương án" nhận con trỏ kèm
  `preventScroll` để trình duyệt khỏi tính lại bố cục giữa lượt vẽ.
  Số kiện, phần trăm và chiều dài trên màn luôn của **cùng một cách xếp** (`bestSample`: điểm cuối của `trace`, rồi số của vòng tìm; hai trường
  `best…` rời của máy chủ là hai số lớn nhất độc lập, chỉ dùng khi không có hai nguồn kia) — cách nhiều kiện hơn có thể lấp đầy ít hơn, nên nhãn là
  "Lấp đầy thùng", không "cao nhất". Dưới hình là **đường kết quả** (`RunTrace`): một đại
  lượng — số kiện, đã xếp đủ thì chiều dài — từ `trace` của máy chủ, không có thì từ các lần đọc của phiên; hình `aria-hidden` kèm một câu.
  Kho mẫu (`MockRunProgress`) dùng cùng sân khấu nhưng theo phần việc **đã xét** `checked / workload`: không số lớn, không chiều dài, câu riêng
  (`optimization.running.figure`). Giảm chuyển động thì hình đứng ở mức hiện tại. Cạnh hình là đúng các bước nguồn báo; nguồn nào không có bước
  đó thì không vẽ bước đó.
- **Hộp chạy và So sánh của máy chủ** chỉ hiện số máy chủ trả, của chuyến hoặc của đồng hồ: đồng hồ neo theo `elapsedMs` của job (không có
  thì đếm từ lúc hộp thoại thấy job chạy, không đếm lúc còn chờ), không bao giờ lùi; ảnh cách xếp và thanh tải trục chỉ khi có xe và chỗ xếp
  đủ số — thiếu thì không vẽ gì, không khung rỗng. Thời gian tính từ 1.000 ms viết bằng giây một chữ số lẻ ("60,0 giây" · "60.0 s"), dưới đó
  bằng ms (`computation-time.ts`).
- **Tải trục** (FE-5b-03, D-78) là số tính được: mô hình đòn bẩy thuần
  `axleLoadsOf` (`domain/metrics/axle-load.ts`) trên dữ liệu trục **người dùng khai ở trang xe** (`axles[]`: vị trí, tải rỗng, tải tối
  đa) và trọng tâm hàng — mọi số truy được về đó, và luôn mang **MOCK RESULT** vì là ước lượng của mock. Xe không đủ dữ liệu trục
  (chưa khai, chỉ một trục, các trục trùng vị trí) thì **không có số nào**: ô Tải trục nói vì sao chưa tính, metrics của kết quả không
  có `frontAxleLoadKg` / `rearAxleLoadKg`, và không có kiểm `AXLE_OVERLOAD` (cảnh báo, không chặn Duyệt). Trục minh hoạ mà khung gầm 3D vẽ khi xe không khai trục
  **không** được đưa vào phép tính. Xe mẫu của seed khai hai trục bằng **số theo cỡ xe đã được nhóm xác nhận** (mục 9, `twoAxles` ở `seed-vehicles.ts`); số tải trục trên màn vẫn truy được về các trục đó và vẫn mang MOCK RESULT.

## 7. Quy tắc riêng cho 3D

### Three.js

- Toàn bộ code Three.js nằm trong `src/features/viewer3d`. Không import `three` ở nơi khác. Màn khác cần 3D thì import component từ `viewer3d` (ví dụ `PositionViewer` cho màn kho).
- **Trục và trái phải.** Chỉ `scene/units.ts` đổi trục nghiệp vụ (cm) sang trục cảnh: `three.x = x`, `three.y = z`, `three.z = W − y`, đều nhân 0,01; `W` là bề rộng lòng thùng của xe đang vẽ và là tham số bắt buộc. Đó là phép quay, không soi gương: đứng ở cửa sau nhìn vào, vách trái (`y = 0`) nằm bên trái màn (`three.z = W`), vách phải (`y = W`) ở `three.z = 0`. Tệp khác không tự ghép `y` với `toScene` hay `SCENE_SCALE` (`tests/viewer-axis-handedness.test.ts` quét `viewer3d` và `embed`). Hình nào có trái phải — kể cả SVG dựng từ chỗ xếp thật: ảnh thu nhỏ phương án, hình nhìn từ trên của Đội xe — thì kèm test chiếu.
- Kiện hàng render bằng **InstancedMesh** với `setColorAt`, không tạo mesh riêng từng kiện. Tối đa 3 InstancedMesh cargo: solid, ghost và vỏ viền. Tier low tắt viền chung nhưng giữ viền cảnh báo khi có blocker. Vỏ viền dùng chung cho ba việc, bề dày do hàm thuần `hullPadding` (`scene/cargo-buffers.ts`) quyết: viền tối chung (tắt ở tier low), viền `--warning` của kiện chắn lối dỡ và viền `--restraint-mark` dày gần gấp ba của kiện dễ đổ hoặc dễ trượt lúc "Chạy giả định" (`tone: 'restraint'`) — hai viền sau giữ ở mọi tier và luôn đi kèm chữ. Mapping `instanceId ↔ placementId` nằm trong `scene/instance-layout.ts`, không lấy index của danh sách UI để picking. Chỗ trong lưới đi theo bước xếp rồi theo mã, và mỗi lưới chỉ vẽ tới chỗ cuối còn hiện (`shownCount` → `drawInstances`; lưới rỗng ra khỏi lượt vẽ): `mesh.count` không phải số kiện đang hiện, E2E đếm bằng `visibleCargo`. Cả ba lưới luôn có mặt trong cảnh, kể cả khi chưa có gì để vẽ, để shader của chúng dịch trước khung đầu. Editor và animation dỡ mỗi loại dùng tối đa một proxy tạm; bánh xe dùng instancing riêng, không nhân theo cargo count.
- **Nhóm của xe trong cảnh** (`scene/VehicleFrame`): `vehicle-body` (thùng, cabin, cửa, hàng, vật cản, G — thứ nghiêng và nhún cùng nhau) tách khỏi `vehicle-running-gear` (bánh, mặt nhận bóng), mặt đất và sân dock. Hoạt ảnh mỗi khung hình đi qua **tay cầm** `SceneRig` (`scene/scene-rig.ts`, `SceneCanvas rig`): `body`, `wheels.value` (mét đã lăn), `door.value` (0–1, `null` là spring của cửa tự giữ), `shadows.locked` — giá trị thường, ghi trong `useFrame`, không qua state React; không truyền `rig` thì mọi thứ như cũ.
- Vật cản `vehicle.obstacles` (LM-033) vẽ trong `scene/ObstacleInstances.tsx`: đúng 2 draw call dù 1 hay 20 vật cản (một InstancedMesh thân màu `--obstacle`/`--obstacle-bearing` theo `loadBearing` + một `LineSegments` gộp cạnh), 0 vật cản không vẽ gì, không đổ bóng. `RESERVED_ZONE` có vạch nhìn xuyên bằng thuộc tính instance + `discard` trong shader, không thêm vật liệu trong suốt. Bấm vật cản ở chế độ Xem mở `ObstacleCallout`; chế độ Chỉnh sửa tắt raycast vật cản. `SceneCanvas` kèm danh sách `sr-only` mô tả vật cản; chú giải vật cản nằm dưới chú giải điểm giao. Đo bằng `?debug&packages=N&obstacles=0|1|20` (`benchmark-obstacles.mock.ts`).
- Nền Canvas luôn tối, kể cả khi phần còn lại của app sáng.
- Target chức năng/performance là 1.000 placements với draw calls dưới 100, số mesh/nhãn không tăng tuyến tính theo cargo. Mục tiêu thiết bị thật: desktop hướng tới 60 FPS, tablet 45–60 FPS, phone khoảng ≥30 FPS bằng quality adaptation. Số đo SwiftShader không phải cam kết FPS trên thiết bị thật. **Ngân sách của Planner** với 1.000 kiện, tám điểm giao (`SCENE_BUDGET` ở `e2e/frame-cost.ts`; high · balanced · low): 45 · 35 · 24 draw call, 160.000 · 110.000 · 45.000 tam giác, 22 · 18 · 11 shader khi đứng yên, xoay, phát lại và dỡ hàng; đứng yên không vẽ khung nào, mở xong không dựng thêm shader nào — `e2e/viewer-budget.spec.ts` canh, chỉ thứ đếm được, không mili giây; lúc xe chạy giả định có trần riêng (`e2e/drive-budget.spec.ts`). Thêm `?debug` để đo trước khi thêm hiệu ứng.
- Mọi hiệu ứng nâng cao (post-processing, shadow, AO) phải có cờ tắt được trong `usePerformanceFlags`. Ba tier `high / balanced / low` điều khiển DPR, bóng, viền chung, trang trí, bề mặt cargo và animation; viền kiện đang chọn luôn được giữ. Ngoại lệ của Planner: xe luôn bản đủ và kiện vào thùng từ cửa sau ở mọi tier (mục "Operations"). Runtime bỏ qua idle và mẫu rơi vào 2 giây đầu sau khi cảnh đổi — mở khung, đổi phương án / xe, đổi tier (`SETTLE_MS` của `PerfProbe`: dựng lại hình và biên dịch shader không phải tốc độ thường) —, hạ tier sau 3 mẫu chậm, nâng thử sau 8 mẫu nhanh, cooldown 12 giây. Mẫu (500 ms) **chậm** khi p95 của khoảng giữa hai khung trên 28 ms — trung bình giấu các khung chậm nằm lẫn giữa khung nhanh; mẫu dưới `P95_MIN_FRAMES` (20) khung thì chưa có p95 nên xét trung bình — hoặc khi có từ ba khung giật (trên `LONG_FRAME_MS` 50 ms); **nhanh** khi trung bình dưới 18 ms và không chậm (`scene/frame-stats.ts`, thuần, có test). `high` và `balanced` vẽ kiện bằng cùng một vật liệu và cùng ảnh mặt, chỉ `low` đổi sang Lambert, cả kiện lẫn xe. Ngưỡng là thời gian khung tuyệt đối nên màn 60, 144 hay 165 Hz giữ được tần số quét đều là nhanh (tần số quét không đổi ngưỡng; bậc DPR giữ nguyên — đo 27/11/2026 trên RTX 3060 144 Hz, mọi thao tác chạy đúng tần số quét). Tab ẩn thì `PerfProbe` không gửi mẫu nào, bỏ mẫu đang tích và không tính khoảng hở tới khung trước; tab hiện lại là một quãng `SETTLE_MS` mới. Mẫu nhanh chỉ có khi cảnh chuyển động nên tier dễ kẹt ở low: cảnh **nghỉ liên tục** `QUALITY_REST_RETRY_MS` (4 giây; `PerfProbe` gửi nhịp nghỉ `onRest` mỗi 500 ms khi không có gì mới) và đã qua cooldown thì `quality-policy` **nâng thử** một bậc. Lên bậc lúc chuyển động (8 mẫu nhanh) cũng là một lần thử như vậy — không thì máy nhanh ở bậc dưới mà chậm ở bậc trên (vsync 60 Hz: 16,7 ↔ 33,3 ms) đứng chậm cả cooldown ở bậc trên rồi lại lên, lặp mãi suốt một lần phát lại dài (mô phỏng 180 giây: 87 giây ở 30 FPS). Lần thử nào gặp 3 mẫu chậm thì hạ lại ngay (không chờ cooldown) và tính một lần thử hỏng, mỗi bậc tối đa `QUALITY_MAX_FAILED_TRIALS` (2) lần hỏng mỗi phiên rồi thôi lên bậc đó, theo lối nào cũng vậy; qua 8 mẫu không chậm thì lần thử coi như đứng được, và chỉ khi đó quãng nghỉ dài kế tiếp mới thử bậc trên nữa (nghỉ lâu không leo liền hai bậc). Đổi tier không canh lại camera. Debug quality override khóa tier để đo lặp lại, không thử nâng.
- **Bóng đổ theo yêu cầu** (tier high, `scene/ShadowOnDemand` trong `SceneLighting`): `gl.shadowMap.autoUpdate = false`, shadow map chỉ vẽ lại ở khung có vật đổ bóng đổi — chữ ký thuần `scene/shadow-signature.ts` (có test) của mọi vật `castShadow` đang hiện: danh tính, `layers`, `matrixWorld`, hình học (danh tính, `drawRange`, phiên bản attribute), vật liệu, `count` và phiên bản `instanceMatrix` của InstancedMesh, cộng đèn đổ bóng và khung camera bóng. Hỏi chữ ký trong `scene.onBeforeRender` — sau `updateMatrixWorld`, trước lượt bóng của cùng lần vẽ — nên khung có lượt bóng thì bóng khớp vật của chính khung đó. Vật đổi chỗ ở mọi khung (kiện đang vào thùng) thì vẽ lại **tối đa 12 lần một giây** (`scene/shadow-throttle.ts`, thuần, có test): lần đổi trong quãng chờ được ghi nợ và một hẹn giờ duy nhất xin khung kế khi hết quãng, nên bóng có thể chậm tới 83 ms lúc đang chuyển động, khung dừng luôn đúng; `locked` giữ bản đồ bóng đang có (huỷ hẹn, nhớ nợ), mở khoá thì trả nợ — mở khoá không tự xin khung, nơi mở khoá phải `invalidate`. Lúc khoá mà thân xe nghiêng, nhún (`rig.body`) thì ma trận bóng đi theo thân xe (`scene/shadow-follow.ts`, thuần, có test): bóng dính vào thùng và hàng, không thêm lượt vẽ nào. Lượt bóng chạy dưới **số khung riêng** (`info.render.frame` + 0,5): three chỉ đẩy dữ liệu của một vật lên card một lần cho mỗi số khung và tăng số đó ngay trước lượt bóng, không tách thì khung kế không có lượt bóng vẽ ma trận, màu kiện cũ. Xoay camera, rê chuột, đổi DPR không vẽ lại bóng (đèn đứng yên). Màu instance không vào chữ ký. Vật mới đổ bóng (`castShadow`) phải là mesh / line / points hay đèn có `shadow` thì chữ ký tự thấy; thứ khác đổi bóng mà không đổi những gì kể trên thì đặt `gl.shadowMap.needsUpdate = true`. Khung vẽ đầu tiên chỉ xoá bản đồ bóng thành bản đồ trống, không vẽ vật nào vào đó — thiếu bản đồ thì three gắn vào sampler bóng một texture không so chiều sâu và trình duyệt bỏ mọi lệnh vẽ vật có bóng của khung —, khung kế mới vẽ bóng. Gỡ (tier không bóng) thì trả `autoUpdate = true`. `e2e/viewer-shadow-demand.spec.ts`.
- **Dịch shader trước khung đầu** (`scene/ShaderWarmup.tsx`; `AfterWarmup` bọc camera trong `SceneCanvas`, mọi màn 3D): mở cảnh thì `gl.compileAsync` dịch mọi shader ở nhịp `useFrame` đầu tiên — lúc đó ảnh phản chiếu, màu từng kiện và số đèn đã vào cảnh nên khoá shader đúng bằng khoá của lần vẽ — và **không vẽ gì** tới khi dịch xong, hỏng hay quá `SHADER_WARMUP_TIMEOUT_MS` (1,5 giây): vẽ giữa chừng là bắt trình duyệt đứng chờ dịch xong. Dịch xong còn chờ **card rảnh** (`whenGpuSettled`, `scene/gpu-settled.ts`: `fenceSync` hỏi bằng hẹn giờ, không chặn luồng chính, trong cùng hạn 1,5 giây) — lần đầu mở app card còn đang vẽ giao diện của trang, lệnh WebGL gửi lúc đó đứng chờ theo; máy vẽ bằng bộ xử lý (`usesSoftwareRenderer`) không chờ bước này. Quyền vẽ giữ bằng một `useFrame` ưu tiên 1; `isRenderHeld` (`scene/render-hold.ts`) cho `PerfProbe`, `RestDpr`, `FirstFrame` biết khung đang giữ chưa phải khung đã vẽ. Camera chỉ gắn khi đã dịch xong, nên khung đầu đúng góc nhìn và chuyển động mở màn không chạy sau khung trống; `ViewerSkeleton` phủ khung 3D của Planner tới khung đầu tiên. **Mở xong thì không shader nào dịch thêm**: three huỷ chương trình khi vật liệu cuối cùng dùng nó mất đi, nên vật chỉ hiện ở vài bước phải đứng ẩn trong cảnh (`WarmupMaterials`, không lệnh vẽ nào; Planner và tài xế) hoặc dùng chung chương trình với vật luôn có mặt. Mọi `Line` / `Edges` của drei ghép `LINE_PROGRAM` (`scene/line-program.ts`; thiếu nó thì đường trong suốt dịch hai lần), trừ đường nét đứt. Trần số shader lúc nghỉ là 22 · 18 · 10 (high · balanced · low; van ở low thêm một), phương án có vùng điểm giao thêm một; vào Chỉnh sửa dịch thêm shader của khối chỉ dẫn (một, low hai). Thêm vật liệu vào cảnh thì chạy lại `e2e/viewer-shader-warmup.spec.ts`.
- **Tải khung 3D sớm** (`load-plan-viewer-chunk.ts`, `viewer-page-chunk.ts`): khung 3D dùng chung cho hai loại phiên Planner; lõi Three.js là gói riêng `three-core` (`vite.config.ts`: đổi mã của mình thì trình duyệt không tải lại Three.js, và Web Worker không bao giờ mang nó); `ViewerPage` gọi tải ngay lúc module của nó chạy (song song với phương án, không chờ đọc xong), Chi tiết chuyến, hai màn So sánh và Thiết lập tối ưu tải sẵn lúc rảnh (`usePreloadPlanner`: cả gói của màn lẫn khung 3D, 1,5 giây sau khi màn mở rồi `requestIdleCallback`). Hẹn việc nền chỉ qua `lib/when-idle.ts`: `whenSettled` cho việc của màn vừa mở (1,5 giây rồi rảnh), `whenIdle` là rảnh thì làm ngay. Màn Thiết lập tối ưu còn tải sẵn gói của **hộp chạy** (`run-dialog-chunk.ts`, `useRunDialog`: gói chưa về hay tải hỏng thì dải "Đang chạy" nói thay, không màn lỗi) rồi gói của màn So sánh, trước Planner (`PreloadNextScreens`, `comparison-page-chunk.ts`); So sánh chỉ tải gói hộp chạy khi người dùng bấm "Chạy lại tối ưu". Hộp chạy đang mở thì **không** tải gói So sánh và Planner: nạp gói So sánh giữ luồng chính khoảng 20 ms, gói 3D 40–110 ms, giữa lúc hình đang chuyển động. Bật tiết kiệm dữ liệu (`lib/saves-data.ts`) thì không nơi nào tải trước; không có WebGL thì không tải. Màn Planner và khung 3D nạp bằng **state** (`useChunk` ở `lib/useChunk.ts`), không `lazy` + `Suspense`: React giữ lần lộ nội dung của `Suspense` tới đủ 300 ms sau khi hiện phần chờ, nên gói đã về mà màn vẫn đứng ở vòng quay.
- **Giao diện quanh khung 3D hiện sau cảnh** (`PlannerShell`; chỉ lần mở Planner đầu tiên từ lúc tải trang): khung xương hiện ngay; đầu trang, nút và thanh phát chờ tới lúc cảnh đã giao shader cho trình duyệt dịch (`onShadersSent` của `SceneCanvas`), không quá `CHROME_HOLD_LIMIT_MS` (400 ms). Trình duyệt vẽ giao diện và chạy lệnh WebGL trong cùng một tiến trình: vẽ giao diện trước thì lệnh mở ngữ cảnh và lệnh dịch shader đứng chờ sau nó, khung đầu chậm khoảng 200 ms (đo 23/12/2026). Trình duyệt không có WebGL và những lần mở sau thì hiện ngay. **Số tham chiếu lần mở đầu** (bấm mở → khung hình đầu; 1.000 kiện, RTX 3060 Laptop, 1.600 × 900 @ 1,5, sáu lần mỗi tier, đo 26/12/2026; high · balanced · low): 745 · 720 · 641 ms, luồng chính bận 205 · 192 · 165 ms, tác vụ dài nhất khoảng 105 ms. Lần đầu vào Chỉnh sửa còn một khung 85–133 ms, những lần sau 48–61 ms; xoay, phát, kéo kiện, bấm nút dời / xoay và hoàn tác không khung nào quá 50 ms. Đây là số đo để so lần sau, không phải ngưỡng test hay cam kết trên máy khác.
- **Máy vẽ bằng phần mềm** (`software-renderer.ts`: SwiftShader, llvmpipe, Microsoft Basic Render…) bắt đầu ở tier low thay vì đợi ba mẫu chậm mới hạ; **card tích hợp** (`usesIntegratedGpu`: Intel HD / UHD / Iris, Radeon Graphics, Vega số nhỏ, Mali, Adreno — tên đọc từ đúng loại ngữ cảnh khung 3D xin) không bắt đầu ở high mà ở balanced, đủ nhanh thì `quality-policy` nâng thử như thường, tên lạ giữ luật số nhân và bộ nhớ; CI cũng rơi vào ca này nên spec cần tier khác phải ghi `quality=`.
- Animation trong Canvas dùng `@react-spring/three`. Đường đi của chuyển động là hàm thuần có test (`scene/easing.ts`, `door-swing.ts`, `opening-shot.ts`, `cargo-entry.ts`, `operations/unload-path.ts`): tăng tốc rồi hãm như vật có khối lượng, không nảy. Animation ngoài Canvas dùng CSS (transition, keyframes theo token `--dur-*`,
  `--ease-*`); chỉ thêm thư viện animation 2D khi CSS không làm được.
- Panel điều khiển nổi trên Canvas là React thường đặt đè bằng CSS, không dùng `<Html>` của drei trừ khi cần neo theo vật thể 3D. Lớp phủ phải `pointer-events-none`, chỉ bật lại trên đúng nhóm nút, nếu không nó nuốt thao tác kéo xoay. Nội dung `<Html>` của drei chạy ở **một React root riêng, không có context của app**: gọi `useT` / `useFormat` (hay component dùng chúng, như `StopMark`) bên trong là lỗi "useT phải nằm trong `<I18nProvider>`" lúc chạy — test DOM không thấy vì jsdom không dựng Canvas. Tính chữ và số ở component ngoài rồi truyền vào (`RearDoorCue`). Vật liệu trong suốt `DoubleSide` của three vẽ **hai lượt** (hai draw call): mặt phẳng phủ sàn đặt `forceSinglePass`.
- Canvas phải có `touch-action: none` (đã đặt toàn cục trong `index.css`). Thiếu nó thì trên máy tính bảng kéo ngón tay sẽ cuộn trang thay vì xoay mô hình — lỗi chỉ lộ khi chạm tay, dùng chuột không thấy.
- Ba lưu ý về camera: `fitToBox` của camera-controls **xoay camera** về nhìn thẳng mặt gần nhất nên làm mất góc chéo — dùng phép chiếu các góc bao theo preset và tỉ lệ khung; bounding sphere theo chiều dài làm góc cửa sau trên phone quá nhỏ. Resize panel giữ góc người dùng đang xoay. Vách thùng dùng mặt đơn pháp tuyến hướng vào trong để vách gần camera tự biến mất. Thùng là ba lớp, mỗi lớp một draw call ở mọi tier và mọi kiểu thân (`scene/TruckBody`; hình học thuần `container-structure.ts`, `truck-body-shells.ts`, `truck-body-exterior.ts`): vỏ trong (sàn + ba vách mặt đơn, gân, trụ góc, ray chằng hàng và ván sàn tô bằng màu đỉnh — biến mất cùng vách gần; tier low là mỗi mặt một ô), mảnh đặc ngoài lòng thùng (gờ, ngưỡng cửa; `decoration` thêm trụ góc trước, xà và đà nóc mảnh — không nóc đặc, không mặt trong suốt lớn) và 12 cạnh lòng thùng (`LineSegments`); không chi tiết nào nhô vào lòng thùng. `PCFSoftShadowMap` đã bị gỡ khỏi three r186, dùng `shadows="percentage"`.
- **Khung nhìn của Planner** (`scene/planner-frame.ts`, `operations/hud-insets.ts` — thuần, có test; `useHudInsets.ts` đo): camera canh theo các điểm hình thật sự chạm tới (thùng, cabin, cửa đang mở) và nằm giữa phần khung **còn trống** — trừ thẻ điểm giao bên trái (`data-hud-stops`), cột nổi bên phải (`data-scene-inspector`, hoặc hộp Chi tiết đang mở `data-inspector-box`) và hàng nút góc dưới (`data-hud-corner`). Mảng nào chiếm quá `MAX_INSET_SHARE` (40 %) bề ngang thì bỏ qua (điện thoại), khung ẩn (`display: none`) không tính. Khung nổi đổi cỡ hay mở ra **không** tự dời camera; camera chỉ canh lại khi đổi góc nhìn, xe, kiểu thân hay bấm "Xem toàn xe". Đặt thêm khung nổi che cảnh thì gắn một trong các dấu trên cho nó. **Nhãn neo trên kiện không đè lên HUD** (`operations/HudKeepOut.tsx`, phần tính `callout-keep-out.ts` thuần, có test): hộp của mọi khối nổi trong `[data-planner-stage]` (các dấu trên, cùng `data-hud-package-bar` và khối của chạy xe) là vùng cấm khi chọn chỗ đặt nhãn; đo bằng `ResizeObserver`, không đọc bố cục mỗi khung hình. `e2e/planner-callout-hud.spec.ts` canh ở 1.366 × 768 và 1.440 × 900.
- **Môi trường phản chiếu của xe** (`scene/VehicleEnvironment`, hình học thuần `vehicle-environment.ts`): bản đồ phản chiếu nhỏ **làm sẵn** thành tệp `src/assets/studio/vehicle-studio.bin` (khoảng 95 KB nén; đọc và ghi ở `vehicle-environment-map.ts`, thuần) — dựng nó lúc mở màn là bốn shader PMREM, một quãng đứng khoảng nửa giây trên card thật. Khung đầu dùng ảnh giữ chỗ **cùng cỡ, cùng kiểu**, một màu bằng ánh sáng trung bình; tệp về thì điền vào chính ảnh đó và vẽ thêm một khung, nên không shader nào dịch lại; tải hỏng thì giữ ảnh giữ chỗ (`e2e/viewer-shader-warmup.spec.ts`). Đầu tệp có chữ ký của hình khối, cường độ và **giá trị token** của studio: đổi một trong các thứ đó thì `tests/viewer-vehicle-environment-map.test.ts` đỏ tới khi chụp lại bằng `STUDIO_MAP_WRITE=1` với `e2e/vehicle-studio-map.spec.ts` (spec đó cũng so tệp với bản chụp mới). Chỉ có ở Planner — `LoadPlanViewer` là nơi duy nhất import tệp và truyền `environmentUrl`, nên gói nhúng và màn khác không mang nó — và khi cờ `environment` bật (chỉ tier high: ở balanced nó làm khung hình đắt thêm hơn 40 % khi vẽ bằng phần mềm), và **chỉ gắn vào vật liệu của xe** qua `vehicle-env-context` — không đặt `scene.environment`, không gắn vào kiện: màu điểm giao trên kiện phải giữ đúng token. Cùng lý do, Canvas giữ `flat`, không tone mapping. Không thêm draw call.
- **Đổi cỡ lòng thùng** (Planner, kho, tài xế, form xe — không phải khung 3D trang giới thiệu): `scene/VehicleFrame` bọc cảnh; kích thước lòng thùng đổi khi màn đã vẽ (đổi xe, gõ số ở form xe) thì riêng thùng (`Container`) co giãn từ cỡ cũ sang cỡ mới trong 500 ms (decelerate) bằng scale + dời tâm, ghi thẳng vào ma trận qua spring rồi `invalidate` — không dựng lại hình học mỗi khung, không thêm draw call, kết thúc đúng scale 1. Cabin, bánh, sàn, kiện, vật cản, dải vùng, đường kích thước và nhãn DOM nhảy ngay sang hình mới (kể cả khi đổi sang xe khác hạng) và đi theo phần dời tâm. Lần vẽ đầu, giảm chuyển động, tier không có animation, hoặc cỡ đổi quá 5 lần thì nhảy thẳng (hàm thuần `scene/vehicle-resize.ts`).
- **"Xoay một vòng"** (chỉ Planner): nút kính ở hàng góc dưới phải khung 3D (`spin` của `SceneHud`, trước "Chi tiết / Hiển thị"; dưới 1.280 px chỉ icon 56 px, từ 1.280 px có chữ khi hàng đủ chỗ), `aria-pressed`, tên "Xoay một vòng" / "Dừng xoay". Camera quay đúng 360° quanh tâm nhìn hiện tại trong 9 giây (`scene/orbit-spin.ts`, `useOrbitSpin`: `controls.rotate` mỗi khung, bước thời gian kẹp 0,25 s, chỉ `invalidate` khi đang quay) rồi dừng đúng tư thế ban đầu; không lặp. Dừng khi người dùng tự điều khiển camera, bấm lại, Esc, đổi góc nhìn hoặc vào Chỉnh sửa. Quay không tính là người dùng điều khiển (không tạm dừng Theo bước) và không thoát tập trung kiện. Giảm chuyển động và chế độ Chỉnh sửa: không có nút.

### Foundation engine

- Planner đọc revision của chuyến (LM-030) qua `viewer-api.ts` → `usePlanSourceQuery` → `adaptResult → ViewerSceneModel` (cm, snapshot bất biến):
  revision đã duyệt mới nhất, hoặc `?revision=<jobId>`. `ScenePlacement` ghép `PackagePlacement` với kiện gốc (`packageId`, tên, điểm giao,
  `fragilityLevel`); `step = loadingOrder`. Kết hợp `ViewerDraft` theo ID để sinh effective placements; chỉ commit `{ position?, orientation?,
  pinned? }`, vị trí draft là cm. Header hiện **MOCK RESULT** khi `isMockResult`. Chế độ màu thứ hai là **theo kiện gốc** (`packageId`) vì contract
  không có đơn hàng. **Loại hàng, dễ vỡ, giữ thẳng đứng, bao bì** của kiện (`handlingClass`, `fragile`, `keepUpright`, `packaging`) vào cảnh qua
  một chỗ duy nhất `sceneTraitsOf` (`scene-traits.ts`) ở cả ba bộ nối — kho mẫu, phương án máy chủ (Planner, kho, tài xế), kiện lẻ —: nguồn không
  nói thì trường vắng, không ghi cứng, không đoán. Chỉ để vẽ và để đọc, không vào ràng buộc nào.
- **Kho** (`/kho`, LM-086, FE-6-01 → FE-6-05): danh sách chuyến chia **nhóm theo trạng thái và dòng phụ** (`WAREHOUSE_STAGES`): Đang xếp hàng (tiến
  độ) · Chờ soạn (Đã lập kế hoạch, bản duyệt còn hiệu lực) · Xếp xong — chờ xuất phát (kho không ghi số seal: bỏ theo quyết định của chủ sản phẩm 19/11/2026) · Chờ điều
  phối tối ưu lại (bản duyệt lỗi thời, không có nút); nút chính của màn là chuyến đang xếp dở, không thì chuyến chờ soạn sớm nhất.
  Tiêu đề nhóm đã nói trạng thái nên thẻ chuyến không có `StatusBadge`; chip chỉ cho thiếu kiện và xác nhận tay chờ duyệt, tiến độ là thanh kèm "x / y".
  `/kho?chuyen=<mã>` là phiên của chuyến theo bản duyệt chốt lúc `startLoading` — bước Soạn hàng rồi bước Xếp, tiến độ ghi vào kho qua các hàm
  đối chiếu (mục 9), mở lại tiếp tục ở kiện chưa ghi đầu tiên; bản duyệt lỗi thời **không** vào phiên (chờ điều phối duyệt lại). Scene cm đưa cho
  `PositionViewer`; kiện hỏng bị bỏ lại kho (`leftOutIds`) vẽ như kiện đã gỡ (`unloadedIds` của `deriveSceneSemantics`), như khung 3D tài xế.
- **Tài xế** (`/tai-xe` "Chuyến của tôi", LM-087, FE-6-01; chỉ chuyến có `driverId` là mình, chỉ vai trò có `driver.operate`): nhóm theo trạng thái
  (`MY_TRIP_GROUPS`): Đang vận chuyển · Xếp xong — chờ xuất phát · Kho đang soạn / xếp (chỉ xem: nút phụ "Xem trước" mở màn điểm giao ở chế độ chỉ
  xem) · Đã giao gần đây (5 chuyến); chuyến còn Đã lập kế hoạch và chuyến đã huỷ không hiện. `/tai-xe/diem-giao?chuyen=` đọc qua `driver-api.ts` →
  `adaptResult`, phương án là bản kho chốt lúc bắt đầu soạn hàng (kho chưa xếp xong thì chỉ xem). Chuyến còn lập kế hoạch không xem trước phương
  án nào (phương án còn đổi): màn nói kho chưa soạn hàng, hoặc "Chuyến tạm dừng" kèm lý do khi chuyến đang xếp vừa quay về (`Trip.replan`, tới khi
  kho soạn lại hàng). Kiện hỏng bị bỏ lại kho không nằm trong danh sách dỡ và
  mô phỏng; xuất phát, đã đến, dỡ, sự cố, hoàn tất điểm ghi vào kho (FE-6-06). Thẻ liên hệ của điểm có giờ đến và hạn giao (`StopEta`, hàm
  thuần `stop-timing.ts`): chưa đến là giờ đến dự kiến kèm nguồn, mức hạn bằng chữ và MOCK RESULT — Đang vận chuyển thì tính từ vị trí xe
  (`fetchDriverTripMonitoring` → `useDriverTripMonitoringQuery`, đọc lại theo `refreshMs`), không thì theo `Trip.routePlan`; đã đến là giờ đến
  thật và "Đến kịp hạn" / "Đến trễ hạn" (cùng phép so của báo cáo chuyến); chuyến không có tuyến (thứ tự đã chốt mà chưa tính được giờ đến) thì không có giờ đến dự kiến, giờ đã đến thật và hạn giao vẫn hiện. Danh sách điểm của
  thẻ "Chuyến của tôi" (`MyTripStops`) theo cùng luật (`stopListTimings` gọi `stopTiming`
  cho từng điểm; chữ, chip và dòng nguồn dùng chung ở `StopTimingParts`): điểm chưa hoàn tất có dòng "Dự kiến HH:mm" hoặc "Đã đến HH:mm" dưới tên,
  mức hạn bằng chữ chỉ khi điểm có hạn; điểm đã hoàn tất giữ dấu xong, không giờ; cả danh sách một dòng nguồn kèm MOCK RESULT; chuyến không có
  tuyến thì không điểm nào có giờ dự kiến, điểm đã đến vẫn giữ giờ đến thật. Chỉ chuyến Đang vận chuyển đã có tuyến bật nhịp đọc lại vị trí xe, qua cùng hook đó.
  Danh sách kiện của điểm giao (`DeliveryItemList`, chia nhóm thuần ở `delivery-groups.ts`): kiện có sự cố, hoàn trả, xác nhận tay chờ duyệt hay bị từ
  chối luôn hiện riêng ở đầu; kiện chưa dỡ giống nhau gộp một dòng "40 × tên" mở ra mới thấy mã; kiện đã dỡ thu gọn. Gộp chỉ là cách bày, không đổi thứ tự dỡ.
- Kích thước placement **đã áp orientation**. Xoay luôn áp mã đích lên kích thước danh nghĩa `baseDimensionsById` (lấy từ `CargoPackage`), không đảo ngược kích thước đã xoay (`orientedSize` trong `scene-input.ts`). Xoay giữ nguyên góc vị trí của kiện.
- Cả ba vai trò dùng chung `SceneCanvas` với `frameloop="demand"`. CameraControls tự invalidate khi chuyển động; mọi thay đổi buffer imperative phải gọi invalidate. Spring chỉ ghi ma trận/proxy kiện đang chạy, không đưa state từng frame qua React.
- **Ranh giới vẽ lại của Planner** (độ mượt): bước phát lại và chọn kiện chỉ vẽ lại cảnh, thanh tiến trình và phần đọc bước hiện tại.
  Phần tử `<Canvas>` của `SceneCanvas` giữ nguyên (`useMemo` theo thiết lập khung: `canvasKey`, chất lượng, DPR, bóng, camera); cây cảnh
  đi vào root R3F qua `scene/SceneChannel.tsx` (`createSceneChannel` + `SceneChannelContent`, state thường — không
  `useSyncExternalStore` — để cập nhật theo độ ưu tiên sự kiện của R3F), vì R3F v9 cấu hình lại root và gọi `setSize` mỗi lần `<Canvas>`
  vẽ lại: store đổi, mọi `useThree` vẽ lại và cảnh vẽ thêm một khung. Phần tĩnh của cảnh (thùng, nền, cabin, vật cản, dấu cửa,
  camera) dựng một lần bằng `useMemo` (`useSceneParts`; thiết lập khung ở `scene/canvas-options.ts`). Chrome của Planner (`ViewerHeader`, `PlannerNotices`, `WorkspaceToolbar`, `PlannerActions`,
  `VehicleCard`, `SelectedPackagePanel`, `Timeline`…) bọc `memo` và nhận props hẹp, callback ổn định (`usePlannerSessionControls`,
  phần tử dựng sẵn bằng `useMemo`); `CargoFeedback` giữ khoá theo vai trò, spring chạy lại theo `placement.id`. Repo không có React
  Compiler: thêm prop cho các component này thì giữ tham chiếu ổn định. Phím tắt phát lại (Space, ←, →, Home) và bấm chọn kiện trên khung ở
  chế độ Xem chạy trong `startTransition`: lượt xử lý sự kiện chỉ ghi state, phần vẽ sang tác vụ sau — test đọc kiện vừa chọn bằng
  `expect.poll`. Chế độ Chỉnh sửa chọn ngay (tay kéo phải có trước cú kéo kế tiếp); bộ hẹn giờ phát lại không dùng transition.
  `e2e/viewer-editor-renders.spec.ts` canh: một bước phát lại không vẽ lại chrome hay `CanvasImpl`, cỡ khung trong store R3F giữ nguyên; đoạn đường
  thẳng của chạy giả định không vẽ lại component nào.
- `frustumCulled={false}` không loại bỏ nhu cầu bounds của **raycast**. Cargo dùng sphere bao toàn bộ effective geometry và quãng animation, cập nhật khi geometry đổi. Không tính lại `computeBoundingSphere()` trong animation/step/slice path; cập nhật màu không ghi lại ma trận.
- **Dò vật dưới con trỏ khi rê** (`scene/pointer-events.ts`, lớp `events` của `SceneCanvas`: đúng lớp mặc định của R3F, chỉ `pointermove` đi qua cổng): R3F dò mọi vật có handler rê (hai InstancedMesh 1.000 kiện) trước khi handler kịp bỏ qua, nên `pointermove` khi đang giữ nút (kéo xoay camera, kéo bằng ngón tay) **không dò**, và dò tối đa một lần mỗi khung — lần đầu trong khung dò ngay, các lần sau chỉ giữ lần mới nhất cho khung kế; nhấn nút, con trỏ rời khung hay huỷ thì bỏ lần đang chờ. Bấm chọn, nhấn đúp, chạm và kéo kiện của editor (sự kiện gốc) không đi qua cổng.
- Dữ liệu đo riêng trong `features/viewer3d/benchmark.mock.ts` (`createBenchmarkInput`: request + result đúng contract Spec, cm; tài xế dùng `createBenchmarkInput`; ở Planner fixture là gói riêng `BenchmarkSession.tsx`, chỉ tải khi URL có `packages`, đọc URL ở `benchmark-url.ts`): `?debug&packages=132|300|500|1000`, có thể thêm `&quality=high|balanced|low`. Thêm `&stops=1|4|8` thì fixture có chừng đó điểm giao, để đo rằng draw call không tăng theo số điểm giao (`e2e/viewer-stops.spec.ts`); không có `stops` thì 4 điểm. Không đổi mock nghiệp vụ và không kích hoạt benchmark khi thiếu `debug`. Đây là fixture renderer có khe hở, không phải phương án đã xác nhận ổn định chất xếp.
- Debug chỉ quan sát: FPS khi scene chuyển động, draw calls, tam giác, số kiện, DPR và tier. Draw call và tam giác là chi phí của khung **kể cả lượt bóng**: khung dùng lại shadow map cũ vẫn cộng lượt bóng gần nhất (`shadowPassOf` của `ShadowOnDemand`), nên số không nhảy giữa khung có và không có lượt bóng và vẫn là khung đắt nhất cho trần 100; số lần vẽ lại bóng thật ở `data-shadow-passes`. Khi nghỉ hiển thị trạng thái nghỉ; không tự invalidate để đo FPS. "Nghỉ" (LM-101) là **demand loop đã dừng** — frame cuối không xin frame tiếp — rồi lặng 250 ms (`scene/perf-idle.ts`), không phải "lâu rồi chưa vẽ": máy yếu vẽ 2–3 FPS thì frame nào cũng cách nhau hơn 250 ms, lấy khoảng lặng làm chuẩn sẽ báo nghỉ giữa lúc scene đang chạy, giấu mất FPS và làm `quality-policy` (bỏ qua mẫu nghỉ) không bao giờ hạ tier trên đúng máy cần hạ. Chưa nâng mục tiêu FPS trên thiết bị thật chỉ dựa vào số đo Chromium phần mềm.
- **Xe có ở mọi tier** (`vehicleDetail` của `PerformanceFlags`): `decoration` chỉ còn lo chi tiết phụ (thước sàn, bản lề cửa, bề mặt kiện, cảnh trang trí trang giới thiệu); `SceneCanvas decoration` (mặc định có; kho, tài xế tắt) quyết có xe hay không và camera luôn canh theo đúng giá trị đó, không theo tier. Low vẽ xe bản gọn (`TruckCab detail="simple"`: thân cabin, kính, bánh trơn instanced, gầm thùng + khung sườn + cản gộp một draw — `truckSimpleDetails`, `truckWheelSimple`), cùng 4 draw call như bản đủ nhưng chỉ khoảng 600–3.100 tam giác; bản gọn cũng theo hạng xe (cỡ cabin, cỡ bánh, chiều cao sàn). Trang giới thiệu truyền `decoration={flags.decoration}` để giữ khối xe giản lược riêng của nó (`TruckStandIn`) ở low. **Planner luôn vẽ xe bản đủ**: `LoadPlanViewer` truyền `vehicleDetail="full"` (prop ghi đè `flags.vehicleDetail` của `SceneCanvas`), nên cabin và khung gầm không nhảy sang bản gọn giữa lúc phát khi `quality-policy` hạ tier; tier vẫn đổi DPR, bóng, viền, `decoration` và vật liệu như cũ. Form xe, kho, tài xế, trang giới thiệu không truyền prop đó — theo tier.
- **DPR theo trạng thái cảnh** (`scene/rest-dpr.ts` thuần, `scene/RestDpr.tsx`): chuyển động vẽ ở DPR của tier; demand loop dừng 250 ms (cùng nghĩa "nghỉ" của `perf-idle`) thì `setDpr` vẽ lại **một** khung nét ở `restDprOf` = max(DPR tier, min(DPR thiết bị, `REST_DPR_MAX` 1,5)) — chỉ low (0,5) thật sự đổi. Chỉ chuỗi khung liên tục (khung xin khung kế) đưa về DPR của tier; khung lẻ (bấm chọn, chính khung nét) không, nên khung nét không tự kích hoạt lại. **Trần điểm ảnh** (`pixel-budget.ts` thuần, `maxPixels` của `PerformanceFlags`: high 4 triệu, balanced 2,5 triệu, low 0,6 triệu): cả hai mức bị hạ cho vừa trần theo cỡ khung đang có (`cappedDpr`, không dưới 0,5), nên màn 4K hay cửa sổ rộng không tốn gấp mấy lần máy tính xách tay; khung nét lúc nghỉ được tới 2,5 triệu điểm (`REST_MAX_PIXELS`) kể cả ở low, còn high và balanced thì nghỉ và chuyển động cùng một mức để bộ đệm không bị dựng lại mỗi lần cảnh dừng. Canvas `configure` đặt lại DPR của tier mỗi lần nơi gọi vẽ lại, khung cũng đổi cỡ được: `RestDpr` đặt lại đúng mức trong cùng lượt. `PerfProbe` không tính khoảng khung qua lần đổi DPR vào FPS (dựng lại bộ đệm). Kích thước CSS không đổi nên picking và nhãn DOM giữ chỗ. Overlay debug hiện DPR đang dùng; `?debug&quality=low` vẫn đổi DPR như vậy. `e2e/viewer-low-quality.spec.ts`.
- Low tier dùng DPR 0,5 lúc chuyển động và vật liệu cargo Lambert sau phép đo kéo camera 1.000 kiện trên SwiftShader; giữ nguyên picking và nhãn HTML. Xe ở low cũng Lambert (`flags.matteVehicle` → `VehicleMatteContext`): mọi mảnh xe đặc màu theo đỉnh vẽ bằng `VehiclePaint`, kính và vỏ mờ bằng `RimMaterial` — không đặt `meshStandardMaterial` thẳng lên xe — nên thân xe dùng chung shader với sân bãi; phần ánh kim bị bỏ được trừ vào màu (`matteShade`). Balanced/high giữ Standard. Phần 3D mềm hơn là trade-off có chủ ý để ưu tiên tương tác. Không suy diễn kết quả này thành cam kết FPS trên mọi thiết bị hoặc mọi tier.

### Manual editor

- Planner có chế độ Xem/Chỉnh sửa. Giao diện và tay kéo của Chỉnh sửa là gói tải lười (`editor/editor-kit.ts` là cửa duy nhất; phần trong gói Planner chỉ vẽ qua `EditorSlots`, `EditorSceneSlot`): tải sẵn lúc rảnh khi phương án chỉnh được, bấm sớm hơn thì chờ gói về rồi mới đổi chế độ (`useEditorMode`). Chỉ kiện đang chọn dùng một proxy mesh; instance tương ứng được ẩn theo ID. Lưới sàn và chỉ dẫn trục có số draw call cố định.
- Kéo dùng pointer capture, ref và cập nhật Three imperative; chỉ commit một lệnh khi thả hợp lệ. Mỗi khung hình chỉ lần di chuyển mới nhất
  được hút, kiểm và vẽ (`requestAnimationFrame` trong `EditorProxy`); thả tay xử lý ngay lần còn chờ rồi mới commit. Trong gesture tạm ngưng camera và raycast instances, khôi phục khi thả/hủy/unmount; camera còn đang lướt (vừa đổi góc nhìn) thì đứng lại ngay tại chỗ lúc nắm (`holdCamera`) — `controls.enabled = false` chỉ chặn tay người dùng, không dừng quãng lướt. Vào Chỉnh sửa thì quãng lướt đang chạy (canh khung lúc mở màn, đổi góc nhìn) tới đích ngay (`EditorCameraSettle`), để kiện và ba mũi tên không trôi dưới con trỏ. Không đưa pointer position qua React mỗi frame.
- Snapping dùng cm trong `viewer3d/editor`: lưới 5 cm, ngưỡng hút 2 cm, hút cả mặt vật cản chịu tải (không hút vật cản không chịu tải), so qua `eq/lt/gt`, vị trí commit qua `roundCm`. Nút nudge đi đúng 1/5/10 cm (mặc định 1); snapping dùng khi kéo hoặc bấm Căn vị trí. Xoay chỉ vòng qua `effectiveOrientations` của kiện (6 mã Spec `LWH … HWL`, tôn trọng `keepUpright`), không xoay quaternion tự do.
- Tính hợp lệ (LM-035) khi kéo/thả/xoay/nudge/căn/khôi phục do constraint engine của domain quyết định (`editor/editor-engine.ts`, dựng một lần mỗi snapshot, `sync` theo placement hiệu lực trước mỗi lần kiểm nên undo/redo/reset không lệch): issue `error` dính tới kiện (chủ thể hoặc `relatedIds`) chặn commit, `warning` vẫn commit; câu qua `formatIssue`. Issue toàn phương án (trọng tâm, tải trục `AXLE_OVERLOAD`) là cảnh báo: không chặn thao tác, cũng không chặn Duyệt.
- **Phím tắt** ở chế độ Chỉnh sửa (`editor/shortcuts.ts`, thuần, `editorShortcut`; cùng một bộ cho Planner kho mẫu và Planner máy chủ): mũi
  tên dời X/Y, Page Up/Down dời Z theo bước đang chọn, giữ Shift là bước lớn `LARGE_NUDGE_CM` (10 cm); R xoay sang hướng được phép kế tiếp,
  Shift + R hướng trước (`previousOrientation`); P ghim / bỏ ghim; Ctrl/Cmd + Z hoàn tác, Ctrl/Cmd + Y hoặc Ctrl/Cmd + Shift + Z làm lại; Esc
  huỷ cú kéo đang dở, không thì thoát tập trung, rồi bỏ chọn kiện. Không bắt phím khi con trỏ ở ô nhập, hộp thoại, menu, listbox. HUD góc khung
  (từ 1.280 px) liệt kê đủ các phím, hẹp hơn là câu `viewer.editor.keyboard` trong panel; nút Hoàn tác / Làm lại / Ghim mang
  `aria-keyshortcuts`. Lý do không đặt được (câu đầu của constraint engine) hiện ngay trên nhãn neo của kiện lúc kéo, ghi thẳng vào DOM;
  khung nét đứt "Vị trí gốc" (`EditorSpatialFeedback`) chỉ chỗ cũ của kiện khi đã dời. Con trỏ chạy trong cùng một ô hút thì không kiểm lại.
- **Thả vào chỗ không đặt được** (`editor/drop-rejected.ts` thuần, `useReturnSlide`, `RejectFlash`): kiện trượt về chỗ cũ trong 180 ms và các kiện
  đang vướng (chủ thể hay `relatedIds` của lỗi — `blockerIds`, tối đa 8) loé viền đỏ một nhịp; bấm dời, xoay, khôi phục bị từ chối cũng loé. Vướng
  vách hay vật cản thì không có kiện nào để loé. Cả nhịp ghi thẳng vào Three.js, một lượt vẽ, dùng chung shader nét (`LINE_PROGRAM`), hết là gỡ.
  Độ đậm của `Line` phải ghi vào **vật liệu**: `animated(Line)` chỉ ghi lên vật thể nên mắt không thấy gì đổi.
  Giảm chuyển động: kiện về thẳng chỗ cũ, viền đỏ vẫn hiện.
- Lịch sử giữ patch trước/sau theo ID, tối đa 200 lệnh, không snapshot placements mỗi lần di chuột. Ghim khóa move/rotate cho đến khi bỏ ghim; ghim **lưu cùng phương án** (FE-BL-02) qua Duyệt (`PackagePlacement.pinned`, mục 9) — ghim hay bỏ ghim kiện là chỉnh sửa cần "Duyệt bản chỉnh" dù không dời kiện nào, nhưng không phải "chỉnh tay" (`manuallyEdited`, nhãn "Đã chỉnh tay" chỉ theo dời / xoay). Reset mọi chỉnh sửa cần dialog; reset riêng bị chặn nếu vị trí gốc đang bị kiện khác chiếm.
- Không tạo placement từ UnplacedPackage, không lưu draft qua phiên/trang và không coi kiểm tra frontend là kết quả tối ưu authoritative.
- **Tay kéo theo trục** (LM-108): ba mũi tên X/Y/Z trên kiện đang chọn (`EditorAxisHandles`, số mesh cố định, vùng nắm
  không vẽ, luôn vẽ đè); nắm mũi tên thì kiện chỉ chạy theo trục đó và chỉ hút mặt trên trục đó; kéo thân kiện vẫn theo mặt phẳng kéo. Kéo
  một trục về trong 6 cm quanh vị trí trong phương án thì hút đúng vị trí gốc (`homeSnapCm`, thắng các mặt khác).
- **Trọng lực khi chỉnh tay** (LM-108; `editor/gravity.ts`): dời một
  kiện hợp lệ thì các kiện đang tựa lên nó mà mất chỗ đỡ rơi thẳng xuống mặt đỡ cao nhất bên dưới (kiện khác, nóc vật cản, sàn), rơi dây
  chuyền lên trên; chỉ đổi `z`, không trượt ngang; kiện đã ghim đứng yên. Kiện dời + các kiện rơi là **một** lệnh lịch sử
  (`GRAVITY_MOVE`, hoàn tác một lần). Hoạt ảnh rơi trong `useCargoMatrices` là **rơi tự do** z = z₀ − ½gt² (`freeFallDropM` của
  `@/domain/handling`, g = 9,81 m/s², ghi ma trận ngoài React, mỗi khung `invalidate`), dừng đúng ở mặt đỡ, không nảy; bỏ qua kiện đang kéo
  và lần đổi phương án; reduced motion đặt thẳng. Dung sai chạm mặt 0,5 cm.

### Operations và scene dùng chung

- `operations/scene-semantics.ts` tách loaded/current/next/future/removed khỏi renderer. Planner, `PositionViewer` (kho) và `DriverCargoViewer` cùng dùng `SceneCanvas`; panel và workflow nằm ở wrapper. Không thêm engine cho từng vai trò.
- Loading (LM-036) lấy `placement.step` (= `loadingOrder`); unloading lấy `unloadingOrder` của kết quả qua `unloadSequence` (`operations/unloading.ts`), nhãn "Thứ tự dỡ" không kèm "gợi ý"; revision `ordersRecomputed` hiện thêm câu "tính lại ở FE". Màn tài xế (LM-061) dùng `unloadingOrder` của revision đã duyệt cho cả danh sách kiện của điểm giao lẫn mô phỏng, không có chữ "gợi ý". Thứ tự suy ra (stop tăng, cao trước, gần cửa trước, nhãn "gợi ý") chỉ là dự phòng khi kết quả thiếu `unloadingOrder`. Stop-order consistency không chứng minh unload accessibility.
- **Kiện vào thùng từ cửa sau** (phát lại xếp hàng, `useCargoMatrices`): khi nơi gọi bật `entryMotion` của `SceneCanvas` — **Planner** (kho mẫu và máy chủ) truyền `entryMotion="always"`: đường vào chạy ở **mọi tier** (high, balanced, low), chỉ giảm chuyển động mới tắt, vì nó chỉ ghi một ma trận instance mỗi khung và tier thấp không được còn kiện hiện tức thì rồi đứng im; `/phuong-an-mau` truyền `entryMotion` (`true`) nên chỉ bay vào ở `animationQuality` `full` như cũ (luật thuần `cargoStepQuality` ở `scene/cargo-step-motion.ts`, có test) —, kiện của bước mới xuất hiện ngay ngoài cửa sau, được nhấc cao hơn chỗ đặt (tới 35 cm, kẹp theo khoảng trống tới nóc — nhô quá nóc tối đa 6 cm), chạy chậm dần theo X về đúng chỗ rồi mới hạ xuống, 600 ms — riêng **bước do Planner đang phát đưa tới** thì bay trong ~0,9 khoảng chờ tới bước sau (`playbackEntryMs` ở `operations/handling-schedule.ts`, thuần, có test: `playbackDelayMs` của bước kế × 0,9, bước cuối lấy khoảng chờ của chính nó, kẹp 400–4.000 ms; `useLoadPlanViewer` → `entryMs` → `SceneCanvas` → `CargoInstances` → `useCargoMatrices` đọc qua ref lúc bước đổi), để kiện còn chuyển động gần suốt khoảng chờ thay vì bay xong rồi đứng im; bấm bước, kéo thanh, ←/→ giữ 600 ms; hình học là hàm thuần `scene/cargo-entry.ts` (`cargoEntryOffset`, có test), chỉ là minh hoạ — không va chạm, không né từng kiện. Ngoài Planner, `reduced` vẫn rơi ngắn tại chỗ, `none` hiện ngay chỗ; giảm chuyển động hiện ngay chỗ ở mọi màn; khung 3D trang giới thiệu, kho, tài xế không bật `entryMotion` nên theo tier như cũ. Khi bật (ở mọi tier), `cargoBounds` bao thêm hộp lúc bắt đầu (ngoài cửa, đã nhấc) để raycast trúng cả quãng đường.
- Blocker là `lifoIssues` của domain qua `createLifoIndex`: chỉ kiện giao **muộn hơn** nằm hẳn sau mặt sau; kiện đã dỡ/đang ẩn gỡ khỏi lưới (`grid.remove`), tua lùi thì thêm lại; kiện chắn sắp theo x trước khi callout. `LIFO_BLOCKED` (che kín 100% mặt sau là vi phạm) dừng mô phỏng và giữ target; `LIFO_PARTIAL` (che một phần, cảnh báo) chỉ đánh dấu (D-26). Duyệt đếm hai mã này, không khẳng định dỡ được thực tế. Không tính người, xe nâng, clearance hay xoay lúc dỡ. Riêng hình ảnh dỡ (`UnloadMotion`) dùng `corridor` — mọi kiện còn lại trên hành lang thẳng, bất kể điểm giao — để không trượt xuyên kiện. Fixture benchmark có đúng một cặp kiện đổi điểm giao tạo ca `LIFO_BLOCKED` cho browser suite; seed đã duyệt không có ca LIFO.
- **Thời gian thật ước tính và phát theo thời gian thật** (Spec vật lý 10.1, 10.3; `@/domain/handling`, thuần, có test). Bốc tay một kiện: t_h (thao tác) + thời gian bê quãng dᵢ theo hình thang vận tốc — d ≥ v²/a thì t = d/v + v/a, không thì t = 2√(d/a). **dᵢ** là quãng theo X từ tâm kiện tới mặt phẳng cửa sau (`carryDistanceCm`: L − (x + l/2), không âm). Một lượt T_s = Σ(t_h + t(dᵢ)) + Σ kiện phải dời 2·(t_h + t(d)) — **kiện phải dời** là kiện giao sau nằm trên hành lang thẳng ra cửa của kiện đang dỡ (`relatedIds` của `lifoIssues`, cả `LIFO_BLOCKED` lẫn `LIFO_PARTIAL`): bê ra và đặt lại, tính **một lần mỗi điểm giao**, vào bước dỡ đầu tiên nó chắn; lượt xếp không có kiện phải dời. Giả định `MANUAL_HANDLING` (v 0,8 m/s, a 0,6 m/s², t_h 4 s, g 9,81 m/s²) **chưa được xác nhận**: mọi số là "ước tính" và giả định luôn đi kèm (`HandlingAssumptions`). Planner (kho mẫu lẫn máy chủ) tính lịch qua `operations/handling-schedule.ts` (`createPlannerTiming`, lười như `createLifoIndex`, theo bản đang xem kể cả đang chỉnh tay; lượt dỡ đi đúng `unloadSequence`). Phát theo **thời gian thật × hệ số** ×1 · ×2 · ×5 · ×10, mặc định ×10 (`TIME_SCALES`, ô "Tốc độ phát so với thời gian thật" của `PlannerTimeline`): khoảng chờ trước mỗi bước = giây thật của bước đó ÷ hệ số (`playbackDelayMs`, bộ hẹn giờ từng bước, không `setInterval`); kiện vào thùng từ cửa sau (mọi tier, trừ giảm chuyển động) kéo dài theo khoảng chờ đó (`playbackEntryMs`, mục trên), hình rời thùng vẫn 400–700 ms (mục 8). **Mở Planner là thấy trọn phương án, đứng yên** — kho mẫu, máy chủ, fixture benchmark, có hay không giảm chuyển động (`useLoadPlanViewer`): không tự phát, không kiện nào bay vào lúc mở. Bấm Phát khi đang ở bước cuối thì lượt xếp chạy lại từ bước 1, đang ở giữa thì phát tiếp. Khung chờ và các gói tải sẵn (hộp Chi tiết, Chỉnh sửa) chờ khung 3D vẽ xong **khung hình đầu tiên** (`awaitingScene`; `FirstFrame` → `markSceneReady`, không phải lúc chunk tải xong) để không tranh việc với nó; không tạo được WebGL thì thôi chờ ngay, tab đang hiện 15 giây mà chưa có khung hình nào cũng thôi chờ (`useFirstFrameLimit`). Tổng thời gian thật của lượt đang xem ("Xếp ≈ …" / "Dỡ ≈ …") nằm cạnh ô tốc độ ở thanh phát dưới khung từ 1.024 px, giả định trong tooltip của nó — không thêm gì lên thanh trên (đo ở 1.366 px). Màn tài xế và phương án mẫu giữ nhịp cố định 1× · 2× · 4× (`PLAYBACK_SPEEDS`); màn tài xế chưa có thời gian dỡ ước tính.
- **Trọng tâm hàng G** (Spec vật lý 10.3): `operations/CargoMassMarker.tsx` vẽ một quả cầu và **một** `LineSegments` (hình chiếu đứng xuống sàn, dấu chân, đường tới tâm sàn thùng, dấu tâm thùng — hình học thuần `gravity-mark.ts`): **đúng 2 draw call**, ghi buffer và vị trí ngoài React rồi `invalidate`. Màu token `--cog-marker` (cyan rất nhạt — không phải màu điểm giao, `--highlight` hay xám vật cản). Nhãn neo là `SceneTag tone="gravity"` (chữ tính ngoài `<Html>`), kèm câu `sr-only` nêu ba số. Tập hàng (`cargoAtStep`): đang dừng giữa lượt xếp / dỡ thì hàng ở trên xe tại bước đó, không thì cả phương án kể cả bản đang chỉnh tay. Bật / tắt ở hộp Hiển thị ("Hiện / Ẩn trọng tâm hàng (G)"); chỉ Planner truyền `centerOfGravity` cho `SceneCanvas`.
- CoM là **tâm khối lượng hàng** đã xếp/còn lại, không phải toàn xe. **Tải trục** (FE-5b-03, D-78): `AxleLoadPanel` (DOM trong tab Vận hành, không thêm draw call) hiện tải nhóm trục trước / sau của **toàn bộ kiện đang xếp, kể cả bản đang chỉnh tay** — hoặc, khi Planner dừng giữa lượt xếp / dỡ, của hàng ở bước đó kèm dòng "Tại bước n / N" (cùng tập với G) —, so với giới hạn, kèm MOCK RESULT (phương án máy chủ: chỉ khi đang ở một bước, nhãn "Ước tính"); vượt giới hạn có chữ "Vượt … kg", không chỉ màu; xe không đủ dữ liệu trục thì chỉ có một câu lý do. Mô hình (`axleLoadsOf`): nhóm trước là trục có `positionXCm` nhỏ nhất, nhóm sau là các trục còn lại đặt tại trung bình vị trí; hàng nặng W có trọng tâm x dồn W × (x − x_trước) / (x_sau − x_trước) lên nhóm sau, phần còn lại lên nhóm trước, cộng tải rỗng. Giới hạn lấy `frontAxleLimitKg` / `rearAxleLimitKg` của xe (kho điền từ loại xe, mục 9), vắng thì tổng `axles[].maxLoadKg` của nhóm — tải tối đa 0 kg là chưa khai. Vượt giới hạn là issue `AXLE_OVERLOAD` mức `warning` của constraint engine: không chặn Duyệt hay thao tác kéo thả — tải trục chỉ để tham khảo. `positionXCm` cùng hệ toạ độ với thùng: `truckLayout` đặt `toScene(positionXCm)` thẳng lên trục x của placement (vách trước = 0, âm là dưới cabin), không độ dời. Cabin, bánh và khung gầm vẫn là mô hình minh hoạ: trục vẽ mặc định khi xe không khai `axles` không tham gia phép tính. Xe mẫu của seed khai hai trục (số đã xác nhận, mục 9): trục trước ở −100 cm và trục sau giữa hốc bánh của thùng; trục khai luôn vẽ đúng `positionXCm` (cầu dẫn hướng mặc định — xe không khai trục — đặt theo đầu xe của hạng, `defaultSteerX`), nên khung gầm 3D vẽ đúng các trục đang được tính; phương án đã duyệt của seed không vượt trục nào (`seed.test.ts` kiểm mọi revision seed).
- **Bến xếp hàng** (`scene/DockYard`, hình học thuần `scene/dock-geometry.ts`, có test): nền bê tông, vạch đỗ, bệ dock kèm tấm nối và hai đệm sau
  cửa thùng — **một** lệnh vẽ, dưới 200 tam giác, tô màu theo đỉnh, chỉ nhận bóng, không bắt chuột. Chỉ Planner bật (`dock` của `SceneCanvas`), mặc
  định hiện, tắt ở hộp Hiển thị ("Ẩn / Hiện bến xếp hàng"); tự ẩn ở chế độ Chỉnh sửa và góc "Gầm xe" vì bệ che chỗ đang làm. Xe sàn thấp dưới
  `DOCK_MIN_FLOOR` (van) chỉ còn nền và vạch. Là cảnh minh hoạ: không chữ, không số, không mảnh nào lọt vào lòng thùng. Khối phẳng của bến và của
  sân kho trang giới thiệu dựng bằng chung `scene/flat-geometry.ts`.
- Chi tiết xe gộp geometry theo vật liệu; mọi bánh (bánh đôi cầu sau) dùng một InstancedMesh, một draw. Mảnh rời một màu (cabin, kính, cánh cửa, trụ cửa) cũng tô màu ở đỉnh (`TintedBox`, `tintGeometry`), không dùng vật liệu `color` thẳng: mỗi vật liệu như vậy là thêm một chương trình shader, và ở low cả cảnh chỉ được 12. Khung gầm chi tiết (`scene/truck-chassis.ts`) và chi tiết cabin, đuôi xe (`cab-details.ts`, `truck-geometry.ts`: ga-lăng, cản, đèn, gương, khe cửa, bậc, chắn bùn, bình dầu) gộp vào cùng hình học màu theo đỉnh của `vehicle-details` — không thêm draw call. **Nhận ra từng loại xe** (đợt 7): bốn cabin xe tải — nhẹ, trung, nặng hai trục (kể cả hạng trung chở từ 7.500 kg), ba trục (`cab-shape.ts`, thuần) — khác nhau ở mặt trước (đoạn "Bốn cabin mặt cong" dưới), mâm bánh (`vehicle-wheel.ts`: từ 6 lỗ 5 ốc tới 10 lỗ 10 ốc, mặt ngoài có mâm chi tiết, mặt trong là một đĩa; van cũng lấy mâm ở đây) và màu sơn chỉ lấy từ token (`vehicle-paint.ts`: trắng · cyan nhạt · trắng cản đen · cyan sẫm; không dùng xanh lam, hổ phách, đỏ vì đã có nghĩa trên màn). Tất cả chỉ là hình, không thành chữ trên giao diện, không logo hay tên hãng. **Bốn cabin mặt cong** (đợt 7b): `cabSurface` (`cab-surface.ts`, thuần) là một mặt duy nhất — kính ngả về sau, góc trước bo, mặt trước hơi cong, mép bo vào nóc — và mọi mảnh của cabin vẽ **trên** mặt đó qua `cabPen` (tấm, đường, dải uốn theo mặt), nên không mảnh nào hở hay chìm: vỏ sơn có lỗ kính thật (`cab-skin.ts`, `cab-openings.ts`), kính (`cab-glass.ts`), khoang lái (`cab-interior.ts`), lưới gió, cản, đèn, gương, bậc, tay nắm, đồ trên nóc (`cab-front.ts`, `cab-bumper.ts`, `cab-lamps.ts`, `cab-mirror.ts`, `cab-sides.ts`, `cab-roof.ts`). Khác biệt của bốn loại là dữ liệu ở một bảng `CAB_LOOKS` (`cab-looks.ts`): kính ngả 16° · 12° · 8° · 7°, đèn giọt nước · hai chóa phẳng · chữ nhật trong cản · hai tầng kèm đèn gầm, lưới gió một khe · hai khe · năm nan đen · sáu nan viền sáng, cản liền màu sơn · dải đen · đen ba mảnh · đen có bậc, gương một · hai · khung ống · khung ống kèm gương nhìn mũi xe. Tấm hướng gió trên nóc chỉ có ở cabin trung và nặng, khi nóc thùng cao hơn nóc cabin (xe lửng thì không), và dừng dưới dàn lạnh. Các lớp chồng nhau ở góc bo (vỏ, cản, hốc đèn, kính đèn, viền cao su quanh kính) **chia cột như nhau** (`columnsOf`, `slicesOf` của `cab-pen.ts`): chia khác nhau thì dây cung của lớp sau lòi qua lớp trước, mép đèn thành răng cưa, viền kính bị khuyết (`tests/viewer-cab-lamps.test.ts`, `tests/viewer-cab-glazing.test.ts`). `TruckCabin` và `VanCab` cùng dựng qua `VehicleSkin` (hai lưới: vỏ, kính), nên van và xe tải dùng chung chương trình shader; vỏ cabin xe tải vẽ **một mặt**, phía trong là lớp lót tối riêng (`cab-lining.ts`) — vật liệu hai mặt là thêm một chương trình shader. **Điểm neo cho hoạt ảnh** — tâm từng đèn, miệng ống xả, quạt dàn lạnh, bánh lái, mép bạt — ở `vehicle-anchors.ts`, đọc cùng số với hình học; cảnh không tự đo lại từ lưới. **Bốn thân xe tải** (đợt 6; `truckLayout(…).body`: kiểu thân khai ở loại xe, vắng thì đông lạnh khi xe khai `COOLING_UNIT`, không thì thùng kín; `TruckBody`): thùng kín sàn ván, vách sóng tôn; mui bạt thành ván thấp, bạt ở hai vách, vách trước và nóc (mặt đơn hướng vào, có vệt khung mui), khung mui cong, bạt sau cuộn trên mép nóc; lửng thành ván 0,4–0,6 m (`boardHeight`, không bao giờ cao hơn lòng thùng), tấm chắn đầu, trụ góc sau thấp, không nóc; đông lạnh vách trắng phẳng có nẹp chân, nẹp trên, vạch nối tấm, sàn nhôm, trụ góc và xà nóc nhôm tròn, khung cửa dày. Mảnh ngoài là thuần (`body-pieces.ts`, `truck-body-exterior.ts`) gộp một lưới. **Vỏ ngoài mờ** (đợt 7, `truck-ghost.ts`, thuần): hình thật của vách và nóc đứng ngay ngoài lòng thùng — tôn sóng ở thùng kín, bạt căng trên khung mui, tấm phẳng có nẹp ở đông lạnh, thành ván ở thùng lửng kèm mép nóc lòng thùng nét đứt (thùng không có nóc) —, mặt đơn quay ra ngoài nên chỉ vách phía người xem hiện. Vật liệu viền `RimMaterial` là một shader dùng chung với vỏ và kính của van: nhìn thẳng gần trong suốt, viền dáng đậm lên, không ghi độ sâu, không đổ bóng; mức mờ ở `GHOST_LOOKS` của `TruckBody`, và hàng luôn phải đọc được qua nó. Mỗi thân xe tải tốn **đúng một** draw call cho vỏ này; màu riêng từng thân ở `bodyMaterials` (`vehicle-paint.ts`). **Chi tiết của bốn thân** (chỉ bản đủ, không thêm lệnh vẽ): thùng kín có một cửa hông hẹp đóng kín gần đầu thùng, ở vách z = 0 — bên phải xe, phía lề đường (`truck-side-door.ts`; thùng quá ngắn hoặc quá thấp thì không có). Cửa hông **chỉ là hình**: không nhãn, không số, hệ thống không biết xe có cửa hông và bộ tối ưu chỉ dùng cửa sau. Mui bạt và lửng có bửng hông chia tấm đều khoảng 1,2–2 m, trụ giữa hai tấm, bản lề dưới, chốt trên (`truck-side-boards.ts`); mui bạt thêm dây chằng cách đều từ mép dưới của bạt xuống mép sàn. Cả bốn có đèn kích thước ở góc trên, hai hổ phách phía trước, hai đỏ phía sau (`truck-clearance-lights.ts`; xe lửng đặt cả bốn trên tấm chắn đầu). Cửa hông, tấm bửng và dây trên vách là màu đỉnh của chính mặt trong (`face-paint.ts`) nên biến mất cùng vách gần camera; mảnh đặc hai bên chỉ là trụ, nẹp, chốt, đèn và những gì thấp hơn sàn. Mảnh ngoài tựa vào vách lùi ra `WALL_GAP` (`offWall`) để hai mặt không trùng nhau. Thùng kín và đông lạnh giữ hai cánh `ContainerDoor` (không đổ bóng, như hai cánh sau của van lớn: bóng cánh mở vắt chéo lên hàng; `door-hardware.ts`: hai thanh khoá mỗi cánh, bản lề; đông lạnh cánh cách nhiệt 6 cm, gioăng, bốn bản lề); mui bạt và lửng có **một** bửng sau (`TruckTailgate`, một mesh, spring như cánh cửa: mặc định thõng xuống, `doorsClosed` dựng lên, giảm chuyển động đặt thẳng) — hai thân này ít hơn thùng kín 2 · 3 · 1 draw call ở high · balanced · low. Không mảnh nào của thân, bửng (suốt quãng quay), cabin, khung gầm hay đuôi xe lọt vào lòng thùng (`tests/viewer-truck-bodies.test.ts`); `doorOpening` vẫn vẽ trụ cửa và vách trên cửa đúng số ở cả bốn thân. **Khung gầm theo số xe thật** (`truck-chassis-numbers.ts`, thuần): đường kính lốp, chiều cao sàn và nóc cabin nội suy theo tải trọng trong hạng (Ø lốp QKR230 0,73 m · XZU720 0,80 · NQR75 0,845 · FC 0,97 · FVR 1,035 · ba trục 1,075); trục mặc định theo đầu xe (`FRONT_OVERHANG`) và tỉ lệ đuôi xe (`REAR_OVERHANG_RATIO`) của hạng; đuôi xe có chắn bùn cao su, cụm đèn hậu kèm mắt phản quang, cản chống luồn có dải phản quang; bình dầu và thanh chắn hông theo cỡ bánh và chiều cao sàn — tất cả trong cùng hình học màu theo đỉnh. Đo bằng `?debug&packages=N&body=<kiểu thân>` (bốn kiểu `TRUCK_*`, bốn kiểu `VAN_*`; `e2e/viewer-truck-bodies.spec.ts`). **Xe theo hạng** (`scene/vehicle-class.ts`, thuần, có test): `vehicleClassOf` suy van · tải nhẹ · tải trung · tải nặng từ tải trọng, dài lòng thùng và số trục (ngưỡng đặt tên ở một chỗ; thùng ngắn chở quá `VAN_SHORT_MAX_PAYLOAD_KG` 2.000 kg là xe tải thùng ngắn, không phải van), `VEHICLE_PROFILES` cho mỗi hạng cỡ cabin, cỡ bánh, chiều cao sàn, số trục mặc định; hạng chỉ đổi hình, không bao giờ hiện chữ trên giao diện. `truckLayout(vehicle)` là nguồn duy nhất của mọi thứ dưới sàn: `groundY` (mặt đất), `footprint` (hình chiếu trên đất), bánh, khung, cabin; trục khai báo vẽ đúng `positionXCm`, cabin dài ra để phủ cầu trước. Camera canh theo hạng (`vehicleFrameKey`, `vehicleFitCorners(vehicle, …)`, `specFramePoints`). Chi tiết theo dữ liệu thật: dàn lạnh chỉ khi xe khai vật cản `COOLING_UNIT`; biển số (`LicensePlate`, một draw, chỉ bản đủ, CanvasTexture; vật liệu không đèn cùng thiết lập với `GroundPlane` nên chung một shader — độ sáng là hằng số vì biển luôn quay về sau) chỉ khi tên xe theo dạng "Tên · biển số" (`splitVehicleName` ở `lib/vehicle-name.ts`). Camera xoay được xuống dưới gầm (`maxPolarAngle` gần π) và có góc nhìn "Gầm xe" (`gam-xe`, tâm nhìn hạ xuống khung sườn); góc "Trước" (`truoc`) đứng chếch ba phần tư trước mũi, bên trái xe, để thấy cả mặt cabin lẫn hông thùng có hàng; đèn yếu từ dưới giữ khung gầm không đen. Màn kho không có góc gầm xe. **Mặt đất + bóng tiếp xúc** (`GroundPlane`, một mặt phẳng, một texture canvas, một draw call; mặt đơn hướng lên nên không che góc Gầm xe) chỉ vẽ khi `decoration` và không ở trang giới thiệu; tier có bóng thật thì bóng tiếp xúc nhạt hơn; cao độ và phạm vi lấy từ `truckLayout` (`groundY`, `footprint`) qua một hàm `groundFootprintOf` (`scene/ground-footprint.ts`), nên mặt đất theo chiều cao sàn của hạng xe. Low tắt chi tiết phụ và vẽ xe bản gọn, không bỏ xe; không tắt cues nghiệp vụ. Khi gặp `LIFO_BLOCKED`, playback dỡ tạm dừng và giữ target. Kiện còn vật trên hành lang thẳng (người dùng bỏ qua bước, hoặc bị che một phần) mờ tại chỗ; không dịch chuyển xuyên kiện khác. Reduced motion không dịch chuyển lớn; hoàn tất phải trở lại idle.
- **Kiện: bao bì và dấu** (đợt 7). Mặt kiện theo **bao bì đã khai** (`packaging`), dấu theo **loại hàng** (`handlingClass`) và cờ của kiện: chỉ
  vẽ điều dữ liệu nói. Chưa khai bao bì (hay giá trị lạ) là mặt trơn trung tính — không băng keo, không nhãn, không thớ. Sáu mặt: carton 3 lớp
  (thớ sóng, đường giữa nắp, băng keo dọc nóc), carton 5 lớp (thêm hai đường mép và băng keo chữ H), thùng gỗ (ván, khung, nẹp chéo, đinh),
  pallet (đế gỗ có khe, lưới thùng, màng quấn), thùng xốp (trắng mờ, đường cắt nắp, vòng băng keo), bao mềm (vải, đường may, phồng bằng pháp
  tuyến). Bao bì đã khai có thêm một nhãn địa chỉ nhỏ **không chữ**. Dấu (`cargo-marks.ts`, hình ở `cargo-mark-shapes.ts` — dùng chung cho bảng dấu
  và chú giải): ly nứt khi `fragile` hoặc loại hàng dễ vỡ, bông tuyết cho hàng lạnh, hình thoi có dấu chấm than cho hàng nguy hiểm (không ghi nhóm:
  dữ liệu không có), dải niêm phong kèm ổ khoá cho hàng giá trị cao, hai mũi tên khi `keepUpright` **và** hướng đặt giữ chiều cao đứng
  (`UPRIGHT_ORIENTATIONS`); tối đa ba dấu, mực tối trên tấm trắng, chỉ ở góc trên của mặt bên, không bao giờ ở mặt trên, không chữ hay số.
  **Màu điểm giao luôn chiếm từ 80 % mặt bên** (`whiteCoverage`, có test). Cách vẽ: một bảng 4 × 4 ô, 512 × 512
  điểm (`cargo-atlas.ts`) là **mặt nạ** — kênh đỏ là hạt / mực, kênh lục là tấm trắng; màu lấy từ token trong shader (`cargo-surface-glsl.ts`,
  `cargo-packaging-glsl.ts`, `cargo-surface.ts`; chú thích đứng ngoài chuỗi GLSL) —, còn nét theo **mét** trên mặt kiện nên thùng to hay nhỏ cùng cỡ nét, tự tắt khi nhỏ hơn điểm ảnh (`fwidth`).
  Mỗi điểm ảnh **đọc bảng đúng một lần** (dấu hoặc hạt), mức thu nhỏ tính sẵn (`textureLod`, không lọc dị hướng), và mỗi lớp nét chỉ gọi hàm vẽ
  nét một lần: máy không có card đồ hoạ tính mọi nhánh của shader, nên thêm nét là thêm giá cho mọi kiện — sửa shader thì đo lại một khung vẽ
  bằng CPU (`e2e/viewer-demand-quality.spec.ts` là chỗ đỏ đầu tiên). Mỗi
  kiện một thuộc tính instance `packageSurface` bốn số (mặt, hai số chứa ba dấu, độ sáng của phần không lấy màu kiện): không thêm tam giác, draw
  call hay vật liệu; đổi shader thì đổi `CARGO_SURFACE_KEY`. Ở màu theo điểm giao, mỗi kiện lệch độ sáng tối đa 4 % theo mã (`cargoTint`) để
  hàng cùng điểm không thành một khối phẳng; không áp cho kiện hiện tại, kiện chắn, kiện mờ và các chế độ màu khác. Chỉ tier high, balanced
  (Standard, **cùng một vật liệu**); low (Lambert) giữ mặt phẳng màu, không dấu. **Bằng chữ**: hai dòng "Loại hàng" và "Bao bì" (`cargoFacts`,
  `components/cargo-facts.ts`; dữ liệu không có thì không có dòng) ở thẻ kiện đang chọn, hai thẻ kiện của kho và dòng kiện của tài xế; danh sách
  kiện chỉ ghi loại hàng khác "Thường". Hộp Hiển thị có chú giải `CargoMarkLegend`: chỉ những dấu phương án đang xem dùng tới; tier không vẽ dấu
  (`flags.decoration` tắt) thì còn một câu nói dấu đang ẩn.
- **Dáng xe van liền khối** (đợt 5; `scene/van-shape.ts`, thuần, có test `tests/viewer-van-shape.test.ts`). Bốn dáng tham số theo xe
  tham chiếu, số nguồn ghi ở chú thích: `VAN_MINI_FLAT` (mũi phẳng, Suzuki Blind Van), `VAN_MINI_HOOD` (mũi ngắn, Towner / Kenbo), `VAN_MID`
  (HiAce LWB), `VAN_LARGE` (Transit). Kiểu thân khai ở loại xe (`VehicleBodyStyle`, `src/types/vehicle-body-style.ts`; `SceneCanvas`
  nhận qua `vehicleBodyStyle`) **luôn thắng**: kiểu van (`VAN_*`) luôn là van, đúng dáng đó, kể cả xe nặng; kiểu xe tải (`TRUCK_*`) giữ hạng
  suy từ số, xe số nhỏ như van thì vẽ thành tải nhẹ (`truckLayout(…).body`, mục "Chi tiết xe" ở trên). Vắng thì hạng suy từ số như cũ, và van chọn dáng bằng
  `vanStyleOf` (ngưỡng đặt tên ở đầu file: dài ≥ 280 cm hoặc cao ≥ 150 cm là van lớn; dài ≥ 245 cm hoặc rộng ≥ 165 cm là cỡ trung; dài
  dưới 195 cm hoặc chở ≤ 600 kg là mũi phẳng; còn lại mũi ngắn). `truckLayout(vehicle, bodyStyle?)` lấy mũi, cỡ bánh, sàn, trục minh hoạ của
  van từ dáng; `vehicleFrameKey` mang tên dáng van hoặc thân xe tải để camera canh lại khi đổi kiểu. Lòng thùng luôn đúng số đang khai —
  dáng chỉ đổi phần quanh nó; bánh luôn nằm dưới sàn nên HiAce và Transit vẽ cao hơn xe thật vài tấc, lệch có chủ ý. **Khung 3D không bao giờ tự thêm hốc bánh vào lòng
  thùng**: loại xe khai kiểu van mà xe chưa có vật cản `WHEEL_ARCH` thì form xe, form loại xe của máy chủ và bảng thông số xe của Planner có một câu nhắc khai
  (`components/WheelArchHint`, luật thuần `lib/wheel-arch-hint.ts`); dáng khung tự chọn theo số thì không nhắc. Thân là **mặt cong liền khối** dựng thủ công (`van-profile.ts` + `van-surface.ts`: mặt cắt bo nóc, mũi và nắp máy theo từng dáng; thuần,
  test `tests/viewer-van-skin.test.ts`), tô màu theo đỉnh, chia theo lớp — mỗi lớp một draw: **vỏ sơn** (`vanSkin`: mũi, nóc cabin, hông tới hết
  thân dưới, hốc bánh khép kín, cùng khe cửa, viền vòm, nẹp, cản, đèn ở `van-trim.ts`) và **kính** (`vanGlass`) do `VanCab` vẽ, kính trong nên thấy cabin (ô kính
  `van-openings.ts`; `van-interior.ts`: lót tối, bảng điều khiển, vô lăng bên trái, hai ghế, vách ngăn); **vỏ trong**
  (`vanShell`: sàn, vách trước, hai vách, trần — mặt đơn pháp tuyến hướng vào, vách gần camera tự biến mất) gộp với **khung thân đặc** quanh
  lòng thùng (`vanFrame`: mép nóc, trụ B và D, gờ chân thân, gân dập, khung cửa lùa kèm ray — `van-ribs.ts` —, đuôi `van-rear.ts`) và **vỏ ngoài mờ** (`vanGhost`: mặt đơn, không ghi độ sâu, giữa mặt
  gần trong suốt, viền dáng đậm lên; `GHOST` của `VanBody` — xem trước ở form xe đậm hơn vì không có hàng để che) do `VanBody` vẽ. Kiện luôn
  thấy được ở mọi góc nhìn (Góc chéo, Bên hông, Cửa sau, Trên); không mảnh nào lọt vào lòng thùng. Gầm riêng của van (`van-underbody.ts`: sàn
  gầm, bình nhiên liệu, bầu giảm thanh, kẹp ngoài hốc bánh) — **không** khung gầm xe tải. **Mặt trước, hông và đuôi riêng từng dáng** (đợt 7, `van-looks.ts`, dữ liệu
  thuần: đèn pha, lưới tản nhiệt, gương, cửa lùa, gân thân, đèn hậu, kính và tay nắm cửa sau; màu sơn và mâm ở mục "Chi tiết xe"). Cửa sau (`van-doors.ts`): cửa nâng (`VanLiftgate`, bản lề trên, mở 100°; mở thì vẽ mặt đơn để không che hàng, đóng thì hai mặt) ở ba dáng nhỏ và vừa,
  hai cánh mở ngang (`VanSwingLeaf`) ở van lớn; mở sẵn, giảm chuyển động thì không chuyển động. Ô cửa ở form xe vẫn đúng
  `doorWidthCm` × `doorHeightCm`. Draw call của van **không quá xe tải** ở cùng tier (đo ở form xe, `e2e/viewer-van-shape.spec.ts`: van cửa
  nâng 12 · 11 · 10, van hai cánh 13 · 12 · 11, xe tải 16 · 15 · 12 ở high · balanced · low); trần tam giác của cả xe — van 24–27 nghìn, xe tải 22–30 nghìn theo hạng
  cabin, bản gọn 4.500 — canh ở `tests/viewer-vehicle-budget.test.ts`; tier low vẽ lưới thưa hơn và bỏ chi tiết dán
  (`simple` của `VanCab`, `vanSimpleDetails`) nhưng giữ dáng; mọi chi tiết gộp màu theo đỉnh, bánh một InstancedMesh, không
  `computeBoundingSphere` trong animation.
- Timeline (`Timeline.tsx`; Planner, màn tài xế và phương án mẫu dùng chung) dùng ô cao bằng nhau, 8–64 bins theo chiều rộng, slider giữ toàn bộ
  bước. Dưới các ô là nhãn của từng điểm giao (`aria-hidden`): `timelineSegments` gộp các ô liền nhau có cùng điểm giao chiếm nhiều nhất
  (`dominantStop` — một luật cho màu ô, khe hở giữa hai đoạn và nhãn), nhãn đứng thẳng dưới ô đầu của đoạn, đoạn hẹp chỉ còn chấm màu và số, không
  dấu ba chấm; chữ 16 px, 12 px từ 1.280 px. Nút Phát là nút kính cyan lớn hơn các nút cạnh nó (48 px từ 1.280 px), không gradient. Khung 3D nhường
  chỗ cho thanh nên thanh giữ chiều cao: 95 px từ 1.280 px, 145 px trên điện thoại — thêm gì vào thanh thì đo lại.
- **Chạy giả định** (đợt 8; `viewer3d/drive/`) — chỉ ở Planner (kho mẫu, máy chủ), không ở kho, tài xế, bản nhúng, trang giới thiệu. Nút "Chạy
  giả định" ở hàng góc dưới phải khung 3D (chế độ Xem, phương án có kiện) cho xe đã chất hàng chạy thử cả chuyến: đóng cửa, rời kho, vào cua,
  phanh, mở cửa dỡ từng điểm. Đang chạy thì hàng góc, hộp Chi tiết, thanh công cụ và lệnh giao diện của Lumo nghỉ, thanh chạy (`DriveBar`) thay
  thanh phát; tab ẩn hay có hộp thoại thì xe đứng lại. Cảnh và thanh chạy là một gói tải lười (`drive-module.ts`), tải khi rê hay focus vào nút;
  bảng tổng kết là gói riêng nữa (`summary-chunk.ts`), tải khi xe đã lăn bánh.
- **Ba hoạt ảnh nhỏ của Planner** (`scene-cue.ts`, `useSceneCue`; mỗi lần báo là một object mới, khung 3D chạy đúng một lần). *Xếp xong một
  điểm giao*: lượt phát vừa đưa kiện cuối của điểm vào chỗ thì mọi kiện của điểm đó sáng lên bằng chính màu của chúng trong 480 ms — chỉ một biến
  shader (`useStopPulse`, thuộc tính instance `packageStop`), không thêm lượt vẽ, không ghi lại màu hay ma trận —, và nhãn của điểm trên thanh
  phát đổi chấm màu thành dấu tích (`stopsLoadedAt`: theo bước đang đứng, nên tua tay cũng có). Bậc low không có shader này: chỉ có dấu tích.
  *Xếp xong cả xe*: camera lùi ra 8 %, một lần mỗi phiên, chỉ ở Góc chéo và khi người xem chưa tự xoay; cửa không đóng. *Vừa duyệt*: phiên của
  bản vừa duyệt mở ở trọn xe (`JUST_APPROVED` trong state của điều hướng, đọc xong là bỏ; máy chủ giữ nguyên mã phương án thì
  `useApprovedHere`), cửa đóng 800 ms, đứng đóng 1.200 ms rồi mở lại (`SceneCues`, `approvedDoor`). Người xem tự đổi bước, đang Chỉnh sửa hay
  đang Chạy giả định thì không hoạt ảnh nào chạy và cũng không để dành; giảm chuyển động chỉ còn dấu tích. Vùng `aria-live` cạnh thanh phát đọc
  "Đã xếp xong điểm n" / "Đã xếp xong cả xe".
- Kịch bản chạy là hàm thuần (`drive-timeline.ts`, `drive-controller.ts`, có test); mỗi khung hình `DriveScene` ghi thẳng một ma trận thân xe
  và vài uniform của mặt đường (thế giới chạy ngược, xe đứng giữa cảnh), React chỉ nghe mốc đổi pha, đổi điểm, nhịp dỡ (tối đa 24 nhịp mỗi
  điểm). Số: thứ tự dỡ, kiện phải dời từ `unloadSequence` / `unloadingPass`; kiện dễ đổ, dễ trượt của chặng đầu là số đã lưu của phương án (có
  bản chỉnh chưa duyệt thì tính lại), chặng sau `restraintOf` trên hàng còn lại; tải trục, trọng tâm từ `axleLoadsOf`, `cargoCenterOfMass`.
  Hàm thuần `legFacts` tính trong Web Worker (`useDriveFacts` → `computeLegs`; không có Worker thì ở luồng gọi, mọi đường kết thúc đều
  `terminate`): chặng đầu về trước để xe lăn bánh, các chặng sau về một lượt, chặng chưa về ghi "Đang tính"; chạy lại cùng phương án thì dùng
  lại số đã đủ, dời kiện là tính lại — MOCK RESULT ở kho mẫu, "Ước tính" ở máy chủ và bản chỉnh chưa duyệt. Hình không theo tỉ lệ thời gian,
  quãng đường (màn nói vậy), không hiện vận tốc. Viền `--restraint-mark` chỉ lúc vào cua, phanh, luôn kèm câu "Nếu …" và số kiện; không câu nào nói kiện sẽ
  đổ. Kiện giao sau chắn lối được đưa ra rồi đặt lại; kiện bị che kín mờ tại chỗ. Khói ống xả (`drive-smoke.ts`, chỉ bậc high) phả ra mỗi lần xe
  rời chỗ, ở lại trên đường và tan hết trước khi xe vào cua; mesh dùng chung với trang giới thiệu (`scene/SmokePuffs`: một lượt vẽ, ẩn khi không
  còn bụm nào).
- **Bảng số của lượt chạy.** `DrivePanel`: số của **hàng chở trên chặng đang chạy** (dòng "Khi chở n kiện tới điểm m" nói vậy) — tải trục, trọng
  tâm, kiện dễ đổ hay trượt khi vào cua / phanh, quãng đường, giờ đến, mức hạn, kiện phải dời —, bên trái khung từ 1.024 px, hẹp hơn là một dòng
  ngay trên thanh, bấm mới mở. Hết chuyến thì `DriveSummary` thay nó: mỗi điểm một dòng và dòng cả chuyến (từ 1.024 px là bảng có dòng cuối dính
  đáy, hẹp hơn là danh sách dọc). Quãng đường, thời gian đọc từ tuyến (`drive-route.ts`, thuần: tuyến mẫu của chuyến; máy chủ thì
  `getActiveRoutePlan`, **chỉ gọi sau khi bấm nút** — `useDriveRouteQuery`); chưa tối ưu tuyến, tuyến khác thứ tự điểm hay đọc lỗi thì bỏ số của
  **cả chuyến** kèm một câu lý do. Xe chưa khai đủ trục, phương án chưa kiểm ổn định: câu "chưa có" sẵn có, không số 0. Phương án thiếu
  `unloadingOrder` thì ghi "Thứ tự dỡ gợi ý"; phương án lỗi thời thì dòng báo ở lại suốt lượt chạy và có trong bảng tổng kết. Nút đang giữ con trỏ
  mà bị khoá hay ẩn thì con trỏ về nút chính của thanh.
- Ngân sách lúc chạy với 1.000 kiện: 55 / 45 / 29 lượt vẽ (high / balanced / low), thêm tối đa 5 shader, dịch **một lần** lúc "đang chuẩn bị" —
  sau khi mọi effect của lần dựng cảnh đã chạy (`DrivePreparation`) —, xe lăn rồi thì không shader nào dựng thêm (`e2e/drive-budget.spec.ts` đếm;
  `e2e/planner-drive.spec.ts` đi hết chuyến và so chữ trên bảng với hàm thuần qua `src/test/drive-expected.ts`). Máy chậm
  (hai mẫu chậm liền nhau) lùi dần: hạ độ phân giải → bỏ cảnh ven đường và khói → ngừng vẽ lại bóng → hạ bậc, chỉ hạ bậc lúc xe đứng. Rê chuột
  không dò tia vào kiện (`CargoInstances pickable={false}`). Giảm chuyển động: chuỗi cảnh đứng yên, bấm "Điểm kế" để đi tiếp (`driveStills`).
- **Không có vùng điểm giao.** Phương án không chia thùng thành vùng: khung 3D không vẽ dải trên sàn, kiện không mang vùng, không có số lần
  dỡ-xếp lại. Hàng của mỗi điểm giao nằm ở đâu là **chỉ số theo điểm giao** đo từ chỗ xếp thật (`@/domain/plan-metrics`, dưới).
- **Hộp Chi tiết** (tab Vận hành của hộp thông tin) hiện các chỉ số của phương án đang xem, đều là DOM, không thêm draw call. Đứng đầu là
  `StopTimesPanel` ("Giờ đến và thời gian dỡ", `overlays/StopTimesPanel.tsx`): **một bảng, mỗi điểm giao một dòng** — số kèm màu, tên, mức hạn bằng
  chữ dưới tên ("Không có hạn" chỉ khi điểm thật sự không có hạn), giờ đến theo tuyến của chuyến (`adaptResult` đưa vào `SceneStop.eta` /
  `deadlineStatus`), thời gian dỡ làm tròn tới phút —, bấm cả dòng (bàn phím: nút ở tên điểm, `aria-expanded`) mới mở ngày giờ, hạn giao, số giây và
  số kiện phải dời; MOCK RESULT chỉ cho giờ đến của tuyến mock, "Ước tính" kèm tổng và giả định cho thời gian dỡ; nguồn không có số thì bỏ cả cột và
  nói vì sao. Rồi tới `StopMetricsPanel` ("Theo điểm giao": mỗi điểm số kiện · kg, đoạn thùng tính từ vách trước, kiện xa cửa nhất, thứ tự dỡ; điểm nào chồng lấn đoạn thùng với điểm
  khác thì nói bao nhiêu cm), `RestraintPanel` ("Ổn định khi phanh và vào cua": kiện dễ đổ, dễ trượt kèm giả định; cảnh báo để chèn buộc, không
  chặn duyệt) — hai panel ở `overlays/PlanIndicators.tsx` —, `AxleLoadPanel` (tải trục trước / sau so giới hạn) và `GravityPanel` (G: cách vách trước, lệch ngang so với giữa thùng, cao
  trên sàn — cùng tập hàng với dấu G, `operations/GravityCards.tsx`). Tab Chỉ số (`panels/PlanMetricsPanel.tsx`) là `metrics` của
  kết quả, bảng chỉ số của phương án, rồi trọng tâm và tải trục ở nhóm Tham khảo. Nguồn số là `planMetricsView` (`plan-metrics-view.ts`): phương án của kho mẫu tính lại bằng
  `planMetricsOf` theo cả bản đang chỉnh tay; phương án máy chủ là `planMetrics` đã lưu, đang có kiện dời / xoay thì màn nói số chưa gồm phần
  chỉnh tay; phương án cũ hay đã chỉnh tay trên máy chủ (`planMetrics: null`) thì nói vì sao không có bảng. Kiện dễ đổ / dễ trượt mang nhãn ở
  dòng của nó trong tab Danh sách (kèm ô lọc "Chỉ kiện dễ đổ hoặc dễ trượt") và một dòng nói khi nào ở thẻ kiện đang chọn. Thanh trên của
  Planner không thêm gì (vẫn đo ở 1.366 px).
- **Thẻ kiện đang chọn** (`panels/SelectedPackagePanel`, số ở `SelectedPackageFacts`): kích thước, khối lượng, thứ tự xếp, thứ tự dỡ, vị trí
  đứng đầu; lỗi ràng buộc, cảnh báo dễ đổ / dễ trượt và "Vì sao đặt ở đây" luôn thấy khi có; kiện gốc, tỷ lệ đỡ đáy, hướng xoay, xếp chồng
  nằm sau nút "Xem thêm" (`aria-expanded`, giữ mở khi chọn kiện khác). Tập trung · Chỉnh sửa · Ghim là **một hàng** đứng ngoài vùng cuộn, chữ
  ngắn kèm tên truy cập đầy đủ; thêm nút vào hàng này phải đo lại ở thẻ 332 px.
- Bản đã duyệt chưa có dời/xoay/ghim (LM-094): không có nút Duyệt, hiện "Đã duyệt lúc HH:mm dd/MM"; có thì "Duyệt bản chỉnh".
  Lý do chặn Duyệt ở tooltip + `aria-describedby` của nút, không in ở thanh. Pha chuyến khác `planning` hoặc thiếu `plans.approve`: không
  Chỉnh sửa, không Duyệt, một dòng lý do (`viewer.lock`). Hộp thông tin chỉ mở từ nút "Chi tiết / Hiển thị" ở góc khung 3D và thẻ kiện
  (`panels/InspectorShell`): từ 1.280 px là hộp **không modal** ở mép phải vùng khung 3D — thanh trên, khung 3D, thanh bước và hàng góc bấm
  được ngay từ lần đầu, bấm ra ngoài không đóng; đóng bằng "Đóng", Esc hoặc bấm lại nút, con trỏ về nút đã mở; vào Chỉnh sửa là đóng. Hẹp hơn
  là tờ modal từ đáy. Hộp là gói tải lười (`inspector-chunk.ts`, tải sẵn lúc rảnh): tab chỉ mở qua `useInspectorTab`, gói chưa về thì chờ rồi
  mới mở, tải hỏng thì toast; panel chỉ có trong hộp thì import từ `InspectorDialog`, không từ phần luôn hiện. Hộp mở thì hàng góc dưới phải lùi sang trái hết bề rộng hộp (`--dur-md`, giảm chuyển động thì nhảy thẳng); chữ trên hàng
  theo bề rộng của chính hàng (container `corner`): hết chỗ thì ẩn chữ của nút phụ trước, rồi chữ của nhóm kiện ghim, rồi tên xe.
  Chỉ **điều phối viên** có `plans.approve` (FE-0-07, D-80): chỉnh tay và Duyệt trong Planner
  (`plannerAccess({ canApprove })`). Đã dời / xoay kiện thì nút chính là "Duyệt bản chỉnh": `approveRevision` của kho áp patch của draft và tạo
  revision **đã duyệt** mới — không có bước lưu bản chưa duyệt. Thiếu quyền (quản lý công ty) là khoá `readOnly`, kể cả ở bản chưa duyệt. Kho ghi
  người bấm Duyệt vào revision (`approvedBy`, seed là điều phối viên) nên nhãn là "Duyệt bởi <tên> lúc …". Liên kết "Tới Thiết lập tối ưu" của
  banner lỗi thời theo `optimization.run` và pha `planning`. E2E của Planner (chỉnh sửa, Duyệt) đăng nhập `dispatcher` — mặc định của `login`.
  Dòng phụ `awaitingApproval` của **chuyến** ("Chờ duyệt", mục 9) là thứ khác với khoá của Planner.
- **Luật duyệt** (FE-5b-08, D-80). Chặn Duyệt: phương án lỗi thời, **còn kiện chưa xếp** (phương án
  vẫn mở xem được, `PlanUnfitNotice` nói vì sao thiếu), lỗi ràng buộc. Tải trục, trọng tâm, kiện dễ đổ / dễ trượt là cảnh báo, không chặn. Tooltip + `aria-describedby` của nút nói **đúng loại lý
  do** — "Chưa duyệt được: còn 2 kiện chưa xếp và 1 lỗi ràng buộc." — ghép từ `blockerSummary` của domain bằng
  `format.list` (`useViewerApproval`); hộp thoại liệt kê từng lý do. **Mức hạn** lấy từ tuyến đã tối ưu của chuyến (`SceneStop.eta`,
  `deadline`, `deadlineStatus` → `deadlineReview`): điểm **sát hạn** chỉ hiện trong hộp duyệt kèm giờ đến dự kiến và hạn, không hỏi thêm;
  có điểm **trễ hạn dự kiến** thì bấm Duyệt mở **bước xác nhận** ngay trong hộp thoại (`LateStopsConfirm`: "Duyệt dù có điểm trễ hạn?",
  liệt kê điểm, giờ đến dự kiến, hạn, kèm MOCK RESULT vì giờ đến là của mock tối ưu tuyến) — "Vẫn duyệt" mới gửi Duyệt kèm `force`,
  "Quay lại" về bước xem xét; mỗi lần mở hộp thoại bắt đầu lại từ bước xem xét. Chuyến không có tuyến thì hộp duyệt không nói gì về
  hạn. Kho kiểm lại tất cả (mục 9): giao diện bị bỏ qua thì Duyệt vẫn bị từ chối; kho từ chối thì toast kèm câu của kho.
- **Thẻ xe và Đổi xe ở Planner** (FE-5b-08, D-80). Xe của phương án đang xem (`sceneModel.vehicle`; Planner máy chủ: `planVehicle ??
  source.vehicle`) là **thẻ xe** ở **góc dưới phải khung 3D**, giữa "Chạy lại giữ ghim" và "Chi tiết / Hiển thị" (`viewer3d/vehicle/VehicleCard`,
  trong `SceneHud` — chỉ ở chế độ Xem), cho **mọi người xem được Planner**, cả quản lý công ty chỉ đọc và chuyến ở mọi pha; **không** nằm trên
  thanh trên: ở 1.536–1.760 px hàng điều khiển không còn chỗ. Từ 1.280 px thẻ là nút kính tối (hàng hết chỗ thì chỉ icon): icon xe + tên xe (`VehicleName`, cắt bằng
  bề rộng tối đa, tên đủ ở `title`) + dòng mono "dài × rộng × cao cm · tải trọng kg"; 768 → 1.279 px chỉ icon, `aria-label` "Xe của chuyến:
  <tên>"; dưới 768 px không có thẻ — cùng bảng số là mục "Xe của chuyến" của hộp Hiển thị (`VehicleSection`). Bấm thẻ mở **bảng thông số xe**:
  Dialog Radix không modal neo phía trên thẻ, nền tối đặc (`--panel-dark`, viền `--border-dark`, không kính), Esc / bấm ra ngoài đóng, con
  trỏ về thẻ, `aria-expanded` trên thẻ. Bảng chỉ có số xe đã khai (`vehicleFacts`, thuần): lòng thùng + m³, cửa sau, khoảng hở (khi > 0), tải
  trọng tối đa, số trục và giới hạn nhóm trước / sau (`axleLoadsOf` không hàng — giới hạn của loại xe, vắng thì tổng tải tối đa các trục;
  không khai giới hạn thì "Chưa khai"; không khai trục thì "Chưa khai trục"), vật cản đếm theo loại. Chân bảng có nút phụ "Đổi xe" chỉ khi
  chuyến Đã lập kế hoạch và người xem có `trips.edit` (người khác không thấy nút, không câu lý do): bảng đóng, hộp `trips/ChangeVehicleDialog`
  — cùng hộp với Chi tiết chuyến (mục 9) — mở, đóng hộp đó con trỏ về thẻ (`ChangeVehicleHost` nhớ chỗ con trỏ lúc mở). Đổi xong phương án
  đang xem thành lỗi thời ngay và thanh lỗi thời ghi "đã sửa Xe (giờ · ngày · người)". Đổi xe không bao giờ là nút chính.
  `e2e/planner-vehicle-card.spec.ts` đo hàng góc ở 768 → 1.536 px, vi / en, có và không có kiện ghim, và 1.280 → 1.920 px khi hộp thông tin mở.
- **Trợ lý AI ở Planner** (chỉ Planner bản máy chủ, nhóm `assistant` nối máy chủ — mục 1 "Trợ lý"). Nút kính "Trợ lý AI" ở cùng hàng góc
  dưới phải khung 3D, ngay trước "Chi tiết / Hiển thị" (slot `assistant` của `SceneHud`; từ 768 px, dưới 1.280 px và khi hàng hết chỗ chỉ ảnh Lumo), không trên
  thanh trên 56 px; chế độ Chỉnh sửa ẩn hàng đó nên không có nút. Khung chat đứng trên hàng nút, từ 1.280 px bên trái cột nổi hoặc hộp thông tin đang mở (thẻ kiện
  đang chọn không bị che). `usePlannerAssistant` đăng ký Planner sau mỗi lần vẽ: chọn kiện theo mã in trên nhãn (tên của placement, chỉ khi
  phương án có đúng một kiện mang mã đó), góc nhìn, bước xếp (đưa mô phỏng về Xếp hàng), chế độ màu; `openTab` mở tab Danh sách của hộp
  thông tin và cuộn tới khối chưa xếp / đã ghim / đã xếp (`leftTab` → `section` của `PackageListPanel`). Planner còn bản chỉnh chưa Duyệt (`editApproval.hasEdits` → `ViewerHandle.hasEdits`, kể cả sau khi bấm "Xem": chế độ về Xem nhưng bản chỉnh vẫn giữ) thì Lumo không tự rời màn để mở màn khác (`viewerEditing` ở mục 1 "Trợ lý"); lệnh giao diện vẫn chỉ phụ thuộc chế độ nên chạy bình thường ở chế độ Xem.
- **Kiện ghim ở Planner** (FE-BL-02). Phương án có kiện ghim thì hàng dưới phải khung 3D có `PinnedRerun` — nhãn "N kiện đã ghim" (biểu tượng
  ghim + chữ) và nút phụ "Chạy lại giữ ghim", bên trái thẻ xe / "Chi tiết" (từ 768 px, dưới 1.280 px và khi hàng hết chỗ chỉ biểu tượng; chọn chỗ này vì thanh trên không còn chỗ và
  cột nổi bên phải che mọi thứ đặt chồng lên trên nó). Cần quyền `optimization.run` và chuyến Đã lập kế hoạch.
  Ghim mới chưa Duyệt thì nút mờ kèm câu "Duyệt bản chỉnh để lưu ghim trước khi chạy lại" trong khung nhỏ ngay trên nhóm: lần chạy lại đọc ghim từ phương án đã lưu. Bấm nút mở
  `/chuyen/:id/toi-uu?giu-ghim=<mã revision>`. Kiện ghim nhận biết bằng biểu tượng ghim **và** chữ "Đã ghim": chip ở dòng của danh sách kiện đã xếp, dòng thứ
  ba của nhãn neo kiện đang chọn, mục "Kiện đã ghim" của danh sách. **Thiết lập tối ưu** có thẻ "Giữ kiện đã ghim" (`SetupPinsCard`, trên ba mục đánh số) khi có gì để giữ —
  kiện ghim của phương án `?giu-ghim=` hoặc `Trip.replan.keep` sau kiện hỏng (phương án thắng): công tắc bật sẵn kèm câu nói nó làm gì (vẫn ba phương án, vẫn một lần chạy);
  bộ ghim không đứng vững thì liệt kê từng lý do bằng `formatIssue` và nút Tối ưu mờ tới khi tắt công tắc; kiện đã xếp không giữ được (`replan.blocked`) thì chỉ có
  câu nói những kiện nào và lần chạy là bình thường. `runOptimization` từ chối bộ ghim hỏng (`PINNED_SET_INVALID`) trước khi giữ credit. Lần chạy giữ ghim ghi "Giữ N kiện đã
  ghim" ở phần gập cuối lịch sử của Thiết lập tối ưu và "Chi tiết lần chạy" của màn So sánh (`OptimizationRun.pinnedCount`). Endpoint BE: ghim `POST /api/load-plans/{id}/pin`, `DELETE …/pin/{placementId}`, chạy lại `POST …/rerun`.
- Planner mặc định ưu tiên scene với HUD gọn; thông tin kiện, tải trục, màu/slice và lớp phân tích nằm trong inspector mở theo nhu cầu. Double-click focus giữ góc nhìn; Esc hoặc “Xem toàn xe” thoát focus. Theo bước là tùy chọn, tạm dừng khi người dùng tự điều khiển camera. Chọn blocker không đổi target dỡ; có đường quay lại target.
- Nhãn hai dòng "Cửa sau / Hướng dỡ" (`operations/OperationsCues`) neo trên sàn sau cửa kèm mũi tên; nhìn từ trên xuống thì mặt cửa chiếu trùm qua điểm neo, nên nhãn dời theo hướng dỡ ra ngoài mặt cửa để không che kiện cuối (hàm thuần `rear-door-cue.ts`), góc khác giữ nguyên. Nhãn đứng dưới mọi nút nổi trên khung (`zIndexRange` 0). Viền/nhãn selected/current/next/hover là tập nhỏ cố định; kiện vừa được chọn có một nhịp sáng một lần (viền nở 3 cm mỗi phía rồi về, 480 ms, `scene/select-pulse.ts`; đổi kiện mới chạy lại, giảm chuyển động thì không có; cùng các `Line` đó, không thêm draw call); `SceneCallout` giữ nhãn trong khung và đường chỉ dẫn neo đúng vị trí 3D; các nhãn của một khung **tránh nhau và tránh chính kiện chúng chỉ tới** (`scene/callout-registry.ts` ghi chỗ từng nhãn mỗi khung hình được vẽ, hàm thuần `placeCallout` ở `scene/callout-layout.ts` chọn chỗ, có test): chỗ đang đứng còn dùng được thì nhãn đứng yên, không nhảy qua lại khi xoay camera; không chỗ nào trống thì lấy chỗ đè ít nhất. Nhãn trỏ vào một kiện truyền `subject` (kích thước kiện). Editor có ba hướng đo, mặt phẳng kéo, tối đa ba mặt snap và bốn vùng overlap bằng hai InstancedMesh phụ cố định. Geometry/nhãn của preview cập nhật imperative, không đưa pointer frames qua React. Phone giữ trạng thái/snap/invalid, lược nhãn đo phụ để dành chỗ cho kiện.
- Xem trước 3D ở form xe (LM-042): `fleet/VehiclePreview.tsx` lo `useWatch` + debounce 250 ms + `previewVehicle` (chỉ phần hình học hợp lệ, không thì giữ hình cũ), rồi lazy-load `viewer3d/VehiclePreviewViewer`: `SceneCanvas` không kiện với `specView` — tier `balanced` cố định ở DPR màn hình (tối đa 2×; `?debug&quality=` khoá tier khác), có cabin, bánh, khung gầm, thùng sáng hơn (`sceneMaterials(lift)`) và không có nhãn "Cửa sau / Hướng dỡ". **Mọi số có hình đều vẽ đúng số đang nhập**: vách sau có ô cửa đúng rộng × cao (`doorOpening`: trụ cửa và phần vách trên cửa, cánh cửa bản lề ở mép ô), đường kích thước dài · rộng · cao, viền ô cửa và vị trí từng trục đã khai đo từ vách trước (`VehicleSpecMarks` — mọi đoạn thẳng trong **một** `Line`, một draw call; hình học thuần ở `scene/vehicle-spec-marks.ts`), bánh xe vẽ tại `positionXCm` của trục đã khai (`previewVehicle` đưa trục vào hình; chưa khai trục thì bánh là minh hoạ và bảng số nói rõ). Nhãn là DOM neo vào đường; góc nhìn cố định ẩn nhãn nằm dọc tia nhìn (`HIDDEN_SPEC_LABELS`), tự xoay thì hiện lại; đang làm nổi một vật cản thì chỉ còn nhãn của vật cản (`ObstacleCallout`). Dưới hình là bảng số DOM `fleet/VehiclePreviewReadout` (lòng thùng + m³, cửa + kiện lọt tối đa theo khoảng hở, tải trọng, số vật cản, trục) — tải trọng và khoảng hở không có hình nên chỉ có ở đây (`previewFacts`). Bốn góc nhìn (Góc chéo · Bên hông · Cửa sau · Trên) là thanh kính tối (`GlassSegmented`) nổi ở mép trên **trong** khung hình (lớp phủ `pointer-events-none`, chỉ nhóm nút nhận bấm; khung hẹp là lưới hai cột; 44 px, 56 px trên máy cảm ứng), nên khung của nơi gọi phải `relative`; bấm lại góc đang chọn canh lại khung (`fitRequest`). Camera chừa đúng phần thanh chiếm (`useTopBarInsets` đo → `frameInsets` của `SceneCanvas`), nên xe và nhãn kích thước nằm dưới thanh. Camera canh theo các điểm hình thật sự chạm tới và dời tâm nhìn cho hình nằm giữa phần khung còn trống (`specFramePoints` + `fitInsetFrame` ở `scene/frame-fit.ts`, thuần) — chỉ phụ thuộc kích thước lòng thùng, nên camera chỉ canh lại qua `frameVehicle` khi kích thước đó đổi; kho, tài xế vẫn canh theo hộp bao quanh tâm thùng (Planner: mục "Khung nhìn của Planner"). Làm nổi vật cản từ ngoài canvas đi qua `highlightedObstacleId`/`onObstacleSelect` của `SceneCanvas`: `setColorAt` màu `--highlight`, không thêm draw call. Không có `WebGLRenderingContext` (jsdom) thì chỉ vẽ phác thảo SVG, không tải chunk 3D.
- Three của kho và driver được lazy-load từ `viewer3d`. Driver chỉ tải khi mở “Xem vị trí hàng”; mô phỏng không đánh dấu giao hàng và không có editor. Phone dùng panel dưới/drawer, nút thao tác 56px, không phụ thuộc hover/gizmo nhỏ.
- Khung 3D trang giới thiệu (`LandingStageViewer`, chế độ `landing` của `usePerformanceFlags`) dùng cùng `SceneCanvas` với hai tuỳ chọn chỉ nó
  bật: `interactive={false}` (phần tử bọc canvas `pointer-events: none`, `touch-action: pan-y` — cuộn trang đi xuyên qua, camera chỉ đổi theo
  `preset`) và `frameZoom` (camera đứng gần hơn khung vừa khít, chuyển cho `CameraRig` qua `zoom`). Mặc định của cả hai giữ nguyên Planner, kho,
  tài xế và form xe. Số kiện hiện ra theo thời gian thật do hàm thuần `landing-fill.ts` tính.

### Ảnh xem trước tĩnh dùng SVG, không dùng Three.js

Ảnh nhỏ, không xoay được thì vẽ bằng SVG đẳng cự qua `lib/isometric.ts` — nhẹ hơn
nhiều và không kéo Three.js vào chunk. Đang dùng ở: hình thùng xếp dần của hộp thoại chạy tối ưu
(`optimization/run-stage`, mục 6 "Không bịa số"), ảnh thu nhỏ phương án (`components/PlanThumbnail`, màn so sánh phương án), hình minh hoạ hướng đặt kiện ở kho, skeleton lúc
đang tải Three.js, hình minh hoạ màn đăng nhập và sơ đồ tuyến ở chi tiết chuyến (`trips/RouteDiagram.tsx`, LM-097).
Hình chỉ cần hình học thì lấy toạ độ mặt qua `boxFacePoints` / `shellFacePoints` và tô bằng class token (`fill-azure-500`), không đưa mã hex
vào component.

Chỉ dùng Three.js khi người dùng **cần xoay hoặc bấm vào vật thể**.

Bản đồ địa lý (FE-4b-07): `components/map/RouteMap` vẽ kho, điểm giao (màu điểm giao kèm
số), đường tuyến và vị trí xe bằng MapLibre GL. Cùng lối với khung 3D: không có WebGL (jsdom) thì chính `RouteMap` vẽ sơ đồ SVG từ cùng
dữ liệu và không tải chunk bản đồ; hình luôn `aria-hidden`, nội dung tương đương là danh sách điểm `sr-only`. Mốc là phần tử DOM của React,
không dùng sprite hay font của style nền. Chi tiết chuyến (FE-4b-09) đặt `RouteMap`
cạnh danh sách điểm giao (`trips/RouteDiagram.tsx`: kéo đổi thứ tự, lọc bảng kiện) từ 1.024 px, cao theo danh sách, hẹp hơn thì ngay dưới, trong cùng card: kho rồi các điểm
**có toạ độ** theo thứ tự đi; điểm chưa có toạ độ không có trên bản đồ. Đường của tuyến: chuyến của máy chủ vẽ theo
polyline của tuyến đã lưu (`GET /api/trips/{id}/route-plans/active`, `route-plan-api.ts`), chưa có tuyến (`ROUTE_PLAN_NOT_FOUND`) hay chuyến
của kho mẫu thì nối thẳng kho → điểm giao; đọc tuyến lỗi thì màn nói ra. **Không gọi dịch vụ chỉ đường công khai nào** (toạ độ của khách
chỉ đi tới máy chủ của mình qua `api-client`).

## 8. Chuyển động

| Tình huống | Thời lượng | Easing |
|---|---|---|
| Hover, nhấn nút | 120ms | standard |
| Toast vào / ra | 200 / 150ms | decelerate / accelerate |
| Panel chi tiết trượt | 280ms | decelerate |
| Modal mở | 220ms | standard |
| Kéo thả sắp xếp | 200ms | standard |
| Chuyển góc camera 3D | 500ms | decelerate |
| Thùng đổi cỡ khi đổi xe | 500ms | decelerate |
| Mở Planner: camera lia từ xa vào góc nhìn (chỉ tier high) | ~1,1 s, một lần | tắt dần |
| Cửa sau mở (hai cánh so le 18 %, bửng, cửa nâng) | 800ms | nhanh rồi hãm, quá đà ≤ 3 % |
| Kiện rời thùng khi dỡ | 700ms | nhấc, tăng tốc, hãm, mờ dần ở cuối |
| Xoay camera một vòng (Planner) | 9 s, tốc độ đều | — |
| Một bước phát lại xếp hàng | 400–700ms | decelerate |
| Kiện vào thùng khi Planner đang phát | ~0,9 khoảng chờ tới bước sau, 400–4.000 ms | giảm tốc theo đường cong |
| Nhịp sáng khi chọn kiện (viền 3D) | 480ms, một lần | nở rồi về |
| Kiện thả sai chỗ trượt về chỗ cũ (chỉnh tay) | 180ms | decelerate |
| Viền đỏ của kiện đang vướng khi thả sai | 480ms, một lần | sáng rồi tắt |
| Nhịp sáng mọi kiện của điểm giao vừa xếp xong | 480ms, một lần | sáng rồi tắt |
| Máy quay lùi khi phát xong lượt xếp | 500ms, một lần mỗi phiên | decelerate |
| Cửa sau khi Duyệt: đóng · đứng đóng · mở | 800 · 1.200 · 800ms, một lần | như cửa mở lúc vào cảnh |
| Chạy giả định (Planner): một chặng đường / dỡ một điểm | 5,8 s / tối đa 3,6 s | kịch bản `drive-timeline.ts` |
| Cảnh kho màn đăng nhập (video lặp, có nút dừng) | 8 s, liên tục khi trong khung nhìn | — |
| Đường đăng ký: xe chạy tới mốc mới, vạch đã đi dài ra | 900ms, một lần mỗi bước | nhanh dần rồi hãm |
| Đăng ký: thẻ của bước hiện ra · dấu "Đã thanh toán" | 350 · 300ms, một lần | decelerate |
| Thẻ đăng ký ở màn đăng nhập khi rê / focus: tờ lịch lật · đường và bánh xe chạy | 350ms một lần · chỉ trong lúc rê | decelerate · đều |
| Pha "đang tính" của bản thử (đọc 450 ms, mỗi phương án 750 ms, so sánh 300 ms) | 3 s | — |
| Dựng phương án của bản thử (một thẻ: kiện rơi 1 s + 300 ms; ba thẻ so le 350 ms) | ~2,7 s cả lượt | decelerate |
| Hộp chạy tối ưu: khối mẫu rơi vào thùng (mỗi khối 380 ms) | ≤ 900 ms cả lượt | decelerate |
| Hộp chạy tối ưu: khối co theo chiều dài mới / kiện thật sang chỗ mới | 500 / 400 ms | standard |
| Hộp chạy tối ưu: vệt sáng qua thùng mỗi lần số lượt tìm tăng | 900ms, một lần | tốc độ đều |
| Hộp chạy tối ưu: số đếm lên / đoạn mới của đường kết quả / dấu tích của bước | 500 / 300 / 200 ms | decelerate |
| Hộp chạy tối ưu: cảnh kết (thẻ phương án so le 250 ms) rồi mở So sánh | ≤ 1,75 s | decelerate |
| Bảng giá: xếp kiện vào ba thùng lần đầu (kiện rơi 380 ms, một thùng ~0,8 s, so le 300 ms) | ~1,5 s cả lượt | decelerate |
| Bảng giá: kiện thêm khi kéo thanh | 220ms | decelerate |
| Bảng giá: viền gradient AI của thẻ hạng AI | 9 s một vòng, liên tục khi trong khung nhìn | tốc độ đều |
| Số ở ô số liệu lăn, thanh mức của số liệu tĩnh (`ProgressBar grow`) | 500ms, một lần | decelerate |
| Phần gập mở / đóng (`FoldMotion`) | 250ms | standard |
| Thân bảng khi tập dòng đổi (`useRowsFade`: lọc, đổi trang) | 150ms, chỉ độ mờ | standard |
| Tờ trượt từ đáy mở / đóng | 320 / 200ms | decelerate / accelerate |
| Biểu đồ bảng điều khiển | 500ms, một lần | ease-out |
| Dấu xong việc (duyệt phương án, xếp xong, giao xong; `DoneMark`) | 500ms, một lần: đĩa rồi nét tích | decelerate |

Ở Planner, **khoảng chờ giữa hai bước** đi theo thời gian thật ước tính ÷ hệ số (mục 7 "Operations"), không theo bảng này. Khi đang phát,
kiện vào thùng từ cửa sau (mọi tier) kéo dài ~0,9 khoảng chờ đó (kẹp 400–4.000 ms) để cảnh không đứng im giữa hai bước; hình rơi ngắn (500 ms) của màn khác, kiện
rời thùng (700 ms; màn tài xế và phương án mẫu 520 ms) và bước người dùng tự bấm (600 ms) vẫn trong 400–700 ms và không đổi theo hệ số.

Bắt buộc hỗ trợ `prefers-reduced-motion`: mọi thời lượng trên 200ms rút về 100ms, tắt chuyển động lớn.

**Trang giới thiệu** (`features/marketing/reveal`; token `--dur-reveal`, `--dur-reveal-long`, `--dur-odometer`, `--dur-pose`,
`--reveal-rise`, `--stagger-word`, `--stagger-item` ở `index.css`): chuyển động chỉ bật khi có `IntersectionObserver`, `matchMedia` và
người xem không chọn giảm chuyển động (`data-motion="on"`; `/bang-gia` cũng bọc `RevealProvider`); tắt, hay nằm ngoài `RevealProvider`, thì mọi thứ ở trạng
thái cuối ngay từ đầu và DOM là chữ thường — **không bao giờ có nội dung ẩn chờ chuyển động**. Mỗi cổng mở một lần khi khối vào khung
nhìn (ba ngưỡng 0, 0,07, 0,15; khối cao hơn khung nhìn dùng `Reveal at={0.07}`), cuộn ngược không chạy lại; phần tử nhận focus và trang in
hiện ngay trạng thái cuối. Chữ tách để chuyển động (`split-text.ts`) giữ tên truy cập: một bản `sr-only` và một bản `aria-hidden` — test
vẫn đọc tiêu đề bằng `exact: true`. Đoạn văn dài nhô lên cả khối (`RevealWords mode="ink"`), không tô từng từ; hiệu ứng mới trên chữ chỉ
dùng opacity / transform. Mỗi chuyển động tự chạy xong trong 1,5 giây; chuyển động theo cuộn không tự chạy.

**Bảng giá** (`pricing.css`): chuyển động chính là lượt xếp kiện — lần đầu khu thẻ vào khung nhìn (cổng `RevealProvider` trên lưới,
`useTruckPhase` của `PricingPage`), ba thùng lần lượt nhận kiện rơi từ trên vào theo thứ tự xếp; sau đó kéo thanh thì kiện mới hiện trong
220 ms, kiện cũ không chạy lại (mỗi kiện chốt cách hiện lúc dựng, `PlanTruck`). Không còn `Reveal` rải rác trên thẻ hay khối "Gói nào cũng
có". Chip hạng Toàn diện AI có ánh lấp lánh quét một lần (1,1 s) khi khu thẻ hiện ra và mỗi lần rê chuột lên thẻ. **Viền gradient AI xoay và
WCAG 2.2.2** (chủ sản phẩm muốn viền xoay liên tục, 05/12/2026): viền là hoạ tiết trang trí mảnh (3 px), không mang thông tin; nó chỉ xoay
(9 s một vòng, chậm, đều) khi **thẻ ở trong khung nhìn** (`data-in-view`, ra khỏi khung nhìn là dừng) **và** người xem không chọn giảm chuyển
động; **rê chuột hay focus vào trong thẻ thì đứng yên** (đang đọc giá, đang bấm nút thì không có gì chạy cạnh chữ); tab ẩn thì trình duyệt tự
dừng. Đây là lựa chọn có chủ ý: theo đúng chữ của 2.2.2, chuyển động tự chạy quá 5 giây cần một cách dừng bền (nút); ở đây cách dừng là giảm
chuyển động của hệ điều hành, rê chuột / focus, hoặc cuộn thẻ khỏi khung nhìn — chưa có nút dừng riêng. Có phản hồi về khả năng truy cập thì
thêm nút "Dừng hiệu ứng" hoặc đổi về quay một vòng.

## 9. Quy ước code

```
Component React     PascalCase, file trùng tên component   LoadPlanViewer.tsx
Hook                bắt đầu bằng use                       useOptimizationJob
Hàm xử lý sự kiện   tiền tố handle                         handleApprovePlan
Biến, hàm           camelCase
Type, Interface     PascalCase, không tiền tố I            Placement, VehicleSpec
Hằng số             UPPER_SNAKE_CASE
Đường dẫn route     slug tiếng Việt không dấu              /chuyen/:tripId/phuong-an
```

Commit theo Conventional Commits: `feat(viewer3d): add cross-section slider`.

- TypeScript strict. Không `any`. Không `@ts-ignore`. Khi thư viện bắt buộc phải có kiểu lỏng, lấy kiểu từ chính thư viện (`TableOptions<...>['columns']`) thay vì tự viết `any`.
- Không gọi API trực tiếp trong component.
- Màn trong `AppShell` mà kho/tài xế cũng mở (hồ sơ) dùng `pointer-coarse:h-14 pointer-coarse:text-body-lg` cho ô nhập và nút, không ép
  56 px trên desktop (LM-096).
- Hộp thoại có `<form>` riêng không đặt trong `<form>` khác của cây React — portal không chặn sự kiện submit lan theo cây React (LM-089).
- Mọi form dùng react-hook-form + zod schema, không tự quản state form. Đọc giá trị đang nhập bằng `useWatch`, **không** dùng `form.watch()` trong thân render — React Compiler không memo được và sẽ cảnh báo.
- Không dùng `localStorage`. Chế độ kho mẫu giữ phiên đăng nhập trong `sessionStorage`; chế độ Keycloak không giữ phiên ở app (xem dưới).

### Nối backend

App nối backend **từng phần**, mặc định vẫn chạy hoàn toàn trên kho mẫu — dev, CI, E2E và test không cần backend.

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
- **Chỉ `lib/api-client.ts` gọi `fetch` tới backend** (`api()`): gắn token của phiên, giới hạn thời gian, mở phong bì
  `{ success, code, message, data, errors }` và đổi thất bại thành `ApiError` có mã. Màn không hiện thông điệp thô của máy chủ. Tới Keycloak
  chỉ `features/auth/keycloak-token-api.ts` gọi `fetch` (token, làm mới, đăng xuất, mã đăng nhập của trang Keycloak). `api-client.ts` còn
  `apiFetch` / `apiFetchBlob` — lớp tương thích cho code của nhánh nhóm (trả cả phong bì), cùng token, giới hạn thời gian và `ApiError`.
- **Hai lối nối backend cùng tồn tại** (gộp `feat/auth-keycloak`, 05/11/2026): màn nhóm đã nối sâu (chuyến, yêu cầu giao, loại xe, loại kiện, kho
  kiện, gói cước / dùng thử, công ty, hỗ trợ, liên hệ) có bản máy chủ ở `features/<tên>/backend/`; route chọn `usesBackend('<nhóm>') ? <bản máy
  chủ> : <bản kho mẫu>`, nên kho mẫu, CI và E2E chạy như cũ. Code nhóm hỏi "đã đăng nhập bằng máy chủ chưa" qua `isAuthenticated()` /
  `getCachedCurrentUser()` (`auth-api.ts`: mã người dùng, mã công ty của **backend**). Màn mới nối backend theo lối `-api.ts` + `usesBackend`.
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
- **Khi đăng nhập bằng backend mà dữ liệu còn là kho mẫu:** kho mẫu được đặt phiên của tài khoản mẫu cùng vai trò, nên chuyến, xe,
  kiện trên màn là của Long Bình; tên, email, vai trò là của backend. Màn đăng nhập nói rõ điều này — chỉ khi một trong `trips`, `fleet`, `packages` còn là
  kho mẫu (`SAMPLE_DATA_ON_SCREEN` ở `LoginPage`); cả ba nối máy chủ thì không có câu đó. Feature nào nối backend thì dữ
  liệu của nó đi theo token.
- Nối một feature: viết thân hàm trong `-api.ts` của nó bằng `api()` và đổi DTO của backend sang kiểu của app ngay tại đó; kiểu DTO
  không đi ra khỏi `-api.ts` (hoặc file `*-dto.ts` chỉ `-api.ts` import). Đọc controller và DTO thật ở repo backend trước, không đoán. Mỗi
  hàm nối có test với `fetch` giả: `vi.mock('@/lib/backend-config', …)` bật đúng nhóm, `fetch` giả qua `src/test/fake-backend.ts`
  (`stubBackend`, `envelope`, `page`); test màn ở chế độ backend đặt tên `*.backend.dom.test.tsx`.
- **Công cụ chung:** `api()` có `get` / `post` / `put` / `patch` / `delete` (mở phong bì, trả `data`; tuỳ chọn `signal` — nơi gọi huỷ thì lời hứa
  bị từ chối bằng lý do huỷ, không phải `ApiError`, như `signal` của TanStack Query), `getRaw` (cả thân), `postForm`
  (multipart), `download` (Blob); `fetchAllPages` (`lib/api-page.ts`) chỉ trả T[] khi xác nhận đủ trang; chạm cap (mặc định50, size200) hoặc metadata sai/mất/mâu thuẫn thì throw, không trả partial như complete. Endpoint unpaged đã xác minh phải opt-in `allowUnpaged:true`. Preview cố ý chỉ đọc trang đầu dùng `fetchFirstPage` và cờ `complete`; không dùng preview thiếu trang để kết luận một mã không tồn tại. Không thay tenant/auth hoặc tự tăng cap.
  (multipart), `download` (Blob); `fetchAllPages` (`lib/api-page.ts`) đọc đủ mọi trang rồi màn lọc, sắp, phân trang ở client như với kho mẫu —
  quá `maxPages` mà máy chủ chưa báo trang cuối là lỗi `LIST_TOO_LONG`, không cắt im lặng; chỉ đọc phần đầu thì gọi kèm `truncate`.
  Mã số của backend thành chuỗi (`String(id)`) ngay ở DTO. Mốc giờ qua `isoFromBackend` (`lib/backend-time.ts`): `LocalDateTime` không múi
  giờ là giờ Việt Nam (ngày và giờ ngăn bằng `T` hay dấu cách — `@JsonFormat("yyyy-MM-dd HH:mm:ss")`), `Instant` có `Z`; so sánh mốc giờ bằng `backendTimeMs` (`NaN` khi không đọc được) — không tự nối `+07:00` vào chuỗi của máy chủ
  (Safari đọc ra `NaN` với dạng có dấu cách hay thiếu giây). Phong bì lỗi có `code` (tên `ErrorCode` của backend) thì
  giữ mã đó; không có `code` (backend cũ, và vài lỗi backend còn bắt riêng) thì `api-client` đổi 400 (và 422) / 402 / 404 / 409 sang
  `BAD_REQUEST`, `PAYMENT_REQUIRED`, `NOT_FOUND`, `CONFLICT` (`codeOfStatus`); chỗ một mã HTTP chỉ có một nghĩa thì `withBusinessCode` đổi sang
  mã nghiệp vụ — chỉ khi không có mã. Câu của mọi mã ở nhánh `apiErrors`, màn hiện bằng `dataErrorMessage`; mã app chưa có câu thì câu theo
  loại lỗi HTTP, không phải câu "có lỗi" chung.
- **Phần backend chưa có thì ẩn** (D-20): mỗi nhóm khai một bảng việc làm được theo nguồn — `PACKAGE_POOL_SUPPORT`, `BILLING_CAPABILITIES`,
  `CONTACTS_SOURCE`, `SUPPORT_SOURCE`, `DRIVER_CAPABILITIES`, `WAREHOUSE_CAPABILITIES`, `DASHBOARD_CAPABILITIES`, `MONITORING_CAPABILITIES` (`useMonitoringCapabilities`), `TRIPS_CAPABILITIES` (`useTripsCapabilities`),
  `REGISTRATION_CAPABILITIES` (`useRegistrationQuery`) — component đọc bảng đó qua file hook để bỏ cột, nút, mục; hàm `-api.ts` của việc
  chưa có không gọi mạng (của tài xế thì từ chối `NOT_SUPPORTED`). Không vẽ số 0 hay ô trống thay dữ liệu backend không trả.
- **Người dùng, công ty, hồ sơ** (`users`, `companies`): màn Người dùng đọc ghi `/api/users*`, bỏ kho và lần hoạt động (backend không có);
  Nhật ký đọc `GET /api/audit-logs` theo trang của máy chủ (`ServerAuditLogPage`; bộ lọc `tu`, `den`, `nguoi-lam`, `hanh-dong`, `cong-ty`, `q`;
  không tóm tắt, không sắp xếp, không liên kết đối tượng — cột Đối tượng ghi mã chuyến `entityCode` khi máy chủ trả, không thì mã số; mã hành động
  dịch ở nhánh `serverAudit` (`SERVER_AUDIT_ACTIONS`, gồm `STOP_ARRIVED`, `DELIVERY_PROOF_ADDED`, `TRIP_STOP_ORDER_CONFIRMED` và bảy mã `USER_*` của tài khoản), mã lạ hiện nguyên mã); `/ho-so` tự sửa họ tên, số điện thoại
  (`PUT /api/users/me`) và đổi mật khẩu (`POST /api/users/me/change-password`) theo nguồn của phiên, hồ sơ đọc lại `GET /api/users/me` lúc mở màn (thông
  tin công ty của thẻ Công ty nằm ngay trong đó), lối "Quên mật khẩu?" mở `/quen-mat-khau`; `userFromBackend` không chép kho của tài khoản mẫu. Màn Công ty đọc `/api/companies`, `/api/contracts` (cột gói), `/api/users`
  (số người dùng); tạo công ty rồi tạo quản trị đầu tiên bằng `POST /api/users` (hai lượt gọi); tạm dừng / mở lại bằng `PATCH …/status`; bỏ
  địa chỉ, điện thoại, kho xuất phát. **Yêu cầu dùng thử** (`TrialRequestsPage`): mỗi dòng một chip trạng thái kèm một dòng phụ (ai duyệt, ai tạo tài
  khoản, hoặc rà soát tự động đạt / không đạt), nút của dòng là nút phụ mở hộp chi tiết; nút chính (duyệt, tạo tài khoản) chỉ ở hộp đó; bảng
  không cuộn ngang ở 1.366 px. **Thông tin công ty `/cong-ty`** (`companyProfile.manage`): kho mẫu `getCompanyProfile` (công ty của
  phiên) / `updateCompanyProfile` (chỉ quản trị công ty; tên, địa chỉ, số điện thoại; ghi `company.updated { fields }`, không đổi thì không
  ghi); backend `GET` / `PATCH /api/company/profile` chỉ sửa tên và email nhận hoá đơn, mã, mã số thuế, trạng thái chỉ đọc.
- **Gói cước và credit** (`billing`; `lib/billing-backend-api.ts`): backend chỉ trả gói `ACTIVE`; huỷ gói
  (`POST /api/subscription/cancel`, quản trị công ty) chỉ tắt `autoRenew`: `ACTIVE` + `autoRenew = false` vẫn đọc là đang hiệu lực (gia hạn, nâng
  hạng như thường), thẻ gói chỉ thêm dòng "Đã huỷ gia hạn, dùng được tới …"; Ultimate không giới hạn credit. Giá và luật credit **đọc từ máy chủ** `GET /api/credits/pricing`
  (`getCreditPricing`; app không giữ giá nào): hạng tính giá, giá một credit khi nạp, credit một lần tối ưu, số nạp ít nhất, gói hết hạn thì
  không nạp được (`topUpAllowed` — hộp nạp mờ nút kèm lý do; gói hết hạn giữa lúc hộp đang mở thì máy chủ từ chối 409
  `SUBSCRIPTION_EXPIRED`, câu lỗi hiện ngay trong hộp và gói, điều kiện nạp đọc lại); hộp nạp đọc qua `useTopUpTermsQuery` (`getTopUpTerms`), thẻ Credit của Thiết lập
  tối ưu lấy credit một lần chạy từ đó; `rerunOptimizationCost` (credit một lần chạy lại với hạt giống mới) vắng — máy chủ cũ — là `null` và
  không có nút "Chạy lại tối ưu" (`OptimizationCredit.rerun`). Gói đã hết hạn (`subscriptionStatusOf` là `EXPIRED`: máy chủ báo `EXPIRED` / `CANCELLED`, hoặc
  `ACTIVE` đã quá hạn) thì công ty bị **khoá theo gói cước** (mục 1): điều phối viên không tới được Thiết lập tối ưu, nên nhánh hạng Cơ bản
  (`basicOnly`) của `fetchBackendOptimizationCredit` chỉ còn chạy khi gói hết hạn giữa phiên, trước lần đọc hồ sơ kế tiếp. **Gia hạn** (`renewal`): `GET /api/subscription/renewal` nói gói vừa dùng, có gia hạn được không (lý do
  `NO_SUBSCRIPTION | CANCELLED | TRIAL | NOT_DUE`) và thanh toán gói đang chờ — banner kèm nút Trả mở `/thanh-toan/ket-qua`; gói đã hết hạn có
  nút "Gia hạn gói …" (`POST /api/subscription/renew`, kể cả gói đã ngừng bán; 409 `SUBSCRIPTION_NOT_RENEWABLE`), gói còn hiệu lực vẫn gia hạn ở
  thẻ Gói hiện tại.
  `BILLING_CAPABILITIES`: kho mẫu có lịch sử thanh toán, `/thanh-toan/gia-lap`, "Tự gia hạn"; backend có hoá đơn, `/thanh-toan/ket-qua` và gia hạn
  gói đã hết hạn.
  Thanh toán luôn gửi `gateway: 'MOCK'`; `paymentUrl` của backend là endpoint JSON `/api/payment/mock-checkout?txnRef=…`, không chuyển hướng:
  app mở `/thanh-toan/ket-qua?ma=<txnRef>&loai=goi|credit`, chỉ nút "Xác nhận thanh toán" gọi endpoint đó, rồi **đọc lại sự thật từ backend**
  (nạp: sổ cái có `PURCHASE` cùng tham chiếu; đăng ký: `/api/subscription/current` là `ACTIVE`), không tin tham số URL. Danh mục gói đọc mọi gói
  kể cả gói đã ngừng bán (`GET /api/subscription/plans?paged=true`, `listAllPlanDtos`; không `paged` là chỉ gói đang bán — bảng giá công
  khai); công tắc bán, thêm gói vào hạng nào cũng được, mỗi hạng một gói đang bán (409 `SUBSCRIPTION_TIER_ALREADY_EXISTS` khi tạo, bật bán);
  xoá gói còn công ty đang dùng là 409 `PLAN_IN_USE`; Ultimate không có công tắc "không giới hạn" (`PLAN_CATALOG_CAPABILITIES`); sửa là đọc
  rồi ghi cả bản ghi. Lần chạy tối ưu trừ credit ở
  máy chủ khi nhóm `trips` nối backend; nhóm `trips` còn kho mẫu thì lần chạy là mock và trừ credit ở kho mẫu.
- **Liên hệ của khách, yêu cầu hỗ trợ** (`contacts`, `support`): form công khai gửi `POST /api/contact-guests` không token (mã gói chỉ gửi khi
  là số của backend); `/lien-he-khach` đọc `GET /api/contact-guests`, lưu `PATCH …/{id}` — bỏ người nhận việc là cờ `unassign: true` (máy chủ
  bỏ qua `assignedToId: null`), người nhận ngoài hai vai trò xử lý là 400 `CONTACT_ASSIGNEE_INVALID`; người nhận việc được đọc ở
  `GET /api/contact-guests/handlers` (quản trị hệ thống, hỗ trợ khách hàng đang hoạt động). Yêu cầu hỗ trợ:
  `GET`, `POST` (Kỹ thuật → `SYSTEM_BUG`, Thanh toán → `BILLING`; `ALGORITHM_ERROR` đọc là Kỹ thuật), `PATCH …/{id}` chỉ gửi `status`;
  trao đổi ở bảng của máy chủ: `GET` / `POST /api/support-tickets/{id}/replies` (`{ message }`, trả cả yêu cầu lẫn trao đổi; trả lời yêu cầu Đã
  giải quyết thì mở lại, đội hỗ trợ trả lời yêu cầu Mở thì sang Đang xử lý; yêu cầu Đã đóng là 409 `SUPPORT_TICKET_CLOSED`). Danh sách không
  mang trao đổi nên màn đọc trao đổi riêng cho đúng các yêu cầu đang vẽ (`useTicketThreadsQuery`, `SUPPORT_SOURCE.threads`: yêu cầu của mình ở
  hộp thoại, yêu cầu của công ty đang chọn ở `/ho-tro`); trao đổi cũ trong `resolutionNote` chỉ còn là giá trị tạm của danh sách. Giờ hoạt động
  gần nhất là `updatedAt` của máy chủ. `SUPPORT_SOURCE` thêm trạng thái `RESOLVED`, bỏ danh bạ công ty. `ticketsToDisplay` chỉ
  chọn yêu cầu để vẽ (hỗ trợ khách hàng thấy hết, người khác chỉ yêu cầu của mình) — **bộ lọc hiển thị, không phải kiểm quyền**: quyền xem
  do backend quyết.
- **Kho kiện** (`packages`; DTO và đổi mm ↔ cm chỉ ở `package-pool-dto.ts`): máy chủ cho nhân viên kho, điều phối viên, quản lý công ty đọc
  kiện và loại kiện (`GET /api/packages`, `GET /api/package-types`) — đúng ba vai trò có `packages.view` (`packagePoolReachable`); thêm, sửa, xoá,
  nhập file kiện cho nhân viên kho và điều phối viên (nút ghi của màn vẫn theo `packages.manage`), ghi loại kiện cho nhân viên kho. Điểm đến và
  chuyến của kiện chỉ có ở `GET /api/packages/scan/{qrToken}`, mã QR phân biệt hoa thường nên luôn gửi chữ thường (`toBackendToken`). Nhập
  file qua máy chủ (xem trước, xác nhận, tối đa 1 MB, mẫu `.xlsx`; 400 không mã của bước xem trước là `IMPORT_FILE_REJECTED`); nhãn in
  là file PDF máy chủ dựng (1–200 kiện), trang nhãn chỉ xem trước và tải đúng file đó (nút "Tải file PDF"); `?chuyen=<mã chuyến>` là PDF mọi kiện chuyến đang giữ
  (`GET /api/packages/export/labels/trip/{tripId}`; chuyến chưa có kiện `TRIP_HAS_NO_PACKAGES` thì trang nói rõ thay cho lỗi; mở từ nút "In nhãn QR" của Chi tiết chuyến máy chủ theo
  `labels.print`, chuyến chưa huỷ và đã có điểm giao). Chỉ xoá kiện Đã
  nhập; không liên kết tới chuyến.
  Nối backend thì route dựng thẳng Kho kiện, Loại kiện, In nhãn của `package-pool/backend/`; `package-pool-api.ts` chỉ còn nhánh máy chủ
  cho tìm nhanh và Tra cứu kiện (đọc kiện, loại kiện, quét, gỡ cờ, báo tìm thấy — `PACKAGE_POOL_SUPPORT` là `fullSize`, `tripLinks`,
  `numericIds` của Tra cứu kiện). Máy chủ không trả nguồn của kiện (nhập file hay thêm tay), nên chi tiết kiện không có dòng Nguồn. Kiện kho bỏ khỏi chuyến
  mang `flag` (`NOT_FOUND` thiếu lúc soạn, `DAMAGED` hỏng lúc xếp; máy chủ cũ không trả là không cờ): còn cờ thì máy chủ không cho vào yêu cầu
  giao / đơn khác (`PACKAGE_FLAGGED`); chi tiết kiện hiện cờ (`PackageFlagSection`) và điều phối viên gỡ bằng nút "Gỡ cờ"
  (`DELETE /api/packages/{id}/flag`, không cờ là `PACKAGE_NOT_FLAGGED`). Lượt quét cũng trả cờ, nên Tra cứu kiện hiện cờ, gỡ cờ cho điều phối
  viên (`trips.edit`, ở cả hai nguồn) và nhân viên kho báo tìm thấy kiện
  `NOT_FOUND` bằng `POST /api/packages/{id}/found` (theo mã của kho). Chi tiết kiện có Lịch sử (`PackageHistorySection`): nhật ký của máy chủ
  về kiện `GET /api/packages/{id}/history` (đối tượng là kiện hoặc sự kiện mang mã kiện, mới nhất trước, 100 dòng), câu dịch như Nhật ký máy
  chủ (`serverAuditRow`); máy chủ không ghi lúc tạo kiện. **Quy tắc xếp hàng của kiện**
  (`backend/PackageRuleSections.tsx`) chỉ có bốn ô: Hướng đặt, Giữ thẳng đứng, công tắc "Hàng dễ vỡ" (không đặt gì lên trên; loại kiện đã khai dễ
  vỡ thì tắt ở kiện không gỡ được và màn nói vậy) và "Tải trên tối đa" (kg; để trống là không giới hạn — kiện có loại kiện thì để trống là theo
  loại —, 0 là không đặt gì lên trên). App không có ô và không gửi sức chịu nén mặt trên, số tầng, nhóm kiện, độ ưu tiên, bắt buộc xếp hay mức dễ
  vỡ 0–5: công tắc dễ vỡ ghi đúng mức `FRAGILE_LEVEL_MIN` (3) khi bật, 0 khi tắt. Kiện máy chủ trả `stackable: false` đọc thành tải trên 0. Máy
  chủ bỏ qua `null` khi sửa, nên xoá giá trị đã lưu đi qua `clearFields` (kiện: `orientation`, `uprightOnly`, `stackable`, `maxTopLoadKg`,
  `packagingKind`; loại kiện: `maxStackingWeightKg`). Form loại kiện: mã, tên, kích thước, khối lượng, tải trên tối đa, cờ dễ vỡ và các trục được xoay;
  bảng loại kiện nói "Được xoay" / "Chỉ đặt đứng" / "Không xoay", không nói số trục. Tên trạng thái kiện chỉ có ở `common.packageStatuses`
  (`packageStatusLabel`), màn không có bộ tên riêng.
  **Bao bì** (`packagingKind`, danh sách `PACKAGING_KINDS` ở `types/packaging-kind.ts`: thùng carton 3 / 5 lớp, thùng gỗ, pallet, thùng xốp, bao mềm)
  là trường tuỳ chọn của kiện: ô `PackagingKindField` ngay sau Loại hàng, "Chưa cấu hình" là chưa khai. Nó chỉ đổi bề mặt kiện ở khung 3D; bộ tối ưu,
  file nhập và nhãn không dùng. Máy chủ chưa có trường này, hay trả giá trị lạ, thì ô là chưa khai, không báo lỗi (`parsePackagingKind`).
  Mỗi kiện của phương án (Planner), của phiên kho và của phương án tài xế máy chủ trả kèm `handlingClass`, `fragile`, `keepUpright` (hai trường
  này chỉ có khi đúng) và `packagingKind`; cả ba nơi đọc bằng `cargoTraitsOf` (`types/cargo-traits.ts`) — máy chủ cũ, `null` hay mã lạ thì vắng.
  **Gợi ý quy tắc xếp hàng** (form kiện, chỉ khi kiện không gắn loại kiện — gắn loại thì quy tắc theo loại): đọc ô "Bao bì" của form, chọn "Hàng bên
  trong" (hàng thường, dễ vỡ, chất lỏng, hàng nặng) rồi nút phụ "Điền gợi ý" điền đúng bốn ô trên bằng `setValue` — không bao giờ lưu. Luật cố định,
  **không AI**, hàm thuần `packing-suggestion.ts`; mọi hằng số ở **một bảng** `PACKING_ESTIMATES`, là ước tính chờ số đo thật; carton tính sức chịu
  nén bằng công thức McKee (`estimateTopLoadCapacity` ở `top-load-capacity.ts`) nhân diện tích mặt trên ra tải trên theo kg. Chưa chọn bao bì, thiếu
  dài, rộng, cao hay khối lượng thì nút mờ kèm lý do. Dưới mỗi ô vừa điền một dòng lý do, chỉ còn khi ô giữ đúng giá trị đã gợi ý
  (`SuggestionReasonLine`). Cảnh báo không chặn khi các ô tự mâu thuẫn (`ruleWarnings`): giữ thẳng đứng mà Hướng đặt còn hướng
  nằm, hàng dễ vỡ mà tải trên lớn hơn 0. Ô Hướng đặt kiểm cùng luật với máy chủ (`isValidOrientation`: trống, hoặc mọi mục là 0–5, hoặc mọi mục là
  tên LWH… không phân biệt hoa thường; tối đa 100 ký tự).
  **Giới hạn ô số của kiện** (như máy chủ) ở **một hằng** `PACKAGE_LIMITS` (`package-pool/package-limits.ts`), dùng cho schema form kiện, gợi ý
  và bộ đọc file nhập của kho mẫu: dài, rộng, cao > 0 và tối đa 1.500 cm; khối lượng > 0 và tối đa 20.000 kg; tải trên 0–50.000 kg. Mỗi lỗi nói
  đúng khoảng (`sourcing.form.limits.*`, số qua `useFormat`); lỗi dòng nhập file `INVALID_DIMENSION` / `INVALID_WEIGHT` kèm số tối đa. Máy chủ từ
  chối khi lưu thì màn nói câu của app (`dataErrorMessage`, ví dụ `VALIDATION_ERROR`), không chữ thô. Nhập file của máy chủ do máy chủ kiểm.
  **Cảnh báo theo đội xe** (`FleetFitWarning`, hàm thuần `fleet-fit.ts`; không chặn lưu): kiện nặng hơn tải trọng của mọi xe, hoặc không hướng
  đặt được phép nào (ô Hướng đặt, Giữ thẳng đứng) nằm gọn trong lòng thùng của xe nào — kèm xe chở nặng nhất / lòng thùng lớn nhất để so. Đội
  xe là các loại xe đang có xe (`vehicleCount > 0`) của `useVehicleTypeCatalogQuery`, không endpoint mới; chỉ đọc khi người xem có `fleet.view`
  (nhân viên kho không thấy cảnh báo); đọc lỗi thì không nói gì. Không xét cửa, vật cản hay hàng khác trên xe.
- **Tài xế** (`driver`; `driver-backend-api.ts`, DTO ở `driver-dto.ts`): mã tài xế đọc một lần ở `GET /api/users/me`, không gọi endpoint tài xế
  nào thiếu `driverId`. "Chuyến của tôi" là `GET /api/driver/trips` — nhóm Đang vận chuyển, Xếp xong — chờ xuất phát (`LOADING` +
  `loadingCompleted`), Kho đang soạn / xếp (`LOADING` chưa xong) và Đã giao gần đây (`DELIVERED`, 5 chuyến theo `completedAt` — giờ hoàn tất điểm
  cuối, chuyến cũ là giờ đến điểm cuối), thẻ bỏ tên tuyến, số kiện, điểm đang giao. Thẻ `LOADING` có nút "Xuất phát"
  (`departFromList`, `POST /api/driver/trips/{id}/start`): kho chưa xếp xong thì nút mờ kèm lý do "Kho chưa xếp xong"; máy chủ vẫn từ chối thì
  toast, xong thì mở màn điểm giao. Ở điểm đang giao, "Đã đến điểm n" (`POST /api/driver/stops/{id}/arrive`) là nút chính trước khi dỡ.
  Màn điểm giao `BackendDriverStop` đọc danh sách trước rồi mới `current-stop`: chỉ mở chuyến có trong danh sách của mình. Giờ đến
  (`actualArrival`) và kiện đã dỡ (`unloaded`, `unloadedAt`) **đọc từ máy chủ** ở `current-stop`, nên tải lại trang hay đổi máy vẫn đúng; 409
  `DELIVERY_STOP_ALREADY_ARRIVED` là đã đến (đọc lại giờ đến của máy chủ). Chỉ giờ đến là "đã đến": `ARRIVED` không kèm giờ vẫn là chưa đến
  (máy chủ đòi giờ đến mới cho dỡ), và hoàn tất một điểm để điểm kế tiếp ở `PENDING`. Dỡ qua hộp đối chiếu đủ ba mức: quét QR hoặc gõ mã của kiện
  (`codeLabel` / `codeHint` riêng; `packageOfCode`: `qrToken`, `packageCode`, `trackingBarcode`, mã kho kiện in ở góc nhãn; không phân biệt hoa
  thường; mã bên gửi trùng nhiều kiện của điểm là `UNLOAD_CODE_AMBIGUOUS`) → `POST …/packages/{id}/unload` (thân `{ method: QR | CODE }` — quét hay gõ mã, như bước soạn; kiện máy chủ báo đã dỡ thì không gọi;
  409 là đã dỡ), hoặc **xác nhận tay** kèm lý do `POST /api/driver/packages/{id}/manual-unload` — kiện ghi đã dỡ chờ điều phối viên duyệt, còn chờ
  thì nút hoàn tất mờ kèm lý do và máy chủ từ chối `MANUAL_CONFIRM_PENDING`; bị từ chối thì kiện về chưa dỡ kèm lý do. "Báo sự cố" theo kiện
  `POST /api/driver/packages/{id}/issues` (`kind` viết hoa); khách từ chối thì kiện ở lại xe và thành hoàn trả (`RETURNED`) khi hoàn tất điểm. Sự cố, trạng
  thái và lý do xác nhận tay của từng kiện đọc lại ở `current-stop`. Kiện của máy chủ có mã nội bộ là số: dòng kiện, ô chọn kiện, toast nói mã in
  trên nhãn (`item.label`). Hoàn tất `POST …/stops/{id}/complete`; GPS `POST /api/driver/location`. Giờ đến và hạn giao (thẻ liên hệ
  `ServerStopEta`, danh sách điểm của thẻ chuyến Đang vận chuyển / Xếp xong `ServerMyTripStops`) đọc `GET /api/driver/trips/{id}/stops`
  (`serverStopTiming`: đã đến → giờ đến thật, kịp / trễ hạn; chưa đến → giờ đến theo GPS, không có GPS thì giờ kế hoạch), đọc lại theo
  `refreshMs`, **không** MOCK RESULT. "Xem vị trí hàng" vẽ phương án kho đã xếp `GET /api/driver/trips/{id}/load-plan` (`driverServerScene`: thứ
  tự dỡ của máy chủ, kiện đã dỡ mờ như đã gỡ; kiểu thân xe là `bodyStyle` của chính phương án đó); thiếu lòng thùng, kiện thiếu điểm giao hay chưa có phương án đã xếp (`NO_LOADED_PLAN`) thì
  không có nút. Hoàn tất điểm không đọc lại phương án đó (kiện trên xe chỉ đổi khi dỡ; chuyến vừa giao xong thì máy chủ không còn trả nó). "Sự cố trên đường" của cả chuyến: hàng đầu của tờ "Thêm" (`StopMoreActions`), `ReportExceptionDialog touch serverRecorded` gửi
  `POST /api/driver/trips/{id}/exceptions` theo mã số chuyến (tiêu đề ghi mã chuyến; 400 là chuyến không còn đang vận chuyển). Điều phối viên
  duyệt / từ chối xác nhận tay ở thẻ `ManualConfirmCard server` của Chi tiết chuyến máy chủ và của Giám sát (`manual-confirm-backend-api.ts`:
  `GET /api/trips/{id}/manual-confirmations`, `POST …/{cid}/approve`, `POST …/{cid}/reject` — `{id}` là mã số hoặc mã chuyến; quản lý công ty chỉ
  xem). **Bằng chứng giao hàng** (ảnh, tên và chữ ký người nhận) chỉ ghi ở app điện thoại; web chỉ xem: thẻ `DeliveryProofCard` của Chi tiết chuyến
  máy chủ (`delivery-proof-api.ts`: `GET /api/trips/{id}/proofs`, ảnh `…/proofs/files/{fileId}` tải bằng token khi bấm "Xem"; chuyến Đang vận
  chuyển, Đã giao, Đã huỷ). Bằng chứng là tuỳ chọn, không chặn hoàn tất điểm; chưa có, hay máy chủ cũ (404), thì không có thẻ. App không có nhận
  hàng dọc đường (chủ sản phẩm đã bỏ tính năng): `current-stop` của chuyến cũ còn mang `stopType: PICKUP` và
  `pickupPackages` thì app không đọc hai trường đó — điểm như vậy là một điểm không có kiện phải dỡ, tài xế bấm "Đã đến" rồi hoàn tất như
  điểm giao (`driver-dto.ts`). `DRIVER_CAPABILITIES`
  (`useDriverCapabilities`) ẩn xuất phát ở màn điểm giao, chuông (trừ khi `notifications` nối), vị trí xe mô phỏng; `qrVerify`, `manualConfirm`, `deliveryIssues` và `tripExceptions` bật ở cả hai nguồn.
- **Giám sát** (`monitoring`; `monitoring-backend-api.ts`, DTO ở `monitoring-dto.ts` + `monitoring-exception-dto.ts`): `/giam-sat` đọc
  `GET /api/dispatcher/dashboard` (bảng) và `GET /api/trips/monitoring` (vị trí, giờ đến, cảnh báo, sự cố); vị trí `GET …/location/latest|history`;
  sự cố `POST|GET /api/trips/{id}/exceptions`, `POST …/exceptions/{eid}/resolve`, chuyển quản lý `POST …/exceptions/{eid}/escalate`
  (điều phối viên, máy chủ ghi lý do `NO_ROUTE`); tuyến khác `POST …/reroute`, `POST …/reroute/{i}/confirm`. Giờ
  đến do máy chủ tính không mang MOCK RESULT; tuyến thay thế vẫn mang (hệ số cố định). Hạn trên màn là giờ đến kế hoạch của tuyến, chuyến không có
  tuyến thì là hạn giao của khách. Điểm vắng khỏi `stops[]` của chuyến là đã giao xong; điểm còn trong `stops[]` mà không có `eta` (chưa có toạ độ) là
  "Chưa có giờ đến dự kiến" và không có cảnh báo nào (đọc được cả khi trường vắng lẫn khi là `null`). Có hạn mà máy chủ chưa trả mức hạn thì chip là "Chưa biết có kịp hạn"
  (`deadlineLevel` `UNKNOWN`) — không bao giờ "Không có hạn" hay "Kịp hạn"; hạn đã qua thì máy chủ vẫn trả `MISSED`. Tìm tuyến khác khi điểm kế tiếp chưa có
  toạ độ là 400 `MISSING_STOP_COORDINATES` kèm `errors.stopIds`: hộp thoại nói tên đúng điểm đó. Tab "Sự cố cần xử lý" của quản lý công ty đọc sự cố `ESCALATED` của
  máy chủ; "Nhập hạn mới" (`RenegotiateDialog`) chọn yêu cầu giao của chuyến từ `GET /api/delivery-requirements` (lọc theo mã chuyến ở FE)
  ghép điểm giao của `GET /api/trips/{id}/detail` (chỉ yêu cầu còn điểm chưa hoàn tất; `listRenegotiableRequirements`), rồi gửi
  `POST …/exceptions/{eid}/renegotiate` (`requirementId` mã số, `newDeadline` giờ Việt Nam không múi giờ, `contactNote`; quản lý công ty, sự cố
  `ESCALATED`). Phản hồi không mang lần gia hạn nên dòng không có câu "Đã nhập hạn mới — chờ điều phối viên…". "Đổi thứ tự điểm" gửi
  `POST /api/trips/{id}/stops/reorder` (`{ stopIds }` mã số điểm của máy chủ; chỉ điều phối viên, chuyến Đang vận chuyển — `TRIP_NOT_IN_TRANSIT`):
  máy chủ kiểm cùng luật với kho mẫu, kiện bị che kín là 409 `STOP_ORDER_BLOCKS_CARGO` kèm `packages` / `stopIds` cùng dạng, che một phần trả
  ở `partial`; thiếu toạ độ là 400 `MISSING_STOP_COORDINATES` kèm `errors.stopIds` (mã số điểm; chỉ xét điểm chưa hoàn tất và xe chưa
  tới). `MONITORING_CAPABILITIES` ẩn
  mở chuyến (trừ khi `trips` cùng nguồn). Thẻ xác nhận tay của chuyến
  đang chọn là bản máy chủ khi nhóm `driver` cũng nối (mục Tài xế), không thì không có. `EtaRiskWatcher` im lặng (chuông vẫn kho mẫu, mỗi lần
  đọc giám sát backend gọi dịch vụ chỉ đường); màn Giám sát tự hiện toast nguy cơ trễ (`EtaRiskToasts`). Hộp "Sự cố trên đường" của tài xế theo nguồn
  của nhóm `driver` (mục Tài xế); `getTripMonitoring` (Chi tiết chuyến, khi `trips` còn là kho mẫu), `setDriverGps` vẫn là kho mẫu.
- **Chuyến** (`trips`; `trips-backend-api.ts`, DTO ở `trips-dto.ts`): mã chuyến (`tripCode`) là mã trên URL như Giám sát; Chi tiết chuyến tìm
  `GET /api/trips?search=` rồi `GET /api/trips/{id}/detail` theo mã số.
  Tiến trình trên dải trời (`backendTripProgress`) có mốc "Chốt thứ tự" giữa Tạo chuyến và Tối ưu (chỉ chuyến của máy chủ): Nháp là việc tiếp
  theo — kể cả khi chưa đọc xong phương án —, từ Đã lập kế hoạch là xong, chuyến huỷ xét `cancelledFromStatus`. Mốc "Tối ưu", "Duyệt phương án" đọc
  từ phương án xếp hàng: trạng thái Đã lập kế hoạch không nói đã duyệt. Ghi (`trip-edit-backend-api.ts`, theo `trips.edit`): form sửa
  `/chuyen/:mã/sua` (`BackendTripEditPage`, `PATCH /api/trips/{id}`: tên, ngày giờ xuất phát, xe, tài xế, kho xuất phát — chỉ gửi trường
  đã đổi, `backend-trip-edit.ts`; máy chủ chỉ sửa chuyến Nháp và Đã lập kế hoạch, trạng thái khác thấy một dòng lý do; máy chủ không trả mã
  kho nên ô kho mặc định "Giữ kho hiện tại"), "Đổi xe" ở Chi tiết chuyến cho chuyến Đã lập kế hoạch (`ChangeVehicleDialog`, như ở Planner),
  huỷ kèm lý do (`POST …/cancel`; Chi tiết chuyến máy chủ hiện lý do huỷ và số kiện thành Hoàn trả `cancelReturnedCount`) — cả chuyến Đang
  vận chuyển: hộp huỷ đọc `GET /api/trips/{id}/exceptions`, không còn sự cố `OPEN` / `ESCALATED` thì nút huỷ mờ kèm lý do (máy chủ 409
  `TRIP_CANCEL_NEEDS_OPEN_EXCEPTION`), huỷ xong toast nói số kiện thành Hoàn trả —, gỡ yêu cầu giao (`DELETE …/delivery-requirements/{rid}`). **Thứ tự điểm giao** (`stop-order-api.ts` → `useStopOrder`; cùng khối
  "Ba cách, một chỗ" với kho mẫu — mục "Dữ liệu dùng chung và tối ưu" —, `BackendTripRouteSection` → `ServerStopOrderPanel`): "Chốt thứ tự" gửi
  `POST /api/trips/{id}/confirm-stop-order` (`{ stopIds }`: mã số của mọi điểm, mỗi điểm một lần, theo thứ tự giao; cần `trips.edit` và `routes.optimize`,
  chuyến Nháp hoặc Đã lập kế hoạch; chờ tối đa 30 giây: lệnh có thể chờ khoá chuyến khoảng 8 giây rồi chờ dịch vụ bản đồ tới 10 giây). Chốt xong chuyến là Đã lập kế hoạch **dù không có
  tuyến**: `warnings` (`MISSING_STOP_COORDINATES`, `ROUTE_SERVICE_UNAVAILABLE`, mã lạ là một câu chung) thành lý do chưa có quãng đường và giờ đến
  (`NoRouteNotice`; tải lại trang thì suy từ điểm và kho xuất phát chưa có toạ độ), "Tính lại giờ đến" gửi lại đúng thứ tự đang lưu. Máy chủ từ chối 400
  `STOP_ORDER_INVALID` (điểm giao vừa đổi ở nơi khác, câu `stopOrder.invalid`) hay 409 `TRIP_NOT_EDITABLE` thì màn đọc lại chuyến. Phương án xếp hàng có lỗi thời
  hay không chỉ đọc cờ `loadPlansMarkedStale`, không suy từ `orderChanged`. **Không nhận được trả lời** (mất mạng, hết giờ chờ, 502 / 503 / 504 không kèm mã —
  `isUnansweredApiError`) không phải là thất bại: màn đọc lại chuyến rồi nói đúng điều đọc được (đã chốt, chưa chốt, không còn chốt được, hay chưa biết — `StopOrderDoubt`), có nút
  "Đọc lại chuyến", và **không tự gửi lại lệnh**. Chỉ nói đã chốt khi chuyến đọc lại là Đã lập kế hoạch với đúng thứ tự vừa gửi: chuyến đã sang kho hay đã huỷ
  thì thứ tự trùng cũng không nói vậy, mà nói vì sao hết sửa được (`stopOrder.doubt.closed`: kho đã soạn hàng, chuyến đã huỷ, lý do khác) — chuyến đã huỷ hay xe đã rời kho không còn khối thứ tự thì câu đó, và lý do máy chủ từ chối `TRIP_NOT_EDITABLE`, nằm ngay dưới tiêu đề sơ đồ tuyến (`StopOrderClosing`). "Tính lại giờ đến" gửi đúng thứ tự đang lưu nên chỉ nói đã có hay vẫn chưa có giờ đến khi lần đọc lại thành công; đọc lại lỗi thì nói chưa biết. Đã chốt một thứ tự khác khi chuyến đang có phương án xếp hàng thì nói luôn phương án đó đã lỗi thời, kể cả khi danh sách
  phương án chưa đọc lại được. Chưa đọc được danh sách phương án (`useLoadPlanState` là `unknown`) thì coi như có và hỏi trước khi chốt, cả chuyến Nháp. Đọc lại chuyến lỗi tạm thời thì Chi tiết chuyến giữ thông tin của lần đọc trước kèm một dòng nói vậy. "Tối ưu tuyến" chỉ sinh
  đề xuất A · B · C; thẻ "Phương án tuyến" và trang So sánh tuyến chỉ hiện các đề xuất có nhãn đó (`proposalsOf`, `route-proposals.ts`) — tuyến máy chủ
  tính cho thứ tự tự chốt, hay bản đổi đường khi xe đang chạy, không phải một lần tối ưu. Duyệt một đề xuất (`ApproveRoutePlanButton`, ở cả hai màn; nút chỉ
  có khi chuyến còn sửa được) gọi `POST /api/route-plans/{id}/approve`. Máy chủ luôn làm phương án xếp hàng lỗi thời khi duyệt tuyến nên app hỏi đúng một lần
  trước khi gọi: đề xuất đổi thứ tự thì bằng hộp so thứ tự cũ / mới, cùng thứ tự mà chuyến còn phương án xếp hàng hiệu lực thì bằng hộp xác nhận ngắn; không có
  gì đổi hay mất thì duyệt ngay. Lần tối ưu tính theo danh sách điểm giao cũ (chuyến vừa thêm hay bớt điểm — `isOutdatedRun`) thì mọi nút duyệt của nó mờ kèm
  một câu lý do; chuyến không còn tuyến nào đang dùng thì không đề xuất nào mang nhãn "Đã duyệt" và duyệt lại được.
  Chưa có đề xuất nào thì Chi tiết chuyến không vẽ thẻ "Phương án tuyến"; ở trang So sánh tuyến, câu chỉ tới nút "Tối ưu tuyến" chỉ dành cho người còn duyệt được tuyến của chuyến; người khác, hay chuyến đã sang kho, thấy
  câu ngắn `trips.routePlans.emptyView`. Thiết lập tối ưu chặn chuyến còn Nháp ("Chưa chốt thứ tự điểm giao", lối về Chi tiết chuyến). **Phương án xếp hàng** (`load-plans-backend-api.ts`, DTO ở `load-plan-dto.ts`): Thiết lập tối ưu gửi
  `POST …/optimize-loading` (một lần chạy, trừ credit một lần theo giá máy chủ, một tới ba phương án khác cách xếp, nhãn A · B · C theo thứ tự trong lần chạy) rồi đọc lại `GET /api/trips/optimization-jobs/{jobId}` bằng
  `refetchInterval` tới khi xong — `NO_SOLUTION` / `FAILED` nói không trừ credit khi máy chủ báo đã hoàn; nút "Kiểm tra lại trạng thái" chỉ có khi job chưa kết thúc. Máy
  chủ từ chối trước khi chạy vì kiện sai Hướng đặt (400 `PACKAGE_ORIENTATION_INVALID`, `errors`: `packageCodes` ≤ 50, `invalidCount`; không job, không
  credit) là lời từ chối dứt khoát như 402 (`isDefinitiveRejection`: bỏ khoá, lần bấm sau là khoá mới); màn nói số kiện, tối đa năm mã — mỗi mã là liên
  kết `/kien-hang?q=<mã>` khi có `packages.view` — rồi "và n kiện khác" (`OptimizationRejection`, tham số sai dạng thì câu chung); job kết thúc với
  `PACKING_PROFILE_ORIENTATION_INVALID` thì banner bảo kiểm ô "Hướng đặt" ở Kho kiện; job dừng vì thứ tự điểm giao vừa đổi (`failureCode` `STOP_ORDER_CHANGED`)
  hoặc vì hàng hay xe của chuyến vừa đổi (`TRIP_INPUT_CHANGED`; cả hai được hoàn credit) có câu riêng nói không trừ credit và bảo chạy lại (`getBackendJobStatusKey(status, failureCode)`) —. **Sức chở** (`capacity-check.ts` thuần, `capacity-check-api.ts`
  → `useCapacityCheckQuery`, khoá `['trips', tripId, 'capacity-check']`): thẻ "Sức chở" của Thiết lập tối ưu đọc `GET /api/trips/{tripId}/capacity-check`
  (máy chủ cũ 404: không thẻ) — mỗi số một thước đo (`CapacityMeasure`): tổng hàng (thể tích, khối lượng "75,7 / 25,7 m³" kèm chữ "Vượt") và sàn của kiện không
  chồng được so với xe, đúng số máy chủ trả, không MOCK RESULT; app chỉ biết `CARGO_VOLUME_EXCEEDS`, `CARGO_WEIGHT_EXCEEDS`, `NON_STACKABLE_FLOOR_EXCEEDS` (`CAPACITY_ISSUE_CODES`), mã
  khác bị bỏ. **Không issue nào chặn chạy**, dù máy chủ gửi mức nào: banner nói vẫn chạy được nhưng phương án sẽ thiếu kiện và chưa duyệt được, kèm
  cách sửa (chia chuyến, xe lớn hơn); issue mà máy chủ không trả đủ số để vẽ thước đo thì banner nói bằng câu. Lời từ chối 400 `MUST_LOAD_EXCEEDS_VEHICLE` (`errors` cùng dạng kiểm sức chở; không job, không credit) là lời từ chối dứt
  khoát như hướng đặt, cả ở thẻ của Lumo; màn nói các số của `errors`, đọc không được thì câu `apiErrors`. Job `NO_SOLUTION` (hộp chạy, bảng hành
  động của Thiết lập tối ưu, màn So sánh `?lan-chay=`) có `NoSolutionReasons`: issue của kiểm sức chở **hiện tại** là "lý do có thể (theo dữ
  liệu hiện tại của chuyến)", không issue nào thì một câu chung. Xong thì mở So
  sánh `?lan-chay=<jobId>` (`…/plans`). Khối **"Cách hệ thống tính"** (`OptimizationMethod`, dựng trên `HowComputed` với `groups`;
  nhánh từ điển `optimizationMethod`) mở / đóng ở phần 2 của Thiết lập tối ưu và ở hộp chạy, ba nhóm: ba bước của một lần chạy, chín luật bắt buộc,
  chín giả định. Bước 2 và 3 nói theo hạng thuật toán đang được dùng (màn: `algorithmTier` của gói — gói hết hạn là hạng Cơ bản; hộp chạy:
  `runAlgorithm` của job): Cơ bản không có bước tìm thêm và trả một phương án, hạng khác tối đa ba, hạng chưa biết thì câu đúng cho mọi hạng.
  Chỉ ghi luật bộ tối ưu của máy chủ thật sự kiểm; số nào web có hằng thì là tham số từ hằng. Đổi luật của bộ tính thì sửa câu tương ứng cùng
  lúc. **Hộp chạy** (`BackendRunDialog` → `BackendRunProgress`): job trả thêm `elapsedMs` và `progress`
  (`stage` `BUILDING | IMPROVING | SELECTING | SAVING`, `algorithm`, `layoutsTried`, `totalPackages`, `bestPlacedCount`, `bestVolumePercent`; máy chủ
  mới thêm `layoutsPlanned`, `bestUsedLengthCm`, `activity`, `search` — số lượt, giây đã tìm, giây được tìm, cách tốt nhất —, `trace`, `layoutSeq`;
  đọc ở `job-progress-dto.ts`, giá trị lạ bị bỏ từng trường, máy chủ không trả thì **bỏ dòng**, không 0 hay "—"). Trái là sân khấu và đường kết quả
  (mục 6 "Hình của hộp thoại chạy tối ưu"), phải là các bước, thanh giây tìm và đầu vào của lần chạy (số kiện, số điểm giao, xe, credit — truy vấn
  đọc ở **màn** rồi truyền qua prop: hộp không tự gọi `useQuery`); dưới đường kết quả là tên thuật toán đang chạy, nút "Cách hệ thống tính" cùng
  hàng và một câu theo mã thuật toán (`planAlgorithmNote`, mã lạ thì không có câu; câu dài tối đa khoảng 85 ký tự để vừa một dòng); dưới 1.024 px một cột, dưới 768 px là tờ trượt từ đáy và các bước gộp thành
  "Bước n / m" bấm mở. Hộp không cuộn ở 1.366 × 768, cao tối đa 680 px, và từ 1.024 px giữ **một chiều cao** từ lúc mở tới cảnh kết
  (`RUN_BODY_HEIGHT` của `run-layout.ts`; hình trong thẻ kết quả lấy phần còn lại, chân hộp không xuống hàng). `e2e/optimization-run-dialog.spec.ts`
  đo ở 1.366, 1.440, 768, 390 px, cả với tên xe và mã lần chạy dài như máy chủ thật (`LONG_NAMES`). Đồng hồ `mm:ss` so `timeLimitSec` kèm thanh dừng ở đầy, quá giới hạn thì "đang hoàn tất"
  (`run-clock.ts`, `RunClock` — mỗi nhịp chỉ vẽ lại đồng hồ, thanh nhích thẳng theo giây); các bước suy từ trạng thái + `progress.stage` (`server-run-steps.ts`:
  chờ → xếp thử → tìm cách tốt hơn — chỉ khi máy chủ báo `IMPROVING` — → chọn phương án → kiểm và lưu; `activity` `SMALLER_VEHICLE` thêm bước thử xe
  nhỏ hơn; không có `progress` thì chỉ "chờ" → "tính các phương án"), bước đang chạy có một câu; vừa xong mà phương án còn đang đọc thì hình và số
  đứng yên ở lần đọc cuối (`liveProgress`), mọi bước đã xong — không quay về hình "không xác định"; số sống đếm lên tới đúng số máy chủ trả
  (`useCountUp` ghi thẳng DOM, chỉ ở khung con số đổi; giảm chuyển động thì đặt thẳng). Vùng `role="status"` duy nhất là câu trạng thái, thêm tên bước — chỉ đổi theo bước,
  không theo đồng hồ hay số sống. **Nhịp đọc job** (`run-poll.ts`): 1 giây cho 15 lần đầu rồi 2 giây; mất mạng thì nói đang thử lại, năm lần liên tiếp
  thì dừng kèm nút kiểm tra lại. Trình duyệt tự biết mất mạng thì TanStack Query tạm dừng lần đọc chứ không hỏng: `isPaused` cũng là "đang thử lại";
  bấm chạy lúc đó thì báo ngay (`networkMode: 'always'`), không giữ lại để tự gửi khi có mạng. Đóng hộp không dừng lần chạy: màn có dải "Đang chạy" kèm đồng hồ và nút mở lại (`RunBackgroundBar`), con trỏ về nút đó — không
  có dải thì về nút chạy (`run-focus.ts`; hộp không có `Dialog.Trigger` nên Radix không tự trả con trỏ); mở lại màn khi
  lần chạy trước **đã xong** thì chỉ có dòng "Lần chạy gần nhất đã xong" (nói thêm khi còn kiện chưa xếp được) kèm lối sang So sánh, không tự mở hộp
  hay tự chuyển màn. Thẻ hành động phía trên dải (`summarized`) không liệt kê phương án — thẻ "Phương án xếp hàng" ngay dưới đã có, và lần chạy không
  có lời giải thì máy chủ vẫn lưu một phương án rỗng —; dải có gì để nói (`runSummary`) thì thẻ cũng không in lại trạng thái. Câu của
  dải là vùng `role="status"`, đồng hồ đứng ngoài vùng đó. Trạng thái của lần
  chạy ở `BackendSetupRun`, không ở màn: một lần đọc job không vẽ lại các thẻ đứng sau hộp, vẽ hộp ở lượt nền (`startTransition`; nút Chạy lại dùng
  `useDeferredValue`) để không khung hình nào chờ cả hộp vẽ xong, và đọc lại chuyến lỗi không gỡ hộp hay cảnh kết đang mở. **Cảnh kết**
  (`RunFinale`, `useRunCompletion`): lần chạy xong trước mắt người xem thì các thẻ phương án nền tối hiện lần lượt, hình dựng từ chỗ xếp thật
  (`finaleWaves`: **mọi kiện của phương án**, không trần số kiện; kiện rơi thành tối đa 12 lượt, mỗi lượt một phần tử chuyển động; trong một lượt
  các mặt cùng màu gộp thành ít `<path>` mà không mặt nào đè sai mặt khác — `facePaths`, có test so từng điểm hình với cách vẽ từng mặt; thùng, tên và số có ngay, kiện của từng thẻ chỉ dựng khi tới lượt thẻ đó, mỗi lượt rơi là một component tự tính hình — `wavePaths` — để không khung nào phải dựng cả một thẻ); nút chính "Xem các phương án" có ngay và nhận focus, hết cảnh thì mở So sánh `?lan-chay=`; giảm chuyển động hay tab ẩn thì mở thẳng; đóng hộp lúc đó thì ở lại màn.
  **Không ra phương án** (`runFailed`: `NO_SOLUTION`, `FAILED`, `TIMEOUT`, `CANCELLED`): hộp ở lại nói lý do, không cảnh kết, không tự sang So sánh —
  dù máy chủ có lưu một phương án rỗng cho `NO_SOLUTION`. Hình thu còn một dải 96 px với số cuối cùng đọc được, riêng `NO_SOLUTION` nhường chỗ cho
  lý do. `FAILED` nói vì sao theo `failureCode` của máy chủ (`runFailureKey`: dừng giữa chừng, không nhận kịp, lỗi khi tính, sai Hướng đặt), cả ở
  thẻ hành động khi mở lại màn; mã lạ thì chỉ "Thất bại", không in mã thô. Dòng "Lần chạy này không trừ credit." chỉ khi `creditStatus` là
  `REFUNDED`; `REFUND_PENDING` thì nói đang hoàn (`runRefund`).
  **Chạy lại tối ưu** (`BackendRerunAction`, trên thẻ lần chạy của So sánh `?lan-chay=`): nút **phụ** "Chạy lại tối ưu · n credit" (n =
  `rerunOptimizationCost` của bảng giá; gói không giới hạn chỉ "Chạy lại tối ưu") gửi `POST …/optimize-loading` thân `{ rerun: true }` — hạt
  giống mới ở máy chủ, các phương án mới, lần chạy đang xem giữ nguyên. Chỉ có nút khi người xem có `optimization.run`, chuyến Đã lập kế hoạch,
  phương án của lần chạy đang xem không `stale` và bảng giá có `rerunOptimizationCost`; hết credit / chưa có gói thì nút mờ kèm lý do của thẻ
  Credit (nút "Chạy tối ưu" của Thiết lập tối ưu máy chủ cũng vậy: hết credit hay chưa có gói thì mờ kèm lý do dưới nút, "Thử lại" không bị khoá, máy chủ vẫn quyết bằng 402); job khác của chuyến chưa xong thì mờ kèm `serverRun.rerun.busy`. Bấm mở hộp xác nhận (tốn n credit · số dư, kết quả có thể giống lần
  trước), rồi hộp chạy `BackendRunDialog` (đầu vào từ `runInputsOf`), xong mở So sánh của job mới; đóng hộp giữa chừng thì ở lại
  màn với cùng dải `RunBackgroundBar` (mở lại hộp, xong thì liên kết sang job mới). Hành động là cùng hành động của chuyến với
  Thiết lập tối ưu (`useBackendOptimizationAction`, mục "INITIAL optimization request identity": khoá lưu trước lời gọi, `request.rerun`
  nằm trong bản chụp nên thử lại từ màn nào cũng gửi đúng thân đó). 409 `OPTIMIZATION_RERUN_NOT_AVAILABLE` (chuyến chưa có lần chạy thành
  công còn hiệu lực / không còn Đã lập kế hoạch) có câu ở `apiErrors`; 402 là `PAYMENT_REQUIRED`. Job trả `rerun: true` thì "Chi tiết lần chạy" có
  dòng "Chạy lại với hạt giống mới"; lịch sử của Thiết lập tối ưu không đọc job nên không có dòng đó. Kho mẫu không có nút.
  **So sánh theo lần chạy** (`BackendRunComparisonPage` → `BackendRunPlanCard`): dải lần chạy `BackendRunStrip` (một câu xếp được bao nhiêu kiện, nút chạy
  lại; hạng của gói, thời gian tính của job, thuật toán và thời gian của từng phương án trong phần gập "Chi tiết lần chạy"); dưới đó một tới ba thẻ theo thứ tự trong lần chạy, mỗi thẻ bốn hàng trên lưới con từ `lg` để các thẻ thẳng
  hàng, dưới `lg` một cột: đầu thẻ (chữ cái, tên phương án theo `planType`, một câu nó ưu tiên gì, tối đa một nhãn: "Đã duyệt", hay số kiện chưa xếp khi thẻ không có phần lý do) · ảnh
  cách xếp · phương án hơn ở đâu, "Cách xếp kế tiếp" và "Phương án thiếu kiện" (`PlanUnfitNotice` từ `unfit`: xe chắc chắn không chứa hết, hay chưa tìm ra cách xếp
  hết trong thời gian tính, kèm lý do; phương án cũ không có `unfit` thì tóm tắt mã ràng buộc) · nút "Mở trong Planner". Ảnh `ThumbnailFrame` dựng từ chỗ xếp thật trong lòng thùng của xe phương án được tính cho
  (`server-plan-thumbnail.ts`; xe đọc ở `run-vehicles-api.ts` — `/api/vehicles/{id}/config`, phương án không ghi xe thì xe của chuyến; đọc lỗi
  chỉ mất ảnh). Dưới các thẻ là bảng chỉ số `PlanMetricsTable`, cùng thành phần với màn So sánh kho mẫu (mục 6), đúng số `planMetrics` máy chủ trả,
  không MOCK RESULT; phương án không có bảng (chỉnh tay, chưa xếp được kiện nào, phương án cũ — `missingMetricsReason`) có một câu nói vì sao, không
  số 0. Mỗi phương án mang `algorithmName` — thuật toán đã tạo ra nó (`EP_DBLF`, `GA`, `SA`,
  `EP_LUMO_R1_1`, `LUMO_R1`, `LUMO_R1_1`, `LUMO_R2`; phương án cũ là mã của job) — và `runAlgorithm`, hạng của gói ghi ở job (job cũng trả
  `runAlgorithm`); tên đọc được ở `server-algorithms.ts` (nhánh `serverPlans.algorithms`, mã lạ hiện nguyên mã, không "(mock)") và chỉ hiện
  ở "Chi tiết lần chạy" của So sánh, phần gập cuối lịch sử (`BackendRunHistoryCard`) và hộp chạy của Thiết lập tối ưu. Planner dựng scene từ `GET /api/trips/{id}/load-plans` (`backend-plan-scene.ts`, không MOCK RESULT,
  số máy chủ không trả thì bỏ: tải trục tính ở FE, thời gian chạy của bản chỉnh tay, kích thước kiện chưa xếp khi máy chủ không
  trả; mức hạn từng điểm đọc `plannedArrival` của tuyến máy chủ, không MOCK RESULT; kiểu thân xe là `bodyStyle` của cấu hình xe đã đọc — xe
  của phương án khi khác xe hiện tại, không gọi thêm) và Duyệt bằng
  `POST /api/load-plans/{id}/approve` (điều phối viên, chuyến Đã lập kế hoạch). Phương án máy chủ đánh dấu `stale` (đổi xe, đưa / gỡ yêu cầu
  giao) có thanh lỗi thời, nút Duyệt mờ kèm lý do, không chỉnh tay; máy chủ từ chối `PLAN_STALE`. Phương án mang xe của lần chạy
  (`vehicleId`): khác xe hiện tại của chuyến (đã đổi xe) thì Planner đọc `GET /api/vehicles/{id}/config` và vẽ phương án trong chính xe đó,
  thanh lỗi thời nói tên xe; máy chủ không biết xe (phương án cũ) hay đọc xe đó lỗi thì kiện không vừa thùng xe hiện tại không được vẽ
  (`planShownOn`). **Chỉnh tay** (`plans.approve`, chuyến Đã lập
  kế hoạch, chưa lỗi thời): constraint engine dựng từ chính các chỗ xếp (`engineInputOf`: mỗi chỗ xếp một instance; hướng xoay được là
  `allowedRotations` máy chủ trả cho từng chỗ xếp theo cờ xoay của loại kiện và `upright_only` của kiện, luôn gồm hướng đang dùng — không có
  loại kiện thì không xoay). Phương án **còn kiện chưa xếp** (`complete: false` hoặc còn `unplaced`,
  `isIncompletePlan`) vẫn hiện và chỉnh tay được nhưng không duyệt được, kể cả bản chỉnh: nút Duyệt mờ kèm số kiện thiếu, máy chủ từ chối 409
  `PLAN_INCOMPLETE`. "Duyệt bản chỉnh" chỉ chặn lỗi ràng buộc **mới** do bản chỉnh gây ra (`backend-edit-approval.ts`)
  rồi gửi `POST /api/load-plans/{id}/approve-edits` (`placements[{placementId, posX, posY, posZ, rotationType}]`, `pinnedPlacementIds` chỉ khi
  đổi ghim): máy chủ kiểm lại (hướng xoay — `MANUAL_EDIT_ROTATION_NOT_ALLOWED`, kích thước xếp tính lại từ kích thước thật của kiện —, lòng thùng,
  chồng lấn, chỗ đỡ ≥ 70 %, tải trục — `MANUAL_EDIT_*`), tính lại trọng tâm, tải trục và lưu một bản duyệt mới `manuallyEdited` — giữ `planType` của
  phương án nguồn, không có `planMetrics` —, màn mở bản đó (`?revision=`). **Đổi xe** ở góc khung 3D (`trips.edit`, chuyến Đã lập kế hoạch) dùng `ChangeVehicleDialog` với
  `GET /api/trips/{id}/vehicle-choices` (xe kèm lý do cùng mã với `vehicleFit`) và `PATCH /api/trips/{id}` (`trip-vehicle-backend-api.ts`) — máy chủ có gợi ý xe thì
  hộp đọc gợi ý xe thay `vehicle-choices` (mục "Gợi ý xe" dưới); cả hai nguồn đều kèm cảnh báo trùng lịch, xe trùng vẫn chọn được.
  Ghim, bỏ ghim, chạy lại cũng chỉ khi chuyến Đã lập kế hoạch
  (máy chủ từ chối 409 `TRIP_LOCKED`, câu ở `apiErrors`): chuyến còn Nháp thì nút "Ghim" và "Chạy lại giữ ghim" mờ kèm lý do
  (`serverPlans.planner.pinDraftReason`), pha vận hành khoá cả Planner. Thẻ kiện đang chọn có nút "Ghim" / "Bỏ
  ghim" (`POST /api/load-plans/{id}/pin` với mã số chỗ xếp của máy chủ — `backendPlacementIds` —, `DELETE …/pin/{placementId}`): máy chủ lưu
  ngay, không qua "Duyệt bản chỉnh". "Chạy lại giữ ghim" (`PinnedRerun`, thêm `optimization.run`) là **một lần chạy tối ưu đầy đủ**, như kho mẫu: mở
  `/chuyen/:mã chuyến/toi-uu?giu-ghim=<mã phương án>`; Thiết lập tối ưu có thẻ "Giữ kiện đã ghim" (`BackendPinsCard`, công tắc bật sẵn, số kiện
  ghim đọc từ phương án đó) và gửi `POST …/optimize-loading` với `{ keepPinsFromPlanId }` — một lần chạy, trừ credit một lần, mọi phương án
  giữ đúng chỗ các kiện ghim; máy chủ trả `pinnedCount` (hộp chạy ghi "Giữ N kiện đã ghim"), bộ ghim không đứng vững là 400
  `PINNED_SET_INVALID` trước khi chạy, không trừ credit. Không dùng `POST /api/load-plans/{id}/rerun` (một phương án, chạy đồng bộ).
  **Cảnh báo dữ liệu** của lần chạy: job trả `dataWarnings` (`{ code, packageIds }` — `PACKAGE_TYPE_MISSING`
  kiện chưa gắn loại kiện nên không xoay); `data-warnings.ts` chỉ giữ mã có câu (`DATA_WARNING_CODES`), mã lạ bị bỏ, không hiện mã
  thô. **Nói trước khi trừ credit**: kiểm sức chở (`GET /api/trips/{tripId}/capacity-check`) trả cùng `dataWarnings` — máy chủ cũ không có thì
  coi là không cảnh báo — và Thiết lập tối ưu hiện `DataWarningsBanner` ngay trước nút chạy, không chặn; hộp chạy chỉ nói thêm phần màn chưa nói
  (`unseenWarnings`). `DataWarningsBanner` (cảnh báo, không chặn) ở hai chỗ đó (chỉ số kiện) và đầu So sánh `?lan-chay=` (đọc job;
  mã số kiện đổi sang mã in trên nhãn từ chỗ xếp và kiện chưa xếp của các phương án — `packageCodeIndex` —, tối đa năm mã rồi "và n kiện
  khác"; job đọc lỗi thì không có banner); lối sửa theo quyền người xem: Kho kiện (`packages.view`), Loại kiện (`packages.manage`). Mã ràng
  buộc của dịch vụ tối ưu (`unplaced.violatedConstraints`) dịch qua `solverConstraintMessage` (`SOLVER_CONSTRAINT_CODES`, nhánh
  `serverPlans.constraints`), gồm mã của luật vật lý (`FLOOR_LOAD_EXCEEDED`, `LIFO_BLOCKED`…) và mã chỉ còn trong phương án đã lưu từ trước
  (`MUST_LOAD_UNPLACED`, `STACK_PRESSURE_EXCEEDED`…); `backend-plan-scene.ts` đưa mã xếp chồng / thứ tự dỡ về lý do chưa xếp tương ứng.
  **Bảng chỉ số và lý do đặt**: phương án mang `planType` (`GON_NHAT | GOM_DIEM_GIAO | VUNG_NHAT`; `null` là phương án cũ, chỉ có chữ cái),
  `complete`, `planMetrics` (DTO `plan-metrics-dto.ts`, đổi sang `PlanMetrics` của `@/domain/plan-metrics`) và `unfit`. Bảng ở màn So sánh; Planner
  hiện `StopMetricsPanel` và `RestraintPanel` từ cùng số (mục 7), không có `planMetrics` thì nói vì sao thay cho số. Chỗ xếp mang `reasonCodes`
  và số đo (DTO `placement-why-dto.ts`: tỷ lệ đỡ, cách cửa):
  thẻ kiện đang chọn có "Vì sao đặt ở đây" (`PlacementWhySection`, nhánh `serverPlans.why`), dịch **theo mã**, mã lạ bị bỏ, bỏ khi kiện đã dời /
  xoay trong bản chỉnh tay (`resolveEffectiveScene`); máy chủ đo tỷ lệ đỡ thì ô "Tỷ lệ đỡ đáy" nhường chỗ. Máy chủ không trả trường nào thì không vẽ
  phần đó — không 0, không "—". Số của máy chủ, không MOCK RESULT.
  `TRIPS_CAPABILITIES` vẫn bỏ phương án trên danh sách, kiện, tên tuyến; lệnh ghi khác từ chối `NOT_SUPPORTED`. **Báo cáo chuyến**
  (`ServerTripReportPage`, `server-trip-report-api.ts`): `GET /api/trips/{id}/report` (điều phối viên, quản lý công ty) cho chuyến đã giao hoặc
  huỷ lúc đang vận chuyển (`cancelledFromStatus` của Chi tiết chuyến; khác là `TRIP_REPORT_NOT_AVAILABLE`), cùng bố cục với bản kho mẫu,
  không MOCK RESULT (trừ tuyến thay thế); ô "Thời gian giao" theo `deliveryMinutes` (chuyến cũ không ghi giờ xe rời kho là `null` — không
  có ô), cột Hoàn tất ghi `completedAt` của từng điểm (máy chủ cũ: đã xong hay chưa), bảng đối chiếu tách Quét QR / Gõ mã theo
  `verificationMethods` (máy chủ cũ: một cột "Bằng nhãn"), chuyến huỷ lúc đang chạy nói số kiện hoàn trả (`cancellation.returned`); nút "Báo cáo chuyến" ở Chi tiết chuyến máy chủ cho mọi người xem được chuyến. Vị trí xe ở Chi tiết chuyến (`liveMonitoring`) và nút mở chuyến của Giám sát chỉ có khi
  `trips` và `monitoring` cùng nguồn.
- **Gợi ý xe** (theo nhóm `trips`, Review 3 giai đoạn 5; kiểu và luật thuần `trips/vehicle-suggestion.ts`, DTO `vehicle-suggestion-dto.ts`, lớp mạng
  `vehicle-suggestions-api.ts` → `useVehicleSuggestionsQuery.ts`, phần vẽ chung `VehicleSuggestionParts.tsx`; nhánh từ điển `vehicleSuggest`). Máy chủ chạy
  ba lớp: lớp 1 lọc nhanh (xe rảnh ở kho xuất phát; tải trọng, thể tích, kiện không lọt), lớp 2 xếp thử theo thể tích thùng tăng dần, lớp 3 trong job
  tối ưu gói Toàn diện AI. App vẽ đúng điều máy chủ trả: thứ tự xe như máy chủ, kết luận `verdict` một dòng (`RECOMMENDED` · `NOT_FOUND` "chưa tìm ra" ·
  `CANNOT_FIT` "chắc chắn không vừa" · `NO_VEHICLE` · `UNCHECKED` "chưa xếp thử" — hai câu giữa là hai chuyện khác nhau; máy chủ xếp thử lâu nên app chờ tới 40 giây, `SUGGEST_TIMEOUT_MS`), nhãn kết quả từng xe
  ("Nhỏ nhất xếp thử đủ", "Xếp thử đủ", "Chưa xếp thử", "Xếp thử thiếu"; "nhỏ nhất" là nhỏ nhất **trong các xe rảnh ở kho đã xếp thử**, xe không trùng lịch
  trước — mọi câu của thẻ, hộp Đổi xe và form tạo chuyến nói đúng phạm vi đó), dưới kích thước xe một dòng "Xếp n/m kiện · hàng chiếm x % thể tích" (`trialFill`:
  `cargo.totalCm3` của phản hồi chia thể tích lòng thùng của chính xe đó; xếp thiếu thì chỉ số kiện vì máy chủ không trả thể tích phần xếp được; thiếu số nào bỏ phần đó;
  chưa xếp thử hay bị loại thì không có dòng), xe bị loại mờ kèm lý do bằng chữ (thể tích, khối lượng, tải trục dùng câu của hộp Đổi xe; kiện không lọt là câu riêng đếm theo **kiện** — máy chủ đếm theo kiện, hộp Đổi xe của kho mẫu theo dòng kiện; `PACKING_CANNOT_FIT` không tham số là "chắc chắn không chở được hết hàng", khác `PACKING_SHORT` "xếp thử không đủ"); mã lý do lạ hay tham số sai dạng thành một câu chung,
  xe bị loại không bao giờ chọn được dù máy chủ gửi gì, không mã thô nào lên màn. Lời từ chối `VEHICLE_CANNOT_CARRY_CARGO` (tạo chuyến, gán yêu cầu
  giao, đổi xe) đọc `errors.issues` thành cùng các câu đó (`cargoRefusalOf`, `CargoRefusal`). Kho mẫu không có gợi ý xe (D-20).
  **Trùng lịch** (`vehicle-schedule.ts` thuần, `VehicleScheduleNotes`): mỗi xe — cả `vehicle-choices` và `smallerVehicle` của job — mang `scheduleConflicts`
  (chuyến Nháp / Đã lập kế hoạch khác xuất phát cùng ngày) và `scheduleUnknown` (chuyến như vậy chưa có giờ); đọc lỏng, máy chủ cũ không trả là rỗng.
  Trùng lịch là **cảnh báo, không khoá xe**: dòng hổ phách kèm icon, mã chuyến và giờ (tối đa ba chuyến), nối vào ô chọn bằng `aria-describedby`; "chưa rõ
  giờ" chỉ là ghi chú xám, không tính là trùng. App không chọn sẵn hay đề xuất xe trùng khi còn xe khác xếp đủ mà không trùng (`recommendedVehicle`,
  `preselectedVehicleId`); mọi xe đều trùng thì vẫn là xe nhỏ nhất, kèm cảnh báo. Xe nhỏ nhất bị bỏ qua vì trùng lịch thì màn nói "nhỏ nhất" tính trong
  các xe không trùng (`smallestSkipsConflicts`).
  **`/chuyen/moi` bản máy chủ** (`BackendTripCreateGate`): mở màn không gọi `POST /api/trips/vehicle-suggestions`, chỉ hỏi khi đã có kho và ít nhất một
  yêu cầu; lượt hỏi đó gặp 404 không mã / 405 (máy chủ cũ, `NOT_SUPPORTED`) thì chuyển sang form cũ `BackendTripFormPage` chọn xe từ
  `departure-choices`. Màn mới (`BackendTripCreatePage`): (1) tên, ngày giờ, tài xế (không ô xe) · (2) kho
  xuất phát và kho về · (3) `TripRequirementPicker`: yêu cầu đang chờ, chưa vào chuyến, cùng vùng với kho xuất phát (yêu cầu chưa đủ kiện mờ kèm lý
  do), thứ tự giao sắp bằng nút lên / xuống — là thứ tự điểm giao · (4) `NewTripVehicleSection`: gợi ý xe hỏi lại khi kho, danh sách, thứ tự hay giờ xuất phát đã
  đứng yên 600 ms (`useSettledKey`; khoá đổi thì lượt cũ bị huỷ qua `signal`; `departureTime` chỉ gửi khi đủ ngày giờ hợp lệ). Xe chọn sẵn (`nextVehiclePick`): `RECOMMENDED` → xe nhỏ nhất xếp đủ,
  `UNCHECKED` → xe chọn được đầu danh sách (hai luật đều tránh xe trùng lịch như trên), kết luận khác không chọn sẵn; người dùng đã tự chọn thì giữ kể cả khi xe thành trùng lịch, xe đó không còn chọn được thì bỏ chọn kèm
  một câu và không chọn xe khác thay. Chỉ cho tạo khi xe đã chọn nằm trong danh sách mới nhất; `POST /api/trips` gửi `requirementIds` theo thứ tự
  (một giao dịch ở máy chủ). **Chi tiết chuyến** (Nháp / Đã lập kế hoạch có điểm giao, `trips.edit`): thẻ `TripVehicleSuggestionCard` đọc `GET
  /api/trips/{id}/vehicle-suggestions` (khoá `['trips', tripId, 'vehicle-suggestions']`, nên gán / gỡ yêu cầu, đổi xe làm mới nó): xe đang dùng là xe
  nhỏ nhất xếp đủ thì một dòng; không thì nêu xe gợi ý, tình trạng xe đang dùng và nút phụ "Đổi xe". Xe đang dùng đã có phương án xếp đủ còn hiệu lực thì
  phương án đó thắng lượt xếp thử nhanh: một dòng nói vậy, chỉ mời đổi khi xe gợi ý nhỏ hơn; câu kết luận không khuyên nâng gói. Thân dạng cũ (`current` / `smaller` /
  `larger`) hay không có đường dẫn: không thẻ, hộp Đổi xe về `vehicle-choices`. **So sánh `?lan-chay=`** (`RunVehicleOffers`, phương án còn hiệu
  lực, chuyến Nháp / Đã lập kế hoạch): job có `smallerVehicle` → khối "Xe nhỏ hơn cũng xếp đủ" (tên, n / n kiện); phương án đầy nhất thiếu kiện →
  khối xe lớn hơn kế tiếp chọn được (`nextLargerVehicle`, G11: lớn hơn xe đang dùng, nhỏ nhất theo thể tích, tải trọng, tên; xe không trùng lịch trước); cảnh báo trùng lịch có ở khối và ở hộp hỏi lại; nút phụ "Đổi sang xe
  này" (`trips.edit`) hỏi lại trước, nói phương án hiện tại sẽ lỗi thời, đổi xong toast có lối tới Thiết lập tối ưu.
- **Địa chỉ trùng tên điểm giao** (`lib/stop-address.ts` `addressBesideName`, thuần): máy chủ hay lấy địa chỉ làm tên điểm, nên chỗ nào của bản máy chủ hiện cả tên và
  địa chỉ (danh sách điểm của Chi tiết chuyến, báo cáo chuyến, Thiết lập tối ưu, bảng / chi tiết / form / xem trước file của yêu cầu giao) hỏi hàm này: trùng —
  không phân biệt hoa thường, khoảng trắng thừa — thì không in địa chỉ.
- **Yêu cầu giao** (theo nhóm `trips`; `requirements/backend/requirements-api.ts`): đọc `GET /api/delivery-requirements`; "Đưa vào chuyến" chỉ
  chọn chuyến Nháp (`GET /api/trips?status=DRAFT`) rồi `POST /api/trips/{tripId}/delivery-requirements/{requirementId}` bằng mã số của máy chủ —
  máy chủ tự sinh / gộp điểm giao, hộp thoại không nói trước điểm nào; thêm toạ độ còn thiếu `PATCH …/coordinates`. CREATE dùng capability
  `REQUIREMENT_SERVER_SUPPORT.create`, role Dispatcher và `requirements.edit`; backend POST kiểm `DELIVERY_DEMAND_MANAGE` rồi lấy company/người tạo từ phiên.
  `manage=false` vẫn khóa sửa/xoá/gia hạn/lịch; `unassign=false` vẫn khóa gỡ khỏi chuyến. CREATE không bật các thao tác này.
  Phân chuyến: số kiện ở list/dialog là số liên kết, không tự bảo đảm eligibility. Backend kiểm package state/company/flag/trip và số kiện;
  `REQUIREMENT_PACKAGES_INCOMPLETE` trả counts qua `errors`, FE dịch VI/EN và giữ dialog/selection khi thất bại. Không suy mọi 400/409/403 là thiếu kiện. Tìm nhanh đọc yêu cầu giao và người dùng (`fetchUsers`) cùng
  máy chủ tự sinh / gộp điểm giao, hộp thoại không nói trước điểm nào; thêm toạ độ còn thiếu `PATCH …/coordinates`. Điều phối viên tạo, sửa,
  xoá, gia hạn (`DELIVERY_DEMAND_MANAGE`; `requirement-writes-api.ts`) và gỡ khỏi chuyến (`DELETE /api/trips/{tripId}/delivery-requirements/{id}`;
  chuyến đã sang pha vận hành là `TRIP_NOT_EDITABLE`) — `REQUIREMENT_SERVER_SUPPORT` bật cả hai. Form chọn kiện từ kho kiện của máy chủ
  (`requirement-pool-api.ts`: kiện còn chờ, không cờ, chưa thuộc yêu cầu khác; để trống được), sửa chỉ gửi tập kiện khi tập đổi; máy chủ kiểm lại
  (`PACKAGE_FLAGGED`, `PACKAGE_NOT_AVAILABLE`, `PACKAGE_IN_OTHER_REQUIREMENT`). Xoá chỉ yêu cầu còn chờ và chưa giữ kiện nào (mục Xoá mờ kèm
  lý do). Tìm nhanh đọc yêu cầu giao và người dùng (`fetchUsers`) cùng
  nguồn với màn. Trang in nhãn của máy chủ chỉ xem trước và tải file PDF máy chủ dựng, không dựng tờ nhãn từ kho mẫu. Yêu cầu còn trong chuyến mà
  kho đã bỏ kiện của nó (máy chủ trả `shortDelivered`, `droppedPackageCount`) đọc là "Giao thiếu" (`PARTIAL`, suy lúc đọc như D-92); bỏ kiện
  cuối cùng thì máy chủ gỡ yêu cầu khỏi chuyến (về `PENDING`, điểm giao không còn kiện bị xoá). Máy chủ chưa có trạng thái hoàn trả của kiện.
  **Bản nháp từ tin nhắn của khách** (nhóm `assistant`, chỉ form tạo; `RequirementDraftPanel`, `requirement-draft-api.ts`): điều phối viên dán
  tin nhắn / email (tối đa 4.000 ký tự), `POST /api/assistant/requirement-draft` (`{ text }`, quyền `DELIVERY_DEMAND_MANAGE`, máy chủ không tạo
  gì, không lưu nội dung) trả bản nháp; panel điền bằng `setValue` tên điểm đến + địa chỉ, hạn (giờ Việt Nam của máy chủ qua `isoFromBackend` →
  `deadlineParts`), ưu tiên, số kiện dự kiến, ghi chú (`draftToFormValues`, thuần) — trường máy chủ để trống không đụng tới. **Không bao giờ tự
  lưu** và không chạm khách hàng, kiện, toạ độ: tên bên gửi và danh sách hàng chỉ hiện để đối chiếu, "Cần bạn bổ sung" luôn có ô Khách hàng.
  Dòng dưới ô dán nói Lumo Assistant — trợ lý AI của LoadMaster — đọc nội dung dán để soạn bản nháp (không nêu nhà cung cấp mô hình); trang Chính sách bảo mật có câu `privacy.company.requirementDraft`. Lỗi
  `ASSISTANT_*` có câu riêng ở `requirements.draft.errors`.
- **Kho** (`warehouse`; `warehouse-backend-api.ts`, DTO ở `warehouse-dto.ts`, `WAREHOUSE_CAPABILITIES` ở `warehouse-server-api.ts`): `/kho` là
  `ServerWarehouseTripsPage` — `GET /api/warehouse/tasks` trả chuyến chờ xếp và chuyến Đang xếp hàng kèm phiên (`executionId`,
  `executionStatus`, `tripName`, `stagedPackages`, `loadedPackages` — thẻ đang xếp có thanh "Đã soạn" rồi "Đã xếp" n / tổng, `null` hay vắng ở máy chủ cũ thì
  không vẽ; web và app di động gửi `includeAwaitingReplan=true` nên có thêm nhóm "Chờ điều phối tối ưu lại" — chuyến quay về lập kế hoạch vì
  thiếu / hỏng, `awaitingReplan` + `replanReason`, không nút; lượt gọi không gửi thì danh sách như cũ; phiên cũ của chuyến đã dừng, duyệt
  phương án mới thì bắt đầu phiên mới) — và `ServerLoadingSession`: "Bắt đầu soạn hàng" `POST /api/warehouse/tasks/{tripId}/start` gửi `{ staging: true }` (bước soạn
  là tuỳ chọn ở máy chủ, web và app di động đều gửi: lượt gọi không gửi thì phiên không có bước soạn — `stagingRequired` vắng là đã soạn đủ), mở lại phiên ở bất kỳ thiết
  bị nào `GET /api/warehouse/tasks/{tripId}` (cùng dạng; phiên đọc từ máy chủ, không giữ ở tab; mở thẳng `/kho?chuyen=` của chuyến chưa có phiên thì danh sách việc của kho nói vì sao và không gọi lượt đọc này — `ServerSessionNotOpen`, chuyến chờ xếp bắt đầu được ngay ở đó). Phiên có lòng thùng và từng kiện (kích thước,
  vị trí, mã QR, mã kiện, điểm giao, trạng thái, đã soạn, báo thiếu, xác nhận tay) và số xác nhận tay chờ. **Soạn hàng**
  (`ServerStagingStep`, như `StagingStepPage`): đối chiếu không cần thứ tự `POST …/tasks/{tripId}/staging/packages/{packageId}/confirm` (quét lại
  là `alreadyStaged`, không ghi), xác nhận tay `…/manual` (chỉ tính là đã soạn khi điều phối viên duyệt; còn chờ thì dòng ghi "chờ duyệt" và bước soạn chưa xong, bị từ
  chối thì về chưa soạn), "Báo thiếu" `…/shortage`; soạn đủ thì màn tự sang bước xếp (`STAGING_INCOMPLETE`).
  Cả hai nguồn dùng chung `StagingList`: danh sách phẳng, mỗi điểm giao một dòng đầu mục, "Báo thiếu" là nút icon 56 px có tên kèm mã kiện.
  Step 6 regression: Driver useMyTripsQuery đọc GET mỗi 10s chỉ khi backend-mode còn preparing, foreground,
  tối đa 20 phút/lần mở; lỗi/hết preparing thì dừng. Nút làm mới GET có cả khi danh sách rỗng.
  loadingCompleted luôn từ server, start bị từ chối không navigate thành công; IN_TRANSIT/DELIVERED giữ nguyên nhóm.
  **Warehouse 3D Loading Guide**: `/kho?chuyen=<id>&xem=3d` → ServerApprovedPlanPage, preview đọc
  GET /api/warehouse/tasks/{tripId}/plan, không start/confirm/complete khi chỉ xem. Mọi thẻ chuyến không stale có link mở 3D. Chọn kiện là inspection,
  không phải tiến độ; PositionViewer preview không ẩn kiện phía sau theo selected step. Kết quả/kiện cần xếp lấy riêng từ backend.
  Position Guide dùng minimum-corner XYZ và packed dimensions theo cm; sáu mặt = x, L-(x+l), y, W-(y+w), z, H-(z+h).
  Màn hiện ngay ba số cần đặt (cách vách trước, cách vách trái, cao so với sàn — `PlacementPosition`, dùng chung với thẻ kiện cần xếp) và hình hướng đặt;
  toạ độ, trục và ba khoảng còn lại nằm trong phần gập "Chi tiết kỹ thuật". Danh sách kiện phân trang (`ServerPlanPackageList`), có nút lọc "Chưa xếp".
  Không clamp số âm; thiếu/sai geometry hoặc rotation 0–5 thì cảnh báo, không bịa số đo/hướng nhãn. Giữ đúng 3=WHL, 4=HLW.
  Scene giữ loadPlanId thật và obstacles thật; thiếu metadata cần thiết thì không dựng scene thay thế. Poll GET 10s khi foreground,
  tối đa 20 phút/lần mở, có nút làm mới. Plan đổi thì bỏ selection cũ và thông báo; stale/lỗi refresh ẩn scene cache.
  Step 5: IN_PROGRESS + soạn đủ + không manual pending mới mở PackageVerify CODE cho next required từ server,
  không dùng kiện đang inspect làm target. Trước POST GET lại approved plan; đổi plan/execution/geometry thì hủy form và yêu cầu xem lại.
  Tái sử dụng confirm mutation/adapter Step 3 POST→GET, không queue/auto-retry CODE. Timeout/conflict chỉ GET đối soát;
  GET lỗi thì khóa ghi cho tới đối soát thành công. NOT_STARTED không start tự động, dẫn về danh sách bắt đầu phiên.
  COMPLETED chỉ đọc và chờ tài xế; staging/QR/manual/deviation/damaged/complete vẫn ở phiên hiện có, không nhân đôi workflow.
  Trạng thái phiên xếp chỉ hiện ở thanh trên của màn 3D; chữ trên màn không nêu mã phương án, mã phiên, rotation hay nhịp làm mới.
  **Xếp**: CODE chỉ đối chiếu Package Code; QR đối chiếu QR/mã vạch. FE gửi nguyên mã đã nhập và phương thức,
  backend kiểm lại nhãn của đúng kiện; không dùng packageId/placementId làm bằng chứng. Confirm gửi `{ tripId, method, code }` vào
  `POST /api/warehouse/placements/{id}/confirm`, xác nhận tay `…/manual`, ghi sai lệch vị trí `…/deviation` (cm nguyên + lý do), "Kiện hỏng"
  **Xếp**: đối chiếu bằng quét QR hoặc gõ mã (mã QR, mã vạch, mã kiện — tab kiểm vì máy chủ không kiểm) rồi
  `POST /api/warehouse/placements/{id}/confirm` (`{ method: QR | CODE }`, như bước soạn), xác nhận tay `…/manual`, ghi sai lệch vị trí `…/deviation` (cm nguyên + lý do), "Kiện hỏng"
  `…/damaged` (không kiện nào tựa lên thì bỏ lại kho — trạng thái `DAMAGED` —, có thì chuyến về Đã lập kế hoạch; số kiện tựa lên trên hộp
  thoại đếm như máy chủ, `restingCount`), xong thì `POST /api/warehouse/tasks/{tripId}/complete` (`INCOMPLETE_LOADING`; còn xác nhận tay chờ:
  nút mờ kèm lý do, máy chủ `LOADING_MANUAL_CONFIRM_PENDING`); xếp xong là màn `ServerLoadingFinished`, nút
  về danh sách là nút chính duy nhất — app không gọi `POST …/tasks/{tripId}/seal` của máy chủ nữa.
  Staging gửi `{ method, code }`; deviation có `tripId` trong body, manual/damaged có query `tripId`.
  Mọi POST thành công đều GET lại phiên; khi lỗi/timeout/conflict, query đang mở GET lại trạng thái thật và giữ lỗi, không xác nhận cục bộ.
  Backend chỉ ghi trên approved plan hiện hành không stale, Trip LOADING và execution IN_PROGRESS; complete kiểm soạn đủ, còn kiện hợp lệ
  và không manual pending, giữ Trip LOADING cho Driver xuất phát. Đọc/chọn kiện 3D không gửi confirm. Điều phối viên quyết báo thiếu ở thẻ "Kiện kho báo thiếu" của Chi tiết chuyến máy chủ (`MissingPackagesCard server`,
  `shortage-backend-api.ts`: `GET /api/trips/{id}/staging-shortages`, `POST …/{shortageId}/resolve` — tìm tiếp, hoặc bỏ kiện: chuyến về Đã lập kế
  hoạch, phương án lỗi thời) và duyệt / từ chối xác nhận tay của kho ở cùng thẻ `ManualConfirmCard` với tài xế (`step` `STAGING` / `LOADING`).
  Khung 3D vị trí kiện dựng từ phiên (`server-session-scene.ts`; kiểu thân xe là `bodyStyle` của phiên), chỉ khi có lòng thùng và mọi kiện có điểm giao; khối lượng kiện
  (`placements[].weightKg`) và tải trọng xe (`maxPayloadKg`) vào khung, thẻ kiện cần xếp hiện khối lượng như kho mẫu (không có tổng tải; máy chủ
  không trả thì bỏ dòng). Chuông `variant="touch"` chỉ khi `notifications` nối (`WAREHOUSE_CAPABILITIES.notifications`).
- **Xe trong kho, điều chuyển xe** (`warehouse/vehicle-presence-api.ts`, `vehicle-transfers/vehicle-transfer-api.ts`; kho mẫu chỉ có trạng
  thái rỗng nói bản dùng thử không có việc này, kèm nút về chuyến cần xếp). `/kho/xe` (`warehouse.operate`, mục "Xe trong kho") là màn **trong khung ứng dụng**, không phải màn cảm ứng
  toàn màn hình: thanh điều hướng, `PageHero` có nút về `/kho` và "Làm mới" (thẻ xe đặt vào `actions` bằng portal, chỉ khi đã chọn kho; chỉ
  đọc lại xe và điều chuyển). Điều khiển 40 px trên máy bàn, 56 px và chữ 16 px trên máy cảm ứng (`components/touch-control.ts`); ô chọn là
  `NativeSelectField`. Từ 1.536 px hai cột: trái thẻ "Xác nhận xe có mặt tại kho" — một hàng công cụ (kho được phân công — chỉ một kho thì chọn sẵn —, tìm xe, công tắc "Chỉ
  xe đang ở kho đã chọn"), bảng `PresenceTable` (ô khai ở cấp module, giá trị đổi qua context; xe · hiện diện kèm tên kho · trạng thái khai thác
  · lần ghi nhận gần nhất · lịch sử + xác nhận), phân trang 20 xe —; phải thẻ "Điều chuyển xe" (`TransferList`, nhóm rỗng thì ẩn). Hẹp hơn là
  một cột, bảng cuộn ngang trong thẻ. Lịch sử xác nhận là hộp thoại (`PresenceHistoryDialog`). Luật khoá nút xác nhận là hàm thuần
  `confirmBlocked` (`presence-view.ts`); lần xác nhận giữ khoá chống gửi trùng, "Thử lại lần xác nhận" gửi lại đúng khoá đó. Màn không hiện mã
  thô của máy chủ (`AVAILABLE`, `#id`, mã người làm): nhãn đã dịch, tên kho, giờ qua `isoFromBackendOrNull`. `/doi-xe/dieu-chuyen`
  (`fleet.edit`, nhóm `fleet`; mở từ Đội xe): `PageHero` có nút về `/doi-xe`; từ 1.280 px form "Tạo yêu cầu điều chuyển" trong thẻ bên trái,
  danh sách điều chuyển bên phải.
- **Chuông thông báo** (`notifications`; `notifications-api.ts`, DTO ở `notifications-dto.ts`, dòng ở `server-notifications.ts`): máy chủ dựng
  thông báo **lúc đọc** từ nhật ký của công ty (7 ngày, 20 dòng), lọc theo vai trò và người (tài xế: chuyến nêu `driverId` của mình; người
  gửi xác nhận tay, yêu cầu hỗ trợ: `requestedBy`), không gồm việc chính mình làm; "đã đọc" lưu ở máy chủ. `GET /api/notifications`,
  `POST /api/notifications/read` (`{ ids }`, trả lại danh sách); đọc lại bằng `refetchInterval` 60 giây của Query. Câu dịch từ mã + tham số như
  Nhật ký máy chủ (`serverAudit`); câu của tài xế theo `notifications.driver.*`. Chuông hiện ở mọi vai trò có nguồn (`BELL_SOURCES`) — kể cả nút
  56 px của `/kho`, `/tai-xe` bản máy chủ; mã viewer là mã của **backend** (`getCachedCurrentUser`). Liên kết: chuyến tới `/chuyen/<mã chuyến>`
  khi `tripLinkable` và `trips.view`, kho `/kho?chuyen=<mã số>`, tài xế `/tai-xe/diem-giao?chuyen=<mã số>` (trừ chuyến đã đổi tài xế khỏi mình),
  `CREDIT_LOW_BALANCE` tới `/goi-cuoc` khi có `billing.manage`. Máy chủ có nguồn cho: tài khoản (`USER_*`), duyệt phương án, xếp xong, sự cố
  giao, nguy cơ trễ hạn, hoàn thành / huỷ / đổi trạng thái / đổi tài xế của chuyến, xác nhận tay gửi / bị từ chối, sự cố cấp chuyến báo / chuyển
  quản lý / gia hạn, trả lời yêu cầu hỗ trợ, sắp hết credit, việc của kho (điều phối viên: kho báo
  thiếu `STAGING_SHORTAGE_REPORTED`, kiện hỏng `LOADING_DAMAGE_REPORTED`, tìm thấy kiện `PACKAGE_FOUND`; quản lý công ty: kiện hỏng và quyết định
  bỏ kiện báo thiếu `STAGING_SHORTAGE_RESOLVED`; nhân viên kho: quyết định với kiện chính mình báo thiếu; tài xế của
  chuyến: chỉ khi chuyến quay về lập kế hoạch — kiện hỏng có kiện tựa lên, kiện thiếu bị bỏ —, câu `notifications.driver.replanDamaged` /
  `replanShortage`), đổi thứ tự điểm khi xe đang chạy (`TRIP_STOPS_REORDERED`, tài xế của chuyến). Chưa có nguồn nên không có ở chuông máy
  chủ: đăng nhập sai. Chi tiết (`server-audit-parts.ts`, dùng
  chung với Nhật ký máy chủ) chỉ hiện mã đã có nhãn trong từ điển — mã lạ bị bỏ, không hiện mã thô; chip trạng thái "trước → sau" chỉ khi cả hai
  phía có nhãn.
- **Bảng điều khiển** (theo nhóm `monitoring`; `dashboard-backend-api.ts`, DTO ở `dashboard-dto.ts`): đọc `GET /api/manager/dashboard?from&to` theo
  kỳ; số `null` là "—" kèm lý do, không MOCK RESULT; bảng và sheet chỉ có chuyến gần đây; `DASHBOARD_CAPABILITIES` bỏ cột máy chủ không trả.
- **Số đếm xu hướng của trợ lý Lumo** (`/nen-tang/tro-ly-lumo`, `assistantStats.view`; chỉ khi nhóm `assistant` nối máy chủ — kho mẫu không đếm
  gì nên không có mục điều hướng, mở thẳng đường dẫn là về màn chính; `platform/assistant-stats/`, DTO ở `assistant-stats-dto.ts`): đọc
  `GET /api/assistant/route-stats?from&to` (ngày `YYYY-MM-DD` giờ Việt Nam, tính cả hai đầu, tối đa 90 ngày — dài hơn là 400 `INVALID_INPUT`).
  Khoảng ngày trên URL (`tu`, `den`; mặc định 30 ngày tới hôm nay), ba nút chọn nhanh 7 · 30 · 90 ngày; form không gửi khoảng sai thứ tự,
  thiếu ngày hay quá 90 ngày và nói lý do dưới ô. Bốn ô số: tổng lượt, tỉ lệ trả ngay không gọi mô hình (`SMALL_TALK` + `PREPARED` +
  `CACHED` trên tổng), lượt gọi mô hình, tỉ lệ hỏi chi tiết (`ESCALATED` / `PREPARED`) — mẫu số 0 là "—" kèm lý do; bảng năm đường trả lời
  (số + phần của tổng), tỉ lệ ngôn ngữ, bảng chủ đề sắp xếp được (tên là câu hỏi trên nút gợi ý `assistant.topics.<id>.chip`, không rõ chủ đề
  là một dòng). Chủ đề từ 30 % hỏi chi tiết với ít nhất 5 lượt soạn sẵn mang nhãn "Nên xem lại câu soạn sẵn" (`needsReview`, luật thuần
  `assistant-stats.ts`). `partial` (máy chủ không đọc được nơi lưu bền) là banner cảnh báo; tổng 0 là trạng thái rỗng. Không chuỗi theo
  ngày nên không biểu đồ; số không chứa chữ khách gõ hay mã khách, màn nói điều đó.
- **Lumo học** (`/nen-tang/lumo-hoc`, `assistantLearning.manage`: quản trị hệ thống, hỗ trợ khách hàng; chỉ khi nhóm `assistant` nối máy chủ — kho mẫu
  không có bảng học nên không có mục điều hướng, mở thẳng đường dẫn là về màn chính; `platform/assistant-learning/`, DTO ở
  `assistant-learning-dto.ts`, luật thuần ở `assistant-learning.ts`, lớp mạng `assistant-learning-api.ts` trên `/api/assistant/learning`): nhân viên
  xem số liệu và câu Lumo trả lời yếu của 14 ngày gần nhất (`GET /signals`; câu yếu kèm loại, lý do, kênh), cho Lumo soạn nháp từ các câu đó
  (`POST /drafts`: chờ tới 95 giây — `ASSISTANT_TIMEOUT_MS` —, nút khoá khi đang chạy, không tự thử lại, bấm đôi không gửi lần hai), thêm / sửa
  mục kiến thức (tiêu đề ≤ 120, nội dung ≤ 600, câu hỏi và đáp án kiểm ≤ 500 chữ), hỏi thử (`POST /knowledge/{id}/try`, chỉ nháp và đã duyệt),
  duyệt, từ chối, gỡ, và chép ca kiểm (nút "Chép ca eval", `GET /eval-cases` vào clipboard; clipboard lỗi thì hiện JSON trong ô chỉ-đọc; chữ
  trên màn gọi là "câu hỏi kiểm tra", "eval" chỉ còn ở tên nút; hai nút đầu màn có hai khoá riêng). Danh sách đọc **bốn lần** `GET /knowledge?status=`
  (DRAFT, APPROVED, REJECTED, RETIRED): một lần đọc chung bị cắt ở 200 mục mới nhất của mọi trạng thái, làm rơi mục đã duyệt cũ khỏi danh sách và
  không còn gỡ được. Ba tab Nháp · Đã duyệt · Đã gỡ (đã bỏ và đã gỡ gộp, mới nhất trước); danh sách nào trả đủ 200 mục thì tab của nó nói chỉ liệt
  kê 200 mục mới nhất (tab gộp giữ đúng 200 mục mới nhất của cả hai). **Duyệt** luôn qua hộp xác nhận hiện đối tượng,
  tiêu đề và nội dung đầy đủ (thân cuộn là vùng có tên, focus được bằng bàn phím) rồi gửi `{ updatedAt }` y nguyên của bản đang hiện; **sửa** cũng gửi `updatedAt` của bản người sửa đã mở. Gỡ cũng
  xác nhận; từ chối và sửa thì không. 409 `ASSISTANT_KNOWLEDGE_STATE` khi duyệt: đóng hộp, tải lại danh sách, báo "Nội dung vừa đổi, hãy đọc
  lại rồi duyệt"; khi sửa: form vẫn mở với chữ đã gõ, tải lại danh sách, nút Lưu khoá (bản đã mở là bản cũ) — không mất chữ nào. Câu yếu của
  kênh `APP` không bao giờ mang `reply` (chữ của công ty khách không lên màn nền tảng) nên chỉ hiện câu hỏi. Mọi chữ từ máy chủ vẽ thành text,
  không HTML hay Markdown có liên kết; câu trả lời của Hỏi thử nằm trong vùng `role="status"` có mặt từ đầu. Xong thao tác với mục kiến thức, focus đi tới
  thông báo kết quả (nút vừa bấm thường đã sang tab khác), không rơi về body. 503 `ASSISTANT_LEARNING_UNAVAILABLE` (chưa chạy V63) là một trạng thái rỗng "Chưa bật phần học (chưa chạy
  V63)" và ẩn các nút thao tác. Đầu màn có một câu nói câu hỏi đã che email, số điện thoại và câu trả lời của công ty khách không hiện ở đây.
- **Đội xe, loại xe** (`fleet`; DTO ở `fleet-dto.ts`): đọc `/api/vehicles`, `/api/vehicle-types` (đủ mọi trang), cấu hình một xe
  `/api/vehicles/{id}/config`; xe ghép kích thước, cửa, vật cản, giới hạn của loại đang gắn; `RETIRED` là "Ngừng sử dụng". Điều phối viên và
  quản lý công ty đọc được (`fleet.view`, như `VEHICLES_READ` của backend). Ghi theo `fleet.edit` qua `fleet/backend/`, `vehicle-types/backend/`:
  sửa xe `PUT /api/vehicles/{id}`, xoá `DELETE /api/vehicles/{id}` (xe đã chạy chuyến xong thì máy chủ cho ngừng sử dụng thay vì xoá —
  `outcome` `RETIRED`; còn chuyến chưa xong là 409 `VEHICLE_IN_USE`), bảo dưỡng `POST|DELETE /api/vehicles/{id}/maintenance` (xe đang chạy
  chuyến: `VEHICLE_BUSY`), sửa / xoá loại xe `PUT|DELETE /api/vehicle-types/{id}` (loại còn xe gắn: `VEHICLE_TYPE_IN_USE`, mục Xoá mờ kèm lý
  do); sửa xe hay giới hạn của loại làm phương án của chuyến Đã lập kế hoạch lỗi thời ở máy chủ; xe ngừng sử dụng chỉ đọc. Trạng thái xe ghi
  chuyến đang dùng và ghi chú bảo dưỡng của máy chủ. Ngừng sử dụng có ở cả hai nguồn (bốn trạng thái của bộ lọc, thẻ đội xe của bảng điều
  khiển). Nối backend thì route dựng thẳng màn của `fleet/backend/`, `vehicle-types/backend/` (máy chủ chưa có khoảng hở nên form máy chủ
  không có ô đó); `fleet/vehicles-api.ts`, `vehicle-types/vehicle-types-api.ts` chỉ còn là lớp kho mẫu, không nhánh backend. Tìm nhanh
  đọc xe máy chủ qua `fetchVehicleRefs`. Trục trước / sau chỉ có khi cấu hình trả đủ vị trí và tải rỗng; loại chưa khai cửa thì cửa là mặt
  cắt lòng thùng (`doorUnknown`). Form loại xe máy chủ có hai ô tuỳ chọn (`VehiclePhysicalLimitsFields`): lệch trọng tâm ngang tối đa
  (`maxCogOffsetRatioY`, nhập %, trong (0, 50]) và tải trọng sàn (`floorLoadCapacityKgM2`, kg/m²); để trống là chưa khai, không tự điền; máy
  chủ bỏ qua `null` khi sửa nên xoá giá trị đã lưu bị chặn kèm lý do (`clearedPhysicalLimits`). Ô "Kiểu thân xe" như form kho mẫu: loại xe
  đọc ghi `bodyStyle` (tên enum; lạ hay vắng là tự chọn, `parseVehicleBodyStyle`); máy chủ giữ kiểu đã lưu khi vắng nên sửa về "Tự chọn" gửi
  `clearBodyStyle: true`; kiểu lạ là 400 `VEHICLE_BODY_STYLE_INVALID`; đổi kiểu không làm phương án nào lỗi thời.

### Lớp dữ liệu

Đường đi chuẩn khi làm màn mới:

1. Viết `features/<tên>/<tên>-api.ts` — nơi duy nhất biết về mạng. Chưa có backend thì trả mock sau một khoảng trễ giả.
2. Bọc bằng hook Query trong cùng feature (`useTripsQuery`).
3. Component chỉ gọi hook, không bao giờ gọi `-api.ts` trực tiếp.

Không màn nào giữ dữ liệu nghiệp vụ ở `useState`: mọi màn đọc/ghi kho mock qua Query (ví dụ trạng thái xe đọc `useVehicleStatesQuery`,
`['vehicles', 'states']`, `staleTime: 0` vì pha chuyến đổi ở màn khác; ghi bảo dưỡng vô hiệu hoá `['vehicles']`). Nhịp đọc lại
(`refetchInterval`) luôn bọc `pollInterval` (`lib/polling.ts`): lỗi liên tiếp thì nhịp giãn gấp đôi, năm lần thì dừng tới lần đọc được kế tiếp.

Tên hàm trong `-api.ts` theo hành động của endpoint ở issue backend (FE-0-09). Mỗi hàm export có một dòng comment ghi endpoint ngay trên nó
(`// POST /api/trips/{id}/optimize-route`), đầu file có bảng hàm → endpoint. Endpoint backend chưa có ghi "chưa có ở BE", kèm mã câu hỏi mở
(`(Q-07)`) khi PRD v2 có; hàm có sẵn lệch tên ghi "tên sẽ đổi khi nối BE: …" ở đầu file. Comment chỉ gồm phương thức + đường dẫn và các nhãn
ngắn đó — repo công khai, không chép luật nghiệp vụ hay nội dung tài liệu nội bộ. Nối backend chỉ thay thân hàm.

**Khoá Query:** mỗi feature một file hook `use*Query.ts` cạnh `-api.ts` của nó (ví dụ `['package-types']`, `['package-pool', …]`,
`['requirements', …]`, `['vehicle-types', …]` — không đặt dưới `['vehicles', id]` để khỏi va mã xe). Danh sách yêu cầu giao chỉ có một
khoá `['requirements', 'list']` (`REQUIREMENTS_LIST_KEY` của bản máy chủ): màn Yêu cầu giao, hộp đưa yêu cầu vào chuyến, form kiện và nhập
file kiện đọc qua cùng hook, không tự đặt khoá khác. Dữ liệu gắn một chuyến (sẵn sàng tối
ưu, yêu cầu giao đã vào chuyến `['trips', tripId, 'requirements']`, báo cáo, lần chạy, so sánh các phương án của một lần chạy
`['trips', tripId, 'run-comparison', runId]`) nằm dưới `['trips', tripId, …]` để mọi ghi của chuyến làm mới chúng; phần thêm cho chuyến ở file
riêng (`trips/trip-extras-api.ts` + `useTripExtrasQuery.ts`) để không đụng `trips-api.ts`. Khoá **không cần mang người dùng hay công ty**:
`AuthProvider` xoá cả cache Query lúc đăng xuất và lúc đăng nhập (`AuthProvider.dom.test.tsx`); chỉ thêm người xem vào khoá khi kết quả tính
theo người xem ngay ở client (`['notifications', id, vai trò]`). Hai ngoại lệ ngoài khoá chuyến, vì mutation chờ mọi truy vấn khớp khoá bị
vô hiệu làm mới xong: **người đã duyệt ở Planner** `['plan-approval', revisionId]` (`viewer-api.ts` → `usePlanApprovalQuery`; dưới khoá chuyến thì
bấm Duyệt chờ nó, Planner dựng lại trên revision mới và mất toast lẫn điều hướng; revision bất biến nên không cần làm mới) và **nhãn QR** của
kho / tài xế `['warehouse-labels', id]`, `['driver', 'labels', id]` (mỗi lần ghi bước xếp, dỡ phải chờ tải lại nhãn).

**Lọc theo công ty nằm ở tầng kho** (FE-0-02, D-64), như backend lọc mọi truy vấn theo `company_id`: component, hook và `-api.ts` **không tự lọc
theo công ty** và không cần biết công ty của người xem. Kho xét phiên của chính nó (`lib/mock-db/tenancy.ts`; mọi `db-*.ts` đọc/ghi qua
`ctx.scope`), ba phạm vi:

- **Phiên của một công ty** (`User.companyId`): hàm liệt kê chỉ trả bản ghi của công ty đó; đọc theo mã bản ghi của công ty khác là
  `NOT_FOUND` như bản ghi không tồn tại (tra mã QR: `QR_UNKNOWN`); ghi vào bản ghi của công ty khác, hoặc tham chiếu tới nó — gán xe, tài
  xế, loại kiện, kiện, chuyến của công ty khác — là `FORBIDDEN_COMPANY`.
- **Phiên nền tảng** (ba vai trò không thuộc công ty nào): mọi hàm dữ liệu vận hành từ chối `COMPANY_REQUIRED`. Người dùng, nhật ký và danh
  sách công ty không phải dữ liệu vận hành: nền tảng đọc hết, người của công ty chỉ đọc của công ty mình (ai tạo, sửa, khoá được ai: mục 1).
  Yêu cầu liên hệ của khách không thuộc công ty nào: chỉ phiên nền tảng đọc và xử lý (`ctx.scope.guestContacts`), phiên của một công ty bị
  `ROLE_NOT_ALLOWED`.
  Màn cần tên chuyến, xe để đọc nhật ký hay thông báo gọi `listAuditNames` — theo phạm vi nhật ký, không đòi quyền vận hành — không gọi
  `listTrips` / `listVehicles`.
- **Không có phiên** (test logic kho bằng `createMockDb()`, dựng seed, hai trang tài liệu `/kieu-dang`, `/thanh-phan` ngoài `RequireAuth`, và
  khách ở hai trang công khai `/gioi-thieu`, `/bang-gia` — chỉ đọc danh mục gói và gửi yêu cầu liên hệ, `createGuestContact` không cần phiên):
  **không lọc**; bản ghi tạo ra thuộc công ty mặc định `LOG-001`. Luật "bản ghi chỉ tham chiếu bản ghi cùng công ty" vẫn giữ. Test cần đúng
  dữ liệu của một công ty thì đặt phiên: `db.restoreSession(mã người dùng)` (không ghi nhật ký) hoặc `signedInAs`.

Bản ghi mang công ty: `Trip.companyId`, `PackageType.companyId`, `VehicleType.companyId`, `DeliveryRequirement.companyId`, `Package.companyId`,
`AuditEvent.companyId` (công ty của phiên đã ghi; `null` khi là tài khoản nền tảng; lần đăng nhập sai ghi công ty của tài khoản bị thử). Xe
lưu công ty cạnh `VehicleConfig` trong kho (`vehicleCompany`, D-04); revision và lần chạy tối ưu thuộc công ty của chuyến, không lưu riêng.
Thêm hàm công khai vào kho thì khai nó ở bảng `PROBES` của `tenancy.test.ts` — thiếu là test đỏ.

**Kho kiện, yêu cầu giao, loại hàng**

**Kho kiện theo mô hình backend** (FE-3b-01). Kiện là `Package` (`PK-NNNN`, Phương Nam `PK-PN-NNNN`): `companyId`, `packageCode` (mã của bên
gửi; nơi tạo không đưa thì bằng mã của kho), `qrToken`, kích thước và khối lượng **của chính kiện**, `handlingClass`, `packagingKind?`,
`destination`, `packageTypeId?`, `status`, `flags`, `source` (`IMPORT | MANUAL | TRIP`), `requirementId?` (yêu cầu giao đang giữ kiện), `tripId?`,
`stopId?`, người và thời điểm tạo. Trạng thái **ghi thật**, không suy lúc đọc — chỉ `movePackage` (`db-packages.ts`) đổi `status`, theo bảng
`PACKAGE_TRANSITIONS`: `IMPORTED → ASSIGNED → STAGED → LOADED → IN_TRANSIT → DELIVERED | RETURNED`; `ASSIGNED`, `STAGED`, `LOADED` được về
`IMPORTED` (rời chuyến); sai bảng là `INVALID_PACKAGE_STATUS_TRANSITION`. Kiện của chuyến đổi trạng thái ở **mốc chốt** của chuyến
(`db-package-progress.ts`): đưa yêu cầu giao vào chuyến → `ASSIGNED` kèm chuyến và điểm giao; kho **soạn** một kiện → `STAGED` ngay lúc đối chiếu
bằng nhãn (soạn bằng xác nhận tay: khi điều phối viên duyệt); kiện bị bỏ lúc soạn (thiếu) hoặc lúc xếp (hỏng) về `IMPORTED` kèm cờ `NOT_FOUND` /
`DAMAGED` ngay lúc đó; xếp xong → `LOADED` (mốc chốt, vì kết quả xếp còn bị gỡ khi xác nhận tay bị từ chối); xuất phát → `IN_TRANSIT`; hoàn tất
điểm giao → kiện đã dỡ `DELIVERED`, kiện ở lại xe (khách từ chối, sự cố khác) `RETURNED`; huỷ chuyến trước khi xe chạy hoặc gỡ yêu cầu giao khỏi
chuyến → `IMPORTED`; huỷ chuyến Đang vận chuyển → kiện chưa giao `RETURNED`. Cờ `NOT_FOUND` / `DAMAGED` chỉ gắn trên kiện `IMPORTED`; kiện mang
cờ không vào yêu cầu giao hay chuyến được (`PACKAGE_FLAGGED`, `isSelectablePackage`); `clearPackageFlag` chỉ điều phối viên gọi được
(`ROLE_NOT_ALLOWED`) và ghi nhật ký; nhân viên kho gỡ cờ `NOT_FOUND` bằng `reportPackageFound` khi tìm thấy lại kiện (FE-3b-06). Mã QR cấp một
lần lúc tạo, `updatePackage` không đổi nó. Mã QR là chuỗi ngẫu nhiên `LM-XXXX-XXXX-XXXX` (Crockford base32) không chứa dữ liệu kiện, cấp cho
mọi kiện kho kiện — kể cả kiện thêm trong chuyến; dưới Vitest sinh từ bộ số có hạt giống (tất định), app dùng `Math.random`.

**Yêu cầu giao** (`DeliveryRequirement`, FE-4b-01, D-72, D-91 → D-93; `requirement-model.ts`): mã `REQ-NNN` (Phương Nam `REQ-PN-NNN`),
`companyId`, `destinationName`, `address`, `lat?` / `lng?` (có cả hai hoặc không có), `deadline` (ISO), `priority` (`LOW | NORMAL | HIGH | URGENT`),
`packageIds`, `note?`, `status`, `tripId?`, người và thời điểm lập. Dòng kiện của yêu cầu nằm ở `DbState.tripPackageLinks` với `requirementId`;
điểm giao của yêu cầu là điểm của các dòng đó. Kho **ghi** ba trạng thái: `PENDING` → `ASSIGNED` (đưa vào chuyến) → `IN_TRIP` (xe xuất phát);
gỡ khỏi chuyến hoặc huỷ chuyến trước khi xe chạy đưa yêu cầu về `PENDING` (D-91). "Đã giao" (`DELIVERED`) và "Giao thiếu" (`PARTIAL`) **suy lúc
đọc** bằng `requirementStatus(requirement, kiện)`: có kiện mang cờ hoặc hoàn trả là giao thiếu (D-92); đang giao mà mọi kiện đã giao là đã
giao. Luật của kho (`db-requirements.ts`, `db-requirement-trips.ts`): kiện phải `IMPORTED`, không cờ, chưa thuộc yêu cầu khác; hạn phải ở
tương lai theo đồng hồ của kho, chỉ kiểm khi tạo hoặc khi đổi hạn (`REQUIREMENT_DEADLINE_PAST`); còn `PENDING` thì sửa mọi trường, đã vào
chuyến chỉ sửa hạn và ưu tiên (`REQUIREMENT_NOT_PENDING`), đã giao xong thì không sửa (`REQUIREMENT_STATUS_INVALID`); xoá chỉ khi `PENDING`.
Ưu tiên → `priority` / `mustLoad` của dòng kiện khi vào chuyến chỉ nằm ở **một bảng** `REQUIREMENT_CARGO_PRIORITY` (D-93, đã xác nhận: Khẩn 4
và bắt buộc xếp, Cao 3, Bình thường 2, Thấp 1); đổi ưu tiên của yêu cầu đã vào chuyến còn lập kế hoạch thì dòng kiện đổi theo và phương án
lỗi thời. Nhật ký: nhóm `requirement` (`created`, `updated`, `deleted`, `assigned`, `unassigned`), đối tượng `requirement`.

**Màn Yêu cầu giao** (`features/requirements`, FE-4b-02): `requirements-api.ts` → `useRequirementsQuery.ts`; ghi yêu cầu làm mới `['requirements']`, `['package-pool']`, và — khi sửa, đưa vào hay gỡ khỏi chuyến — `['trips']`, `['dashboard']`, `['warehouse']`. Bảng
(`RequirementsPage`, hàm thuần `requirement-list.ts`): mặc định sắp theo hạn gần nhất trước; lọc `trang-thai`, `uu-tien`, khoảng hạn
`han-tu` / `han-den` (ngày theo giờ Việt Nam) là slug trên URL; bấm mã yêu cầu mở `RequirementDetailDialog`. Mã chuyến là dòng thứ hai của cột
Trạng thái, không có cột riêng; dưới hạn có "Còn …" (hổ phách) hay "Quá hạn …" (đỏ) chỉ khi yêu cầu chưa giao và còn dưới 24 giờ hoặc đã quá
(`deadline-note.ts`, thuần; bản máy chủ chỉ nói tới lúc xe xuất phát vì yêu cầu giao xong vẫn ở `IN_TRIP`). Form (`RequirementFormDialog`,
luật thuần ở `requirement-form.ts`, schema zod chỉ gắn câu lỗi vào ô): hạn nhập bằng ô ngày + ô giờ theo giờ của máy; ô chọn kiện có ô lọc
theo điểm đến ghi trong file; hai **cảnh báo không chặn lưu** (`packageWarnings`) — kiện khác loại hàng, điểm đến trong file khác điểm đến của
yêu cầu; yêu cầu đã vào chuyến thì chỉ ô hạn và ưu tiên còn sửa. Ô theo dõi giá trị đang gõ (`useWatch`) đặt trong component con để thân form
và ô chọn kiện hàng trăm dòng không vẽ lại theo từng phím. Toạ độ là **ô riêng của form** (`CoordinatePicker`): để trống cả hai ô là bỏ toạ độ;
đổi địa chỉ không tự bỏ toạ độ. Điều phối viên chỉ xem và "Đưa vào chuyến" (`RequirementAssignDialog`, FE-4b-04: chỉ chọn chuyến Nháp / Đã lập
kế hoạch — **không chọn điểm giao**, hộp thoại nói trước yêu cầu gộp vào điểm nào hay chuyến thêm điểm mới, `stopOfRequirement`); Chi tiết chuyến
có thẻ "Yêu cầu giao của chuyến" (`TripRequirementsCard`: theo thứ tự điểm giao, kèm hạn và ưu tiên).

**Ô chọn toạ độ** `CoordinatePicker` (`@/components/map`, FE-4b-03, D-72) dùng chung cho yêu cầu giao, điểm giao thêm tay, kho xuất phát: giá trị
là **chữ** của hai ô vĩ độ / kinh độ (`CoordinateText`), đổi thành số bằng `parseCoordinates` (thuần, trả mã lỗi theo ô; nhận dấu chấm lẫn dấu
phẩy); form giữ một trường `{ lat, lng }` qua `Controller` và chặn lưu bằng cùng hàm đó, câu lỗi của từng ô do ô chọn toạ độ tự hiện (sau khi
con trỏ rời nhóm ô, hoặc `showErrors` khi form đã bấm lưu). Ba lối nhập: danh sách **địa danh mẫu** (`SEED_PLACES` ở `seed-places.ts`, **toạ độ
gần đúng ở mức khu vực**; tìm bỏ dấu `searchPlaces`, combobox + listbox), gõ tay, và bấm lên bản đồ (`CoordinatePickerMap`, chunk lười) **chỉ
khi có `VITE_GOONG_MAPTILES_KEY` và WebGL**. Tìm địa chỉ đi qua `places-api.ts`: kho mẫu tìm trong địa danh mẫu; đăng nhập bằng máy chủ thì `GET /api/places/autocomplete` · `/detail`
(máy chủ gọi Goong, trình duyệt không), cho điều phối viên, quản lý công ty, tài xế, quản trị công ty và quản trị hệ thống — vai trò khác
không có ô tìm (`addressSearchAvailable`), gõ toạ độ.

**Lập chuyến** (FE-4b-04, D-73, D-76): `Trip` có `departureAt` (ISO) và `depot` (`CompanyDepot`, mặc định kho của công ty); `scheduledDate`
luôn là ngày của `departureAt` theo giờ Việt Nam — đổi giờ xuất phát thì ngày chạy theo, chỉ đổi ngày thì giữ giờ trong ngày; hai trường không
làm phương án lỗi thời; như máy chủ, kho đã bắt đầu xếp thì không đổi gì của chuyến nữa (`TRIP_LOCKED`; `TRIP_INVALID` khi giờ không đọc được hoặc kho thiếu tên / toạ độ). Form
chuyến nhập ngày + giờ theo giờ Việt Nam (`departureAtOf`) và **không nhập điểm giao khi tạo**; form sửa chỉ đổi chữ của điểm đang có (điểm
tự sinh khoá tên và địa chỉ). **Điểm giao tự sinh** (`trip-stops.ts`, thuần): đưa yêu cầu vào chuyến (`assignDeliveryRequirement(requirementId,
tripId)`) gộp vào điểm có cùng khoá `stopKey` — địa chỉ chuẩn hoá (chữ thường, bỏ dấu câu, gộp khoảng trắng, **giữ dấu tiếng Việt**) + toạ độ
tới 5 chữ số lẻ; chưa có toạ độ là một giá trị riêng — không có thì sinh điểm `generated` cuối tuyến (mã `STOP-NN` kế tiếp). `DeliveryStop` có
`lat?` / `lng?`, `generated?`, `deadline?`, `priority?`: hạn = hạn sớm nhất, ưu tiên = cao nhất của các yêu cầu có dòng kiện ở điểm, kho ghi
lại (`withStopDemands`) mỗi khi yêu cầu vào / rời chuyến, đổi hạn hay ưu tiên, hoặc dòng kiện / thứ tự điểm đổi. Gỡ yêu cầu hoặc bỏ kiện:
điểm `generated` không còn dòng kiện nào tự mất, kiện ở các điểm sau đánh số lại; điểm thêm tay (Chi tiết chuyến → "Thêm điểm giao",
`StopFormDialog`, `trip-stops-api.ts`) ở lại và không có hạn. Chuyến chưa có điểm giao thì chưa gõ / nhập kiện tay được. Thêm, bớt điểm sau
khi đã chốt thứ tự điểm giao đưa chuyến về Nháp (mục "Dữ liệu dùng chung và tối ưu").

**Kiện Đã nhập đưa thẳng vào chuyến** (FE-4b-05, D-68): `addTripPackages(tripId, packageIds, target)` (điểm đang có hoặc điểm tay mới),
`removeTripPackage`, `listTripPackages` (kèm đường vào chuyến `REQUIREMENT | POOL | TRIP`) ở `db-trip-pool.ts`; kiện phải `IMPORTED`, không cờ,
không thuộc yêu cầu nào; sang `ASSIGNED`, không có hạn; bỏ khỏi chuyến về `IMPORTED`. Liên kết dòng mang `fromPool`: sửa dòng chỉ đổi `stopId`
của kiện, không ghi đè mã, kích thước, điểm đến. Lớp API `trips/trip-pool-api.ts` → `useTripPoolQuery.ts` (khoá `['trips', tripId,
'pool-packages']`); Chi tiết chuyến có thẻ "Kiện đưa thẳng từ kho kiện" và hộp thoại `PoolPackagePicker` (ô chọn điểm chỉ liệt kê điểm tay).
Nhật ký: `trip.packagesAdded`, `trip.packageRemoved`.

**Kiện thêm ngay trong chuyến tự vào kho kiện** (FE-3b-07, D-68): sau mỗi lần ghi dòng kiện hay điểm giao của chuyến (`createTrip`, `updateTrip`,
gỡ yêu cầu giao khỏi chuyến), `syncTripPool` (`db-trip-packages.ts`) giữ cho mỗi instance của dòng (`quantity`) một bản ghi `Package` nguồn
`TRIP`, `ASSIGNED`, kèm chuyến và điểm giao, mã QR thật cấp ngay; `packageCode` là mã instance (`PKG-001-07`), điểm đến là địa chỉ điểm giao,
loại hàng lấy `handlingClass` của dòng (vắng là `STANDARD`). Tăng số lượng tạo thêm kiện; giảm số lượng hoặc xoá dòng trả kiện về `IMPORTED`;
sửa kích thước, loại hàng hay điểm giao của dòng thì kiện đổi theo, mã QR giữ nguyên. Không ghi sự kiện nhật ký riêng — `trip.created` /
`trip.updated` đã nói. Liên kết instance ↔ kiện nằm ở `DbState.tripPackageLinks` (ngoài `Trip`, kiện thứ i là instance thứ i của dòng); dòng
của yêu cầu giao dùng kiện của yêu cầu (liên kết mang `requirementId`), dòng của yêu cầu bị sửa số lượng thì được cấp kiện riêng. Nhãn của chuyến
(`tripLabels`), quét khi xếp / dỡ, in nhãn và tra cứu đều dùng mã QR của kiện kho kiện; tiến độ chuyến ghi trạng thái cho cả kiện nguồn `TRIP`
(`lineInstances`). Mẫu nhập kiện trong chuyến có cột cuối tuỳ chọn `handlingClass` (mã hoặc nhãn vi / en, lỗi `HANDLING_CLASS_INVALID`), form
kiện có ô "Loại hàng" — chỉ ghi vào kiện khi người dùng chọn, để lưu lại một kiện cũ không làm phương án lỗi thời; bảng kiện của chuyến có nút
"In nhãn QR" (`labels.print`) mở `/kien-hang/nhan?chuyen=<mã>`.

**Phân tách hàng — một chuyến một loại hàng** (FE-4b-06, D-74). Luật thuần ở `domain/constraints/segregation.ts`: `segregation(dòng kiện, xe)`
trả loại đang khoá (loại của dòng kiện đầu tiên; dòng không ghi loại là `STANDARD`; chuyến rỗng là `null` — khoá tự tính lại), nhóm theo loại,
xung đột (mọi dòng khác loại đang khoá) và cảnh báo xe `HAZARDOUS_VEHICLE_REQUIRED` (có hàng nguy hiểm) · `REFRIGERATION_MISSING` (có hàng
lạnh mà xe không có vật cản `COOLING_UNIT` — D-74, đã xác nhận); `addedConflicts` so trước / sau. Kho kiểm **ở mọi lối kiện vào
chuyến** qua một hàm `settleSegregation` (`db-trip-segregation.ts`), gọi trước khi ghi: đưa yêu cầu giao vào chuyến, đưa kiện kho kiện thẳng
vào chuyến, gõ / nhập / sửa / nhân bản dòng kiện (`updateTrip`), tạo chuyến có sẵn kiện. Có xung đột **mới** mà chuyến chưa có lý do và nơi gọi
không đưa lý do: `CARGO_SEGREGATION_CONFLICT { tripId, lockedClass, packages }` (mã của bên gửi với kiện kho kiện, mã dòng với kiện gõ tay),
không ghi gì. Nơi gọi đưa `overrideReason` (bắt buộc — `REASON_REQUIRED`; tối đa 500 ký tự — `OVERRIDE_REASON_TOO_LONG`): kho lưu
`Trip.overrideReason` và ghi `trip.segregationOverridden` (lý do, loại đang khoá, số kiện khác loại); chuyến đã có lý do thì kiện khác loại
thêm sau đi tiếp; chuyến hết kiện khác loại thì kho gỡ lý do. `getTripSegregation` đọc, `overrideTripSegregation` ghi / sửa lý do cho xung đột
đang có (chỉ khi còn lập kế hoạch). Kiểm tra sẵn sàng tối ưu có mục `CARGO_SEGREGATED`: xung đột chưa có lý do là chưa đạt, đã có lý do là
cảnh báo.  `assignRequirementToTrip`,
`addTripPackages`, `savePackage`, `importPackages` nhận thêm `overrideReason`. UI: thẻ "Phân nhóm hàng" (`SegregationCard`, cột phải Chi tiết
chuyến, mọi pha) và hộp vượt luật `SegregationOverrideDialog` dùng chung qua `useSegregationGuard`: lần ghi bị từ chối vì xung đột mở hộp thoại,
lưu lý do là gọi lại đúng lần ghi đó kèm lý do — mở từ một hộp thoại có `<form>` thì đặt **ngoài** form đó.

**Loại hàng** `HandlingClass` (`STANDARD | FRAGILE | REFRIGERATED | HAZARDOUS | HIGH_VALUE`, FE-3b-04) khai ở `domain/models/package.ts`;
`CargoPackage` có thêm `handlingClass?` — trường ngoài type Spec, khai tường minh trong `spec-contract.test.ts`. `cargoFromPackage(pkg,
packageType?)` dựng dòng kiện Spec từ kiện kho kiện: có loại kiện thì lấy hướng đặt, xếp chồng, tải trên của loại; không có thì mặc định theo
loại hàng (`FRAGILE` không cho đè lên, loại khác chịu ba lần khối lượng của nó). Nhãn loại hàng, trạng thái và cờ kiện khai một lần ở nhánh
`common` (`handlingClasses`, `packageStatuses`, `packageFlags`); chip loại hàng là `components/HandlingClassChip` — chỉ hai loại đổi cách
xếp cả chuyến có màu: Nguy hiểm đỏ, Hàng lạnh xanh lam (azure); Thường, Dễ vỡ, Giá trị cao xám (slate) — nhận ra bằng icon và chữ.

**Giới hạn theo loại xe và loại kiện** (FE-5b-01, D-78, D-79). Loại xe (`VehicleType`) có `frontAxleLimitKg?`, `rearAxleLimitKg?` (để trống là
chưa khai) và `maxCogOffsetRatio` (mặc định 0,15, trong (0, 0,5]; form `/doi-xe/loai-xe` nhập bằng %, `vehicle-type-form.ts`). `VehicleConfig`
có ba trường cùng tên, **ngoài type Spec** (khai ở `spec-contract.test.ts`): kho lưu xe không kèm giới hạn và **ghép giới hạn của loại xe đang
gắn lúc đọc** (`listVehicles`, `getVehicle` → `withTypeLimits`, `vehicle-limits.ts`), nên request tối ưu và revision chụp đúng giới hạn lúc
chạy; xe chưa gắn loại không có trường nào — tải trục so với `axles[].maxLoadKg`, trọng tâm dùng `DEFAULT_MAX_COG_OFFSET_RATIO`. Sửa giới hạn
của loại, hoặc gắn / gỡ loại làm **giới hạn hiệu lực** của xe đổi (`sameLimits`), làm phương án của chuyến đang lập kế hoạch với xe đó lỗi thời,
như khi sửa xe. **Kiểu thân xe** `VehicleType.bodyStyle?` (`VEHICLE_BODY_STYLES` ở `types/vehicle-body-style.ts`: bốn kiểu van và bốn kiểu xe tải — form chỉ liệt kê
kiểu khung 3D đang vẽ được; nhãn `common.vehicleBodyStyles`) **chỉ đổi hình xe ở khung 3D**: kho kiểm giá trị (`VEHICLE_TYPE_INVALID`
`{ field: 'bodyStyle' }`), vắng là xoá; không ghép vào xe, không vào request tối ưu hay revision, `sameLimits` không xét nên đổi kiểu không
làm phương án nào lỗi thời. Form loại xe kho mẫu có ô chọn "Kiểu thân xe" mở ở "Tự chọn theo kích thước" (giá trị canh `AUTO` của
`vehicle-type-form.ts`, không gửi kiểu nào); form máy chủ có cùng ô (mục 9 "Đội xe, loại xe"). Khung 3D đọc kiểu **lúc vẽ**, theo loại đang
gắn với chính xe đang vẽ: `fetchVehicleBodyStyle(mã xe)` (`vehicle-types-api.ts`, ghép `listVehicleTypes` với `listVehicleTypeAssignments` —
mọi vai trò công ty đọc được) → `useVehicleBodyStyle` (khoá `['vehicle-types', 'body-style', mã xe]`, dưới `['vehicle-types']` nên lưu hay
gắn loại xe làm khung đang mở vẽ lại) → prop `vehicleBodyStyle` của `SceneCanvas`; Planner và phiên xếp ở kho chờ lần đọc đầu rồi mới dựng
khung 3D (`settled`) để xe không đổi dáng ngay sau khi hiện; tài xế đọc khi mở màn điểm giao (khung chỉ dựng khi bấm "Xem vị trí hàng"). Màn của máy chủ không
qua hàm đó (`fetchVehicleBodyStyle` trả `null` khi nhóm `fleet` nối): Planner, kho, tài xế đọc `bodyStyle` ngay trong cấu hình xe, phiên
xếp, phương án của tài xế (mục 9), vắng là khung tự chọn dáng; xem trước ở form xe kho mẫu vẽ kiểu của loại xe đang chọn ở ô "Loại xe" của form (chưa gắn loại:
  `undefined`); trang giới thiệu không truyền. Bảng thông số xe của Planner có dòng "Kiểu thân xe" chỉ khi loại xe đã khai (`vehicleFacts(xe, kiểu)`), kèm chữ "Hình minh hoạ".
Loại kiện (`PackageType`) có `maxStackWeightKg`, `rotationAllowed`, `fragile` — hình chiếu của `maxTopLoadKg` / `stackable`, `allowedOrientations`, `fragilityLevel`, kho ghi lại mỗi lần lưu (`backendLimitsOf`); chiều backend → Spec là `specFieldsOf`
(`package-type-limits.ts`). Form loại kiện có công tắc "Cho phép xoay kiện": bật khi còn hơn một hướng đặt, tắt đưa hướng đặt về riêng `LWH`.

**Quy tắc xếp chồng nhập vào** (kho mẫu và máy chủ như nhau): form kiện của chuyến, form loại kiện và file nhập chỉ có công tắc **Hàng dễ vỡ** (không đặt gì
lên trên) và ô **Tải trên tối đa** (kg; để trống là không giới hạn, 0 là không đặt gì lên trên) — không ô mức dễ vỡ, xếp chồng, nhóm kiện, độ ưu tiên
hay bắt buộc xếp. Ba trường của Spec (`fragilityLevel`, `stackable`, `maxTopLoadKg`) đổi qua lại ở **một chỗ** `domain/cargo/stacking-rule.ts`
(`isFragile`, `stackingOf`, `topLoadOf`; không giới hạn ghi thành `UNLIMITED_TOP_LOAD_KG`). `priority` và `mustLoad` vẫn là trường của Spec: chỉ yêu cầu
giao ghi (`REQUIREMENT_CARGO_PRIORITY`), bộ xếp mẫu dùng để chọn kiện trước, không chặn chạy hay duyệt.

**Ngưỡng ràng buộc** (FE-5b-04, D-79). Trọng tâm hàng (`checkCenterOfGravity`): lệch ngang `COG_LATERAL` và lệch dọc `COG_LONGITUDINAL` (kèm
phía bị dồn về) khi vượt `maxCogOffsetRatio` × chiều rộng / chiều dài lòng thùng; `COG_HIGH` giữ ngưỡng nửa chiều cao (`COG_HEIGHT_RATIO`);
cả ba là cảnh báo, không chặn Duyệt. Diện tích tựa tối thiểu mặc định **0,7** ở một chỗ (`DEFAULT_MIN_SUPPORT_RATIO` của
`domain/constraints`): dòng kiện dựng từ loại kiện / kiện kho kiện, kiện mới của form và file nhập thiếu cột; kiện seed giữ số đã khai. Lý do
chưa xếp thêm `CONSTRAINT_VIOLATED` kèm `violatedConstraints` (issue đủ mã + tham số, dịch bằng `formatIssue` ở danh sách "Kiện chưa xếp");
mock không dùng lý do này: tải trục chỉ là cảnh báo, không loại kiện nào. Thêm mã
ràng buộc: `CONSTRAINT_CODES`, `issues` vi / en, một mẫu trong `issue-message.test.ts`.

**Màn Kho kiện** (`features/package-pool`, FE-3b-03, FE-3b-02): tạo kiện, nhập file, gỡ cờ làm mới `['package-pool']`, `['package-types']`, `['requirements']`.
Bảng (`PackagesPage` + `PackagesTable`, hàm thuần `packages-list.ts`): mới nhất trước; tab trạng thái `trang-thai` và ba bộ lọc `loai-hang`,
`co`, `gan` (đã / chưa vào yêu cầu giao hay chuyến) là slug trên URL; bấm dòng mở `PackageDetailPanel` (mã QR, cờ, lịch sử), panel mở thì bảng bỏ
bốn cột đã có trong panel. **Lịch sử kiện** là `Package.history` do kho ghi ở đúng chỗ đổi kiện (tạo, `movePackage`, gắn / gỡ cờ) — màn không
suy từ nhật ký; `fetchPackageDetail` ghép tên người làm. "Thêm kiện" là form một kiện (`package-form.ts`, lỗi là mã), có ô "Bao bì"
tuỳ chọn. **Bao bì ghép lúc đọc phương án** (`packagingByInstance` từ nhãn của chuyến, ở `fetchPlanSource`, `fetchWarehouseTrip`,
`fetchDriverTrip`): không nằm trong dòng kiện, request tối ưu hay revision, nên khai bao bì không đổi mã job và không làm phương án lỗi thời.
Chuyến mẫu của trang giới thiệu và `/phuong-an-mau` khai bao bì cùng cách: bảng `LANDING_PACKAGING` (`landing-sample.mock.ts`) đứng ngoài request.
**Nhập file**
(`package-pool-import.ts`, hàm thuần trả mã): cột `package_code, length, width, height, weight, handling_class, destination` + tuỳ chọn
`package_type`, tìm theo tiêu đề vi / en, đơn vị cm / kg; lỗi file là mã `dataErrors` (`UNSUPPORTED_FILE_TYPE`, `EMPTY_FILE`, `FILE_TOO_LARGE`
10 MB, `BATCH_TOO_LARGE` 1.000 dòng, `IMPORT_COLUMNS_MISSING`); lỗi dòng kèm số dòng của file (tiêu đề là dòng 1): `PACKAGE_CODE_REQUIRED`,
`INVALID_DIMENSION`, `INVALID_WEIGHT`, `INVALID_HANDLING_CLASS`, `DESTINATION_REQUIRED`, `DUPLICATE_PACKAGE_CODE`, `PACKAGE_TYPE_NOT_FOUND`;
cảnh báo `PACKAGE_CODE_EXISTS` không chặn. Còn một dòng lỗi thì nút Xác nhận vô hiệu và `confirmPackageImport` từ chối
`PACKAGE_IMPORT_INVALID`; xác nhận gọi `createPackages(rows, 'IMPORT')` một lần, nhật ký `package.importConfirmed` (thêm lẻ là
`package.created`). Tìm nhanh: nhóm `pool` theo `packages.view`.

**Nhãn in** (`PackageLabel`, khổ ở `label-sheet.ts`, FE-3b-05, D-71): in bằng trình duyệt, A4 dọc lề 10 mm, **bốn nhãn mỗi trang** (2 × 2, khe
4 mm), mỗi nhãn 93 × 134 mm — khổ PDF của backend chưa chốt. Nhãn có mã QR kèm mã chữ, mã của bên gửi, loại hàng, kích thước (cm), khối lượng
(kg), điểm đến, mã của kho kiện, logo `mono`, tên loại kiện (nếu có) và công ty; kiện `FRAGILE` thêm khung "Hàng dễ vỡ". Không nền màu (in đen
trắng), chữ dài xuống dòng chứ không cắt. Mọi cỡ trong nhãn là `em` của cỡ chữ gốc — bản in gốc 4 mm, bản xem trên màn gốc 16 px — nên hai bản
một bố cục. Trang nhãn đọc kiện từ URL: `?kien=<mã,…>` hoặc `?chuyen=<mã chuyến>`; không chọn gì thì không có nhãn nào. In lại giữ nguyên mã QR.
Nút quay lại về nơi bấm in (`labelsBackTarget`): chuyến, Tra cứu kiện (`&tu=tra-cuu`), không thì Kho kiện; người không mở được đích đó về Tra cứu
kiện.

**Tra cứu kiện** `/tra-cuu-kien` (`PackageLookupPage`, hàm thuần `package-lookup.ts`, FE-3b-06, D-63, D-92): quét bằng `QrScanDialog`
(`scanPackage` → `GET /api/packages/scan/{qrToken}`) hoặc gõ mã QR / mã của bên gửi (`lookupPackages`, khớp đúng cả mã, không
phân biệt hoa thường). Backend: mã số thường vẫn là Package Code; tra ID nội bộ phải dùng `id:123`. Query `packageCode` được server lọc exact theo company từ principal, trim đầu/cuối và giữ khoảng trắng bên trong. FE kiểm lại mã và identity trước khi mở detail, không union/fallback sang ID khác; lỗi 403/500/network được hiển thị. Quyền đọc lookup là `packages.lookup`, không phải `packages.manage`; không đổi quyền ghi hoặc workflow CODE/QR của Warehouse. Mã đang tra nằm trên URL (`?ma=`, kiện đã chọn `&kien=`). Một kiện: thẻ kiện;  nhiều kiện trùng mã của bên gửi: danh sách để chọn; không khớp, hoặc là kiện của công ty
khác: "Không tìm thấy" (`QR_UNKNOWN`), không lộ dữ liệu. Hành động theo vai trò (`lookupActions`): "In lại nhãn" (`labels.print`); điều phối
viên gỡ cờ, mở kiện ở Kho kiện và mở chuyến; nhân viên kho **quét** thấy kiện mang cờ "Không tìm thấy" thì cờ được gỡ ngay, **gõ mã** thì thẻ
có nút "Đã tìm thấy kiện này" — cả hai gọi `reportPackageFound` (chỉ vai trò kho, chỉ cờ `NOT_FOUND`; máy chủ `POST /api/packages/{id}/found`), kho
ghi sự kiện `package.found` và điều phối viên thấy ở chuông. Nút gỡ cờ của thẻ và của chi tiết kiện theo `trips.edit`: kho mẫu và máy
chủ chỉ cho điều phối viên gỡ cờ. "Quét mã QR" là nút chính của màn. Màn nằm trong khung ứng dụng; nhân viên kho (`warehouse.operate`) được nút, ô nhập
56 px, chữ từ 16 px và nút "Về màn kho" trên dải trời.

**Đối chiếu kiện, soạn → xếp → giao, huỷ chuyến**

**Đối chiếu kiện ba mức** (FE-6-03, FE-6-04, D-83) — một hộp `components/PackageVerify` dùng chung cho kho và tài xế (soạn hàng, xếp,
dỡ): (1) quét QR (`QrCamera` của `QrScanDialog`); (2) gõ mã — mã QR in dưới hình, hoặc **mã của bên gửi khi nó duy nhất trong chuyến**
(trùng: `PACKAGE_CODE_AMBIGUOUS`; luật thuần `resolveVerifyCode`); (3) xác nhận tay — chọn kiện + lý do (`MANUAL_CONFIRM_REASONS`: nhãn rách /
mất, QR không đọc được, khác kèm ghi chú bắt buộc), kho in lại được nhãn của kiện (`loadingLabelPath`, mã QR giữ nguyên, nút quay lại về đúng
phiên xếp). Hộp không biết kiện nào đúng: nơi gọi gửi mã / kiện cho kho và trả kết quả về (`result` là vùng `status` / `alert`); nút 56 px,
chữ 16 px; `methods` chọn mức được dùng (mặc định đủ ba mức; một mức thì không có hàng tab). `QrScanDialog` chỉ quét + gõ mã, cho Tra cứu kiện. Kho ghi **mỗi lần đối chiếu** vào `Trip.verifications` (`PackageVerification`:
bước `STAGING` / `LOADING` / `UNLOADING`, cách `QR` / `CODE` / `MANUAL`, người, thời điểm; mã `VF-NNN` trong chuyến); `steps[].via: 'qr'`
và `qrConfirmedIds` nghĩa là "đã đối chiếu bằng nhãn" (quét hoặc gõ). Hàm của kho: `confirmLoadingByQr` / `confirmUnloadByQr` nhận thêm
`method`; `confirmLoadingManually` / `confirmUnloadManually` ghi kiện như đã xếp / đã dỡ để làm tiếp, kèm xác nhận tay `MANUAL_PENDING`. Không
có lối ghi không đối chiếu. **Kho tự chặn** (giao diện bị bỏ qua cũng không qua): `completeLoading` và `completeStop` từ chối
`MANUAL_CONFIRM_PENDING` khi còn xác nhận tay chờ của bước xếp / của điểm đó — lớp `-api.ts` của kho không tự hoàn tất xếp khi còn chờ, màn
hiện nút mờ kèm lý do. Điều phối viên (`manualConfirm.approve`; kho kiểm vai trò: `ROLE_NOT_ALLOWED`) duyệt — `approveManualConfirmation`, kiện
giữ kết quả — hoặc từ chối kèm lý do bắt buộc — `rejectManualConfirmation`, kết quả xếp / dỡ của kiện bị gỡ nên bước hiện tại của kho quay về
đúng kiện đó và dòng kiện của tài xế về "chưa dỡ" kèm lý do (`rejectedConfirms`). Xác nhận tay còn chờ bị thay khi kiện được đối chiếu lại bằng
nhãn, và bị bỏ khi kiện được ghi lại không qua đối chiếu (bước xếp ghi tay, bỏ đánh dấu đã dỡ). Thẻ "Xác nhận tay chờ duyệt" đứng đầu cột chính
của Chi tiết chuyến (`trips/ManualConfirmCard`); người chỉ xem thấy danh sách không có nút. Nhật ký: nhóm `manualConfirm`
(`requested`, `approved`, `rejected`), đối tượng là chuyến.

**Soạn → xếp → giao, và chuyển ngược** (FE-6-02, FE-6-05, FE-6-06, FE-6-07, D-82, D-84, D-91, D-92). Kho giữ luồng dù giao diện bị bỏ qua:

- **Soạn hàng** (`db-staging.ts`, `StagingStepPage`): `startLoading` đưa chuyến sang Đang xếp hàng ở bước soạn (`loading.stagedIds`); kho
  đối chiếu từng kiện vào khu chờ, không cần thứ tự (`confirmStagingByQr` — quét lại kiện đã soạn trả `alreadyStaged`, không ghi;
  `confirmStagingManually`); mã ngoài chuyến là `PACKAGE_NOT_IN_TRIP`. "Báo thiếu" (`reportStagingShortage`) ghi `loading.shortages`, dòng
  phụ "Thiếu kiện — chờ điều phối"; điều phối viên quyết ở thẻ "Kiện kho báo thiếu" của Chi tiết chuyến (`trips/MissingPackagesCard`,
  `shortage-api.ts`, theo `trips.edit`; kho kiểm vai trò): `resolveStagingShortage` `KEEP_SEARCHING` đóng báo thiếu, `DROP` bỏ kiện khỏi
  chuyến. Soạn đủ mới xếp được (`STAGING_INCOMPLETE`); bước của chuyến là `loadingStep` (còn kiện chưa soạn là soạn).
- **Xếp** theo `loadingOrder`, mỗi kiện phải đối chiếu (sai kiện / sai thứ tự: `WRONG_PACKAGE_SCANNED`). "Kiện hỏng"
  (`reportDamagedPackage`, kiện của bước hiện tại): trong **phương án** không kiện nào tựa lên nó (`restingOnIds` của domain) thì kiện bị
  bỏ lại kho — bước ghi `outcome: 'damaged'`, kho xếp tiếp, tài xế không phải dỡ (`leftOutIds`) —; có kiện tựa lên thì chuyến quay về Đã
  lập kế hoạch. Xong xếp khi mọi kiện đã soạn, đã có kết quả và không còn xác nhận tay chờ (`LOADING_INCOMPLETE`, `MANUAL_CONFIRM_PENDING`).
  Thẻ hướng dẫn nói điểm giao của kiện bằng số, màu và tên.
- **Chuyển ngược `LOADING → PLANNED`** (`db-replan.ts`): kiện bị bỏ rời hẳn chuyến (dòng kiện bớt một, `inputVersion` tăng → phương án
  lỗi thời), về `IMPORTED` kèm cờ, vẫn do yêu cầu giao của nó giữ (yêu cầu đọc ra giao thiếu); chuyến bỏ tiến độ và các lần đối chiếu của
  phiên, mang `Trip.replan` (lý do, có phải dỡ ra không) để kho thấy "Chờ điều phối tối ưu lại". Kiện đã soạn giữ `STAGED`: bắt đầu lại
  thì vẫn tính là đã soạn.
- **Tài xế**: "Xuất phát" (`startDelivery`, chỉ khi xếp xong) → mỗi điểm "Đã đến" (`arriveAtStop` ghi `StopProgress.arrivedAt`) rồi mới
  dỡ, báo sự cố theo kiện và hoàn tất điểm (`STOP_NOT_ARRIVED`); dỡ chỉ qua hộp đối chiếu; "Khách từ chối" bỏ dấu đã dỡ của kiện — kiện
  ở lại xe, thành `RETURNED` khi hoàn tất điểm. Một nút chính theo bước: Xuất phát → Đã đến điểm n → Hoàn tất điểm giao. Hoàn tất điểm
  hỏi lại trước khi ghi (`CompleteStopDialog`, tờ trượt từ đáy; số đọc từ tiến độ trên màn qua `stop-completion.ts`): kiện đã
  dỡ thành Đã giao, kiện chưa dỡ thành Hoàn trả kèm mã từng kiện, số sự cố, điểm kế tiếp hay điểm cuối; kho từ chối thì hộp
  giữ nguyên kèm toast lỗi, ghi xong hộp đóng, không toast thành công.
- **Huỷ chuyến** (`cancelTrip`): từ Nháp, Đã lập kế hoạch, Đang xếp hàng — kiện về `IMPORTED`, yêu cầu giao về `PENDING`; huỷ lúc đang xếp
  thì sự kiện mang `loaded` (số kiện đã lên xe) và kho được báo dỡ ra. Chuyến **Đang vận chuyển** huỷ được **chỉ khi có sự cố cấp chuyến
  chưa xử lý** (`OPEN` hoặc `ESCALATED`; `canCancelTrip` — kho và hộp thoại dùng cùng hàm): kiện chưa giao (còn `IN_TRANSIT`, kể cả kiện đã
  dỡ ở điểm chưa hoàn tất) thành
  `RETURNED` và **ở lại chuyến**, yêu cầu giao giữ `IN_TRIP` và đọc là "Giao thiếu" (D-92), vị trí xe ghi bù
  tới lúc huỷ rồi dừng, sự kiện `trip.cancelled` mang `returned` (số kiện hoàn trả) — quản lý công ty thấy ở chuông; sự cố chưa xử lý ở lại
  như đã ghi. Trạng thái khác: `INVALID_TRIP_STATUS_TRANSITION`. Menu thao tác của Chi tiết chuyến có mục "Huỷ chuyến" cho chuyến Đang vận
  chuyển; hộp thoại đọc sự cố của chuyến và hoặc nói bao nhiêu kiện thành Hoàn trả, hoặc để nút huỷ mờ kèm lý do.
- **Báo cáo chuyến** (FE-6-14; `tripReport(trip, plan, { exceptions, reroutes })`, thuần): mỗi điểm giao có giờ đến dự kiến của tuyến
  (`routePlan`), giờ đến thật (`arrivedAt`), hạn giao kèm mức hạn — đã đến thì "Đến kịp hạn" / "Đến trễ hạn" theo giờ đến thật, chưa đến thì
  mức hạn của tuyến — và số kiện hoàn trả; thêm số kiện đã soạn, bảng cách đối chiếu theo bước (lần đối chiếu mới nhất của từng kiện), xác
  nhận tay kèm người gửi và người duyệt, sự cố cấp chuyến, tuyến đã đổi (`listTripReroutes`, MOCK RESULT), lý do chở chung khác loại hàng.
  Chuyến bị huỷ lúc đang vận chuyển: kiện của điểm chưa hoàn tất tính là hoàn trả, "đã giao" chỉ tính điểm đã hoàn tất. Menu thao tác hiện
  mục "Báo cáo chuyến" cho **mọi người xem được chuyến** (quản lý công ty mở từ đây) khi chuyến đã giao hoặc bị huỷ lúc đang vận chuyển; sửa,
  đổi xe, huỷ vẫn theo `trips.edit`. Bản in: chữ dài xuống dòng (`print:line-clamp-none`), không cắt.
- Test và E2E đưa chuyến qua các bước bằng `src/test/trip-flow.ts` (`stageAll`, `loadAll`, `loadTrip`, `unloadStop`) — E2E gọi qua
  `e2e/operations-helpers.ts`. Seed: mọi chuyến đã ở kho đều soạn đủ và mọi kiện đều đối chiếu bằng quét; điểm đã tới có `arrivedAt`.

### INITIAL optimization request identity (step 2A)

- Numeric backend trips use one `crypto.randomUUID()` per explicit INITIAL action. Persist the action before POST and keep its key/request snapshot for uncertain responses, network errors and 409; never rotate a key on failure.
- `Idempotency-Key` is sent by `createBackendOptimizationJob`. Once `job_id` is known, retry only reads that job. A new action needs a confirmed terminal status and a deliberate user click.
- Session action metadata and backend query keys are scoped by user/company/trip; never store access tokens. Invalid/unavailable session storage blocks new POSTs rather than forgetting an unresolved action.
- One action slot per trip, shared by Setup ("Chạy tối ưu", `keepPinsFromPlanId`) and the Comparison rerun (`rerun: true`, never with pins); both screens use `useBackendOptimizationAction`. The request snapshot carries `rerun`, so a retry from either screen re-sends the same body and key.
- A definitive server refusal that creates no job and reserves nothing — 402, or 409 `OPTIMIZATION_RERUN_NOT_AVAILABLE` / `PLAN_TRIP_NOT_PLANNED` (the trip is still a draft; the server checks it before creating a job) (`isDefinitiveRejection`) — drops the stored action (`clearOptimizationAction`) and shows the app sentence; the next click is a new action with a new key. Every other failure keeps the key.

### Dữ liệu dùng chung và tối ưu

- Dữ liệu đi qua nhiều màn (xe, chuyến, kiện, revision kết quả) nằm trong **mock repository in-memory** (`src/lib/mock-db/`, D-06) →
  `features/<tên>/<tên>-api.ts` → hook TanStack Query. Ghi bằng `useMutation` rồi invalidate. Không thêm store client (Zustand, Redux, Context
  giữ dữ liệu nghiệp vụ).
- **Đồng bộ kho giữa các tab cùng trình duyệt** (FE-BL-06; `tab-sync.ts`, chỉ cho kho của app `getMockDb()` — mỗi `createMockDb()` của test là
  một kho riêng; Vitest không bao giờ mở kênh thật). Đứng ngoài kho: `db-*.ts` không biết có nó; `withTabSync` báo sau mỗi lượt đọc/ghi, lớp này
  so từng bản ghi với bản đã gửi (kho ghi cả tại chỗ và ghi lúc đọc nên không có chỗ biết "vừa đổi gì") rồi gửi phần đổi (`delta`) qua kênh
  `loadmaster-mock-db-v1`; `packages`, `revisions`, `events` chỉ thêm hoặc thay cả bản ghi nên so theo danh tính object. **Phiên
  (`state.session`) không bao giờ được gửi**: mỗi tab một người dùng. Mọi trường mới của `DbState` phải là `Map` (hoặc `events`/`session`) —
  một test canh việc đó. Tab mở sau gửi `hello`; tab đang mở đầu tiên trả lời bằng nguyên trạng thái (`snapshot`) kèm đồng hồ của nó; 250 ms
  không ai trả lời thì tab dùng seed như khi chỉ có một tab. Hai tab ghi cùng lúc: mỗi bản ghi có dấu Lamport `(bộ đếm, mã tab)`, dấu mới hơn
  thắng ở mọi tab — các tab hội tụ, bản thua mất. **Các tab dùng chung đồng hồ của tab đầu**: tab sau nhận giờ và tốc độ từ snapshot (`?toc-do`
  của nó bị bỏ qua), đổi tốc độ giữa chừng đi kèm `delta`. Nhận dữ liệu từ tab khác thì `Providers` làm mới mọi truy vấn (`onRemoteDbChange`
  → `invalidateQueries`, gộp 100 ms), không đụng state của form. Giới hạn: mở tab thứ hai **sau khi** tab đầu đã tải xong; tải lại một tab đang
  đăng nhập bằng tài khoản tạo lúc chạy thì phiên khôi phục trước khi nhận snapshot (tài khoản seed thì không sao); không có `BroadcastChannel`
  thì không đồng bộ, không lỗi.
- Tối ưu đi qua interface `OptimizationService` (`src/services/optimization`). Có mock chạy trên luồng gọi (`MockOptimizationService`), trong
  Web Worker (`WorkerOptimizationService`) và bản giả lập sự cố (`UnavailableOptimizationService`); API thật sau này thay tại `-api.ts`, UI không
  đổi. Kết quả mock luôn `isMockResult: true`. Mock thuần là `runMockOptimization` (tất định theo request + `randomSeed`, `runtimeMs` qua `clock`
  tiêm vào); `FAILED` chỉ khi request sai schema hoặc có lỗi toàn cục — contract không có `warnings`, nên UI chạy `validateRequest` trước khi
  gọi. `message` của kiện chưa xếp là `reasonCode`, UI dịch mã. Trạng thái demo lỗi service bật bằng `?mo-phong=loi`, đọc ở `-api.ts`, không
  đưa công tắc kỹ thuật lên UI vận hành; `-api.ts` lấy service qua `createOptimizationService({ simulateFailure })` — Web Worker trong trình
  duyệt, luồng gọi khi không có Worker (jsdom), mọi đường kết thúc đều `terminate`.
- **Chỉ số của phương án** (`@/domain/plan-metrics`, thuần, có test). `planMetricsOf({ vehicle, placements, instances })` đo từ chỗ xếp thật: chiều dài dùng,
  lấp đầy thể tích và tải trọng, kiện xếp được, chồng lấn giữa hai điểm giao liền nhau (`stopOverlapCm`), tỷ lệ đỡ nhỏ nhất, chiều cao trọng lượng
  (tổng khối lượng × độ cao đáy, kg·cm), từng điểm giao (`stopMetricsOf`: khoảng chiều dài hàng chiếm, mép xa cửa nhất, thứ tự dỡ), kiện dễ đổ / dễ
  trượt khi phanh và vào cua (`restraintOf`; phanh 0,8 g, vào cua 0,5 g, ma sát giả định 0,3 — `RESTRAINT_ASSUMPTIONS`, theo EN 12195-1) và số tham khảo
  (trọng tâm, tải trục). Cùng kiểu `PlanMetrics` với bảng máy chủ trả. Kho không lưu bảng này: màn tính lại từ revision, nên đi theo cả bản đang chỉnh
  tay. Không chia thùng thành vùng theo điểm giao. Khi `enforceLifo`, kết quả của mock **không bao giờ có `LIFO_BLOCKED`** (test thuộc tính kiểm).
- Kết quả là **revision bất biến** theo `jobId`. Duyệt tạo revision approved mới; sửa xe/kiện sau khi tối ưu làm revision lỗi thời và chặn Duyệt.
  Kho và tài xế chỉ đọc revision đã duyệt.
- **Một tới ba phương án mỗi lần chạy** (D-77). `OptimizationService.optimizeCandidates(request)` (ngoài Spec; `optimize(request)` của Spec giữ nguyên,
  một kết quả) chạy **một job** theo ba mục tiêu `PLAN_OBJECTIVES` của domain, đúng tên `planType` của máy chủ: `GON_NHAT` (chiều dài dùng ngắn nhất, rồi
  hàng của điểm giao trước gần cửa hơn), `GOM_DIEM_GIAO` (chồng lấn giữa các điểm giao ít nhất), `VUNG_NHAT` (chiều cao trọng lượng nhỏ nhất); hoà thì so
  độ gọn. Nhãn A · B · C là **thứ tự trong lần chạy** (`planLabelAt`), không gắn với mục tiêu. Mock thuần `runMockCandidates` (tất định theo request +
  seed; `jobId` của từng kết quả là mã job kèm nhãn, `MOCK-…-A`) dựng vài **cách xếp** trên cùng request (`candidate-layouts.ts`): một dải liền
  (`packWholeLane`), mỗi điểm giao một dải (`packByStop`), xếp thấp dưới một trần chiều cao; mỗi mục tiêu lấy cách tốt nhất theo chỉ số của chính nó
  trong mọi cách **xếp đủ kiện**. Mục tiêu chọn trúng cách xếp đã thuộc phương án trước thì không có phương án riêng — **mock không sửa số cho khác đi**.
  Không cách nào đủ kiện thì chỉ còn một phương án `GON_NHAT`: cách xếp được nhiều kiện nhất, còn lại nằm ở `unplacedPackages`. `runtimeMs` của từng
  phương án là thời gian kiểm request, dựng các cách xếp và phần domain tính cho nó. Cả lần chạy ở **một worker** (`start-candidates`): tiến trình báo
  theo từng mục tiêu (`CandidateProgress`), huỷ hay hết giờ là bỏ tất cả, kho không lưu gì; cổng bench 1.000 instance ≤ 1 s áp cho cả job.
- **Kiện ghim và chạy lại giữ ghim** (FE-BL-02). `PackagePlacement.pinned?: true` (ngoài type Spec, khai ở `spec-contract.test.ts`) là ghim
  **lưu cùng phương án**: sống qua Duyệt và mở lại. `OptimizationRequest.pinnedPlacements?` (ngoài type Spec) mang các placement phải giữ nguyên
  vị trí và hướng; **vắng — không phải mảng rỗng — khi không giữ kiện nào** (`mockJobId` coi rỗng như vắng, nên request cũ giữ nguyên mã job và
  kết quả). Bộ ghim phải đứng vững một mình (`pinnedIssues` ở `@/domain/constraints`): kiện không thuộc chuyến (`PINNED_INSTANCE_UNKNOWN`), trùng
  mã, ra ngoài thùng (`EXCEEDS_BOUNDARY`), chồng lấn (`OVERLAP`), đè vật cản, lơ lửng (`SUPPORT_BELOW_MIN`, cảnh báo ở phương án nhưng là lỗi ở
  đây vì chỗ đỡ không được xếp lại), vượt tải trọng (`PAYLOAD_EXCEEDED`) — trả issue mã + tham số, không sửa ngầm; `preflight`
  thấy lỗi thì kết quả `FAILED`. Mock coi kiện ghim là **hộp cố định** (`FixedCargo` của `shelf-walls.ts`): vật cản cho việc tìm chỗ, nhưng
  khối lượng, LIFO và mọi chỉ số tính như mọi kiện; placement của chúng đứng đầu kết quả với `pinned:
  true`; kiện không vừa quanh chúng ở lại với lý do như thường. **Kho**: ghim lưu qua Duyệt — `approveRevision(id, patches, { force, pinned })`,
  `pinned` là mã các kiện ghim của bản duyệt, **thay hẳn** tập ghim của revision nguồn (vắng thì giữ; mã lạ là `PATCH_UNKNOWN_INSTANCE`); ghim
  không phải chỉnh tay (`manuallyEdited`) và không đổi vị trí kiện nào. `saveOptimizationRun` tự kiểm bộ ghim của request (`PINNED_SET_INVALID`,
  trước khi giữ credit, không lưu gì) và ghi `OptimizationRun.pinnedCount`; lần chạy giữ ghim vẫn là một lần chạy đầy đủ, credit của một lần, một
  sự kiện `optimization.saved`. **Kiện hỏng lúc xếp** làm chuyến về Đã lập kế hoạch (`db-replan.ts`) thì `Trip.replan.keep` giữ chỗ của các kiện
  kho đã xếp lên xe (`keptLoaded`, mã theo dòng kiện hiện tại: dòng của kiện hỏng bớt một nên mã đánh số lại, kiện cùng dòng giống hệt nhau nên
  kiện đã xếp thứ i nhận mã thứ i); có kiện đã xếp tựa lên kiện hỏng thì không giữ được — `replan.blocked` là các kiện đó, `keep` vắng. Kho
  chưa dùng `keep` để bỏ bước quét lại của kho: phiên xếp mới vẫn quét từng kiện.
- **Lần chạy và revision của nó** (FE-5b-05). `saveOptimizationRun({ tripId, request, jobId, plans })` lưu mỗi phương án một revision bất biến
  mang `runId` và `run: { objective, label, algorithm }` (bản duyệt giữ của bản nguồn), theo thứ tự A · B · C. Phương án mở sẵn khi không nêu mã (Planner,
  So sánh) là `openingRevision`: bản đã duyệt mới nhất, chưa duyệt bản nào thì phương án đầu tiên — A — của lần chạy mới nhất. Kho lưu các bản đó cùng **một** lần chạy `OptimizationRun { algorithm, jobId, plans[] }` và **một** sự kiện `optimization.saved { runId, revisionId }`.
  Chỉ khi chuyến **Đã lập kế hoạch**: còn Nháp là `ROUTE_NOT_PLANNED`, đã sang pha vận hành là `TRIP_LOCKED`; `trip-readiness` có `ROUTE_PLANNED`
  ("Đã chốt thứ tự điểm giao": chốt bằng cách nào cũng đạt, không đòi có tuyến), và Thiết lập tối ưu có nhóm kiểm tra "Thứ tự giao" (lý do nằm trên nút Tối ưu, kèm lối về Chi tiết chuyến). `addRevision` giữ lối ghi **một** kết
  quả dựng tay (test, dữ liệu mẫu) — một lần chạy một phương án, không kiểm chuyến đã lập kế hoạch. Thuật toán kho ghi là `EP_DBLF`
  (`OPTIMIZATION_ALGORITHMS`), lần chạy hỏng chỉ mang thuật toán và mã lý do. Lớp API `runOptimization` (`optimization-api.ts`) trả `{ run,
  revisions }`; chạy xong hộp thoại chiếu cảnh kết như bản máy chủ (`useMockFinale`) rồi mở
  `/chuyen/:id/so-sanh?lan-chay=<runId>`. Hộp thoại đang chạy có một dòng tiến trình cho mỗi phương án; "Kết quả
  một phần" chỉ báo khi **không phương án nào** xếp hết, kèm số kiện chưa xếp của phương án xếp được nhiều nhất. Lịch sử
  (`RunHistoryCard`): mỗi lần chạy một dòng — giờ, người chạy, nút A · B · C mở Planner, liên kết "So sánh", một nhãn (mục 5 "Lịch sử thu gọn"); lần chạy
  "chờ duyệt" là lần chạy chứa revision mới nhất chưa duyệt, không lỗi thời. Thẻ Tiến trình của Chi tiết chuyến tìm người chạy tối ưu theo `runId`
  của sự kiện.
- **Kho tự kiểm luật duyệt** — không tin giao diện (FE-5b-08, D-80). `approveRevision(revisionId, patches, { force })` áp draft (`approvedResult`)
  rồi từ chối theo thứ tự: lỗi thời `REVISION_STALE`; kết quả không chạy xong `REVISION_NOT_COMPLETED`; còn kiện chưa xếp `PLAN_INCOMPLETE { revisionId,
  count }` (cùng mã với máy chủ, dù kiện có bắt buộc xếp hay không); còn lỗi ràng buộc trên **chính bản sẽ duyệt** (`approvalIssues` ở `revisions.ts` →
  `approvalBlockers` của domain) `APPROVAL_BLOCKED { revisionId, count, codes }`. Tải trục, trọng tâm, kiện dễ đổ / dễ trượt không chặn. Qua được các lý do
  chặn, tuyến của chuyến (`Trip.routePlan`) có điểm `MISSED` mà không có `force` là `LATE_STOPS_UNCONFIRMED { tripId, stopIds, stopNumbers }`.
  **`force` chỉ là lời xác nhận cho điểm trễ hạn**: không gỡ được lý do chặn nào; có `force` thì sự kiện `revision.approved` ghi thêm `lateStops`.
  Điểm `AT_RISK` không đòi gì. Không lưu gì khi từ chối. Lớp API: `approveLoadPlan(revisionId, patches, { force })` ở `viewer3d/viewer-api.ts`.
- **Đổi xe của chuyến Đã lập kế hoạch** (FE-5b-08, D-80). Hàm thuần `vehicleFit(xe, dòng kiện)` (`domain/constraints/vehicle-fit.ts`) trả mã + tham
  số, chỉ kiểm **điều kiện cần** trên tổng hàng (không xếp thử): `CARGO_TOO_LARGE` (dòng kiện không có hướng đặt nào vừa lọt cửa kèm clearance
  vừa nằm trong lòng thùng), `CARGO_VOLUME_EXCEEDED`, `CARGO_WEIGHT_EXCEEDED` là **lỗi** (tải trục là số tham khảo, không loại xe;
  `AXLE_CAPACITY_EXCEEDED` chỉ còn khi máy chủ chạy luật cũ gửi về); loại hàng là **cảnh báo** của
  luật phân tách hàng (`REFRIGERATION_MISSING`, `HAZARDOUS_VEHICLE_REQUIRED` — hiện ở dòng xe, không khoá xe). Kho: `changeTripVehicle(tripId,
  vehicleId)` (`db-trip-vehicle.ts`) từ chối theo thứ tự — chuyến đã sang pha vận hành `TRIP_LOCKED`, còn Nháp `TRIP_NOT_PLANNED`, xe của công ty
  khác `FORBIDDEN_COMPANY`, trùng xe đang dùng `VEHICLE_UNCHANGED`, đang bảo dưỡng `VEHICLE_IN_MAINTENANCE`, đang chạy chuyến khác `VEHICLE_BUSY
  { vehicleId, tripId }`, có lỗi `vehicleFit` (trên xe đã ghép giới hạn của loại xe) `VEHICLE_UNFIT { vehicleId, reasons }`. Đổi xong
  `inputVersion` tăng — **mọi phương án của chuyến lỗi thời**, bản đã duyệt cũng phải tối ưu lại rồi duyệt; điểm giao không đổi nên thứ tự đã chốt, `routePlan`
  và trạng thái Đã lập kế hoạch giữ nguyên. Nhật ký `trip.vehicleChanged { fields: 'vehicleId', before, after }` — mang `fields` như
  `trip.updated` để thanh lỗi thời (`staleReason`) đọc được lần đổi xe. Lớp API `trips/trip-vehicle-api.ts` (`changeTripVehicle`,
  `fetchVehicleChoices` — mọi xe kèm trạng thái và `vehicleFit`) → `useTripVehicleQuery.ts`, khoá `['trips', tripId, 'vehicle-choices']`
  (`staleTime: 0`); đổi xe làm mới `['trips', tripId]`, `['trips', 'list']`, `['dashboard']`, `['warehouse']`. UI: `ChangeVehicleDialog` theo
  `trips.edit` — mở từ mục "Phương tiện" và menu "Thao tác" của Chi tiết chuyến, và từ góc khung 3D của Planner (mục 7); mọi xe của công ty hiện
  kèm chip trạng thái, xe chọn được đứng trước, xe không chọn được **mờ kèm lý do ngay tại dòng** (xe đang dùng, đang phục vụ chuyến nào, bảo
  dưỡng, từng lỗi `vehicleFit` — nối vào ô chọn bằng `aria-describedby`); hộp thoại nói trước việc phương án sẽ lỗi thời. Chuyến **Nháp** vẫn
  đổi xe ở form sửa chuyến ("Đổi xe" của mục Phương tiện là liên kết tới form) — `updateTrip({ vehicleId })` chưa kiểm `vehicleFit`.
- Chi tiết chuyến chỉ cho sửa khi `can('trips.edit') && phase === 'planning'` (LM-088); form sửa chuyến cũng chỉ mở ở `planning` và `updateTrip`
  từ chối `TRIP_LOCKED` ở mọi pha khác — như máy chủ chỉ sửa chuyến Nháp và Đã lập kế hoạch (D-45). Lý do khoá hiện bằng `TripLockBanner` (chi tiết chuyến, Thiết lập tối ưu). Hộp thoại mở từ mục `DropdownMenu`
  dùng `modal={false}` cho menu để focus về đúng hộp thoại.
- **Chi tiết chuyến tự đọc lại** khi chuyến Đang xếp hàng hoặc Đang vận chuyển (`live-trip-refresh.ts`): truy vấn chi tiết — kho mẫu
  `useTripDetailQuery`, máy chủ `useBackendTripDetailQuery` (`['trips', tripId, 'backend-detail']`) — có `refetchInterval` 30 giây theo trạng thái đọc
  được và `refetchOnWindowFocus`; thẻ "Xác nhận tay chờ duyệt" và "Kiện kho báo thiếu" nhận `live` để đọc lại cùng nhịp. Trạng thái khác: không
  nhịp nào (mặc định của app vẫn không đọc lại khi focus).
- **Pha và trạng thái chuyến** (LM-081 → LM-083, FE-0-05, FE-4b-09, D-81). Kho lưu **pha** chuyến `planning → loading → loaded → delivering →
  completed` (+ `cancelled`); `TripStatus` là 6 trạng thái của backend: `DRAFT`, `PLANNED`, `LOADING` (pha `loading`/`loaded`), `IN_TRANSIT`
  (`delivering`), `DELIVERED` (`completed`), `CANCELLED`. Pha `planning`: chuyến **đã chốt thứ tự điểm giao**
  (`Trip.stopOrder { stopIds, confirmedAt, confirmedBy }`) là `PLANNED`, chưa là `DRAFT` — `tripStatus(trip)` không đọc revision, cũng không đọc
  tuyến: **tuyến là tuỳ chọn**. Ba cách chốt (`db-trip-route.ts`, mock `@/domain/routing`, không tốn credit): giữ thứ tự đã nhập và tự sắp lại đều là
  `confirmStopOrder(tripId, stopIds)`, tối ưu tuyến là `optimizeTripRoute`; cách nào cũng xếp lại `Trip.stops`, đánh số lại `deliveryStop` của dòng kiện
  (thứ tự đổi thì `inputVersion` tăng — phương án 3D lỗi thời) và ghi `stopOrder`. `confirmStopOrder` — chỉ điều phối viên (`ROLE_NOT_ALLOWED`), chuyến còn
  lập kế hoạch (`TRIP_LOCKED`), danh sách gồm đúng mọi điểm mỗi điểm một lần (`STOP_ORDER_INVALID`, kể cả chuyến chưa có điểm) — **không đòi toạ độ**: còn
  điểm chưa có toạ độ thì thứ tự vẫn chốt, chuyến vẫn Đã lập kế hoạch, chỉ không có tuyến. Nó trả `StopOrderResult` (`orderChanged`,
  `loadPlansMarkedStale`, `routeAvailable`, giờ đến từng điểm hoặc `null`, `warnings`: `MISSING_STOP_COORDINATES`, `ROUTE_SERVICE_UNAVAILABLE` — kho
  mẫu không bao giờ có mã sau), ghi `trip.stopOrderConfirmed`; chốt lại đúng thứ tự đã chốt thì không ghi gì, phương án giữ nguyên. `optimizeTripRoute`
  cần ít nhất một điểm (`ROUTE_STOPS_REQUIRED`) và mọi điểm có toạ độ (`MISSING_STOP_COORDINATES { stopIds, stopNumbers }` — chỉ đúng điểm thiếu).
  Có tuyến thì kho ghi `routePlan` (giờ đến dự kiến và mức hạn từng điểm theo đúng thứ tự `Trip.stops`, điểm trễ, km, phút, người và giờ bấm, `isMockResult`) ; tối ưu tuyến
  ghi nhật ký `trip.routeOptimized`. Sau đó mọi lần ghi chuyến đi qua `withFreshRoute` (`trip-route.ts`, thuần): **thêm hoặc bớt điểm** (kể cả điểm tự sinh
  khi đưa yêu cầu vào chuyến, điểm tay của kiện kho kiện) thì kho bỏ cả `stopOrder` lẫn `routePlan` — chuyến **về Nháp**; một điểm mất toạ độ thì chỉ
  bỏ `routePlan`, bổ sung đủ toạ độ thì tính lại; đổi thứ tự điểm, giờ xuất phát, kho đi, hạn của điểm thì giờ đến và mức hạn tính lại — trạng thái không
  đổi. `getTripEta` đọc tuyến (`null` khi không có tuyến). Tối ưu xếp hàng đòi chuyến Đã lập kế hoạch (`saveOptimizationRun` → `ROUTE_NOT_PLANNED`); bắt đầu xếp ở kho thì kho chưa đòi. Lớp API
  `trips/route-api.ts` (`optimizeTripRoute`, `getTripEta`) → `useRouteQuery.ts` (khoá `['trips', tripId, 'eta']`), `trips/stop-order-api.ts`
  (`confirmStopOrder`) → `useStopOrderQuery.ts`. **Ba cách, một chỗ**: khối "Thứ tự điểm giao" (`StopOrderPanel`) đầu card sơ đồ tuyến của Chi tiết
  chuyến nêu ba cách — giữ thứ tự đã nhập, tự sắp lại, tối ưu tuyến (tuỳ chọn) — và đúng một lệnh ghi "Chốt thứ tự": là nút chính khi chuyến chưa chốt
  (nút trên dải trời lùi thành nút kính), chốt rồi lùi thành nút phụ; "Tối ưu tuyến" luôn là nút phụ. Sắp lại bằng kéo thả (dnd-kit, cả bàn phím) hoặc hai
  nút đưa lên trước / ra sau ở từng điểm chỉ là **bản nháp trên màn** (`useStopOrder`, `stop-order-draft.ts` thuần): nhãn "Chưa lưu", điểm đổi chỗ ghi
  "trước là điểm N", giờ đến và mức hạn ẩn (chúng là của thứ tự cũ), có "Trả về thứ tự cũ"; chỉ "Chốt thứ tự" mới ghi. Chốt làm đổi thứ tự khi
  chuyến đang có phương án còn hiệu lực thì hỏi đúng một lần (`StopOrderDialog`: thứ tự cũ và mới cạnh nhau, đánh dấu điểm đổi chỗ); thứ tự không đổi thì
  không hỏi. Bị từ chối hay mất mạng thì bản nháp còn nguyên kèm lý do tại chỗ, không toast thành công. Chốt rồi mà không có tuyến thì khối nói lý do
  và cách làm tiếp (`NoRouteNotice`: điểm nào chưa có toạ độ · kho xuất phát chưa có toạ độ · chưa nhận được tuyến từ dịch vụ bản đồ · mã lạ là một câu chung) — không giờ đến, km, mức hạn hay số 0
  nào. Người thiếu quyền, và chuyến đã sang kho, chỉ thấy thứ tự kèm nhãn trạng thái. Dòng tóm tắt tuyến là `RoutePlanBar` (MOCK RESULT, km · thời gian,
  số điểm trễ; câu nói giờ đến là ước lượng theo đường nối thẳng), mỗi điểm có "Dự kiến đến" và mức hạn (Kịp hạn xanh lá · Sát hạn hổ phách · Trễ hạn dự kiến đỏ, luôn kèm chữ), điểm chưa có
  toạ độ mang nhãn "Chưa có toạ độ", bản đồ `RouteMap` cạnh danh sách điểm. Dòng phụ `tripSubStatus`, hiện bằng `TripSubStatusTag`: dưới `PLANNED` (và
  dưới `DRAFT` của chuyến đã có phương án mà thứ tự điểm giao chưa chốt lại) là `awaitingApproval` · `approved` · `stale` (theo revision hiển thị: bản
  duyệt mới nhất, không có thì bản mới nhất), dưới `LOADING` là `loading` đã ghi / tổng · `loaded`; `tripRouteSubStatus` thêm `lateStops` khi
  tuyến có điểm trễ hạn dự kiến. Lọc/nhóm theo trạng thái; logic kho, tài xế và số "cần bạn xử lý" theo pha hoặc dòng phụ. Tab danh sách chuyến: Tất cả + sáu trạng thái (tab Đã lập kế hoạch có thêm số hổ phách: chờ duyệt + lỗi thời; chữ và số "cần bạn xử lý" — ở dòng số dưới tiêu đề và trên tab — chỉ hiện với người có `plans.approve`, quản lý công ty chỉ thấy các số thường); `trang-thai`
  trên URL là slug không dấu (`nhap`, `da-lap-ke-hoach`, `dang-xep-hang`, `dang-van-chuyen`, `da-giao`, `da-huy`), giá trị cũ đọc sang slug mới
  (`normalizeStatusFilter`). Từ `loading` trở đi xe/điểm giao/kiện, tối ưu và Duyệt bị từ chối `TRIP_LOCKED`. Tiến độ kho (`loading.steps`) và
  giao (`delivery.stops`, `issues`) chỉ ghi qua hàm vận hành của kho (`startLoading`…`completeStop`). Bảo dưỡng xe lưu ngoài `VehicleConfig`
  (`listVehicleStates`, D-04); ghi chú bảo dưỡng tối đa 500 ký tự như máy chủ (`MAINTENANCE_NOTE_MAX`, form và kho cùng kiểm,
  `MAINTENANCE_NOTE_TOO_LONG`). **Xoá xe như máy chủ** (`deleteVehicle` trả `DELETED | RETIRED`): còn chuyến chưa xong (khác đã giao, đã huỷ)
  là `VEHICLE_IN_USE` nêu đúng các chuyến đó; xe từng chạy chuyến chuyển sang Ngừng sử dụng (`DbState.retiredVehicles`, trạng thái
  `retired`, nhật ký `vehicle.retired`) để lịch sử chuyến còn xe — không sửa, không bảo dưỡng, không gán cho chuyến nào (`VEHICLE_RETIRED`), không
  có trong ô chọn xe của form chuyến và hộp Đổi xe; chỉ xe chưa từng có chuyến mới bị xoá hẳn. Màn báo đúng kết quả (`fleet.detail.retiredInstead`).
- Người dùng và mật khẩu nằm trong kho; kho giữ **phiên** như cookie server (`authenticate`, `restoreSession`) và mọi hàm ghi thêm một sự kiện nhật
  ký `{ action, actorId, companyId, target, params }` — không lưu câu chữ, UI dịch nhánh `audit`. Lỗi của kho (`MockDbError`) hiện cho người
  dùng qua `dataErrorMessage(error, t)` (nhánh `dataErrors`, key trùng mã).
- **Seed** neo theo ngày (D-44): `getMockDb()` neo hôm nay giờ Việt Nam, dưới Vitest và `createMockDb()` mặc định neo `SEED_ANCHOR_DATE`
  (14/09/2026) để test tất định. Chuyến chính `TRIP-2026-0914` luôn đứng đầu `listTrips` và giữ `REV-001`/`REV-002`; test so số của seed (tổng
  kiện, số xe…) phải cập nhật khi đổi `seed-trips.ts`. Dữ liệu của Phương Nam (`seed-phuong-nam.ts`) nối **sau** dữ liệu của Long Bình và mang mã
  `…-PN-…`: thứ tự, mã và mã kế tiếp (`TRIP-015`, `VEHICLE-009`, `REV-028`, `RUN-016`, `PK-0089`) của Long Bình không đổi; test đọc kho không
  phiên thấy cả hai công ty. Kiện của chuyến seed dựng bằng cách chạy lại các mốc của chuyến qua chính hàm của kho (`seed-trip-pool.ts`), mã
  `PK-T…` / `PK-PN-T…` (`nextId` không tính), đứng **trước** kiện có từ trước nên bảng kho kiện vẫn mở đầu bằng `PK-0088`. Mỗi chuyến seed đã
  tối ưu có **một lần chạy** (`seed-plan.ts` chạy `runMockCandidates`): phương án Gom theo điểm giao (`SEED_APPROVED_OBJECTIVE`) — bản điều phối viên seed
  duyệt — giữ **mã số** (`REV-001`), phương án khác mang mã kèm nhãn (`REV-001-A`, `REV-001-C`; Phương Nam `REV-PN-001-A`…), dạng mà `nextId` không tính;
  thứ tự ghi theo nhãn rồi bản duyệt (`listRevisions` của chuyến chính: `REV-001-A`, `REV-001`, `REV-001-C` khi có, `REV-002`). Mọi chuyến đã có
  phương án (và chuyến huỷ có đủ toạ độ) có `stopOrder` và `routePlan` theo đúng thứ tự điểm của seed, không ghi sự kiện; hai chuyến nháp và chuyến huỷ
  `TRIP-004` (điểm Tân An chưa có toạ độ) thì không. **Trục của xe mẫu là số theo cỡ xe, đã được nhóm xác nhận**
  (`twoAxles` ở `seed-vehicles.ts`; "Truck 6m" của Spec không khai): trục trước ở −100 cm, trục sau giữa hốc bánh; xe chở đủ tải dàn đều
  thùng không vượt trục nào; loại xe seed lấy giới hạn trục từ đó (`axleLimitsFromAxles`); thay số thật ở trang xe là đủ, không sửa code. Mở
  app sớm hơn việc "hôm nay" muộn nhất của seed thì mọi mốc giờ seed lùi cùng một khoảng (`seed-shift.ts`): lịch sử không có sự kiện ở tương
  lai, sự kiện mới luôn nằm trên sự kiện seed; ngày chạy không đổi. Khách của danh bạ seed (`seed-directory.ts`) có toạ độ mẫu gần đúng ở mức
  khu vực — trừ Điện máy Xanh Tân An, để chuyến nháp `TRIP-014` giữ một điểm chưa có toạ độ.
- **Đồng hồ của kho là đồng hồ mô phỏng** (FE-6-08, D-85; `clock.ts`: `createSimClock`): mọi mốc giờ kho ghi (`ctx.nowIso`) và vị trí xe đọc
  cùng một đồng hồ. Nó bắt đầu **đúng giờ máy** lúc tạo kho — seed neo và `seed-shift.ts` không đổi — rồi chạy nhanh `speed` lần; `getMockDb()`
  đọc `?toc-do=<n>` (`clockSpeedFrom`, tối đa 3.600) **một lần lúc tải trang**. Ở tốc độ 1 (không có tham số, mọi test, cả Vitest) đồng hồ trả
  thẳng giờ của `now` được tiêm: test giả `Date` hay tiêm `now` thấy đúng giờ mình đặt; test tua nhanh truyền `createMockDb({ now, speed })`.
  `setSpeed` đổi tốc độ mà giờ không nhảy. Khi tua nhanh, giờ của kho đi trước giờ máy: chỗ nào ở giao diện so mốc của kho với `new Date()`
  ("hôm nay" của bảng điều khiển, chuông) sẽ lệch — chỉ là chế độ demo.
- **Vị trí xe và ETA trực tiếp** (FE-6-08, FE-6-09; `db-tracking.ts`, hàm thuần `trip-tracking.ts`, kiểu ở `tracking-model.ts`;
  `postDriverLocation`, `getLatestLocation`, `getLocationHistory`, `getTripMonitoring`, `listTripMonitoring`). Kho **không chạy hẹn giờ nào**: mỗi
  lần được đọc, nó ghi bù các điểm vị trí mô phỏng từ điểm đã ghi tới giờ của kho — một điểm mỗi 30 giây mô phỏng kể từ lúc tài xế xuất phát, mỗi
  điểm tính **như lúc đó** nên kết quả không phụ thuộc lúc nào có người đọc; lịch sử giữ 2.000 điểm gần nhất mỗi chuyến (`DbState.tracking`, seed
  để trống — chuyến seed đang chạy đứng theo tiến độ giao của nó ở giờ hiện tại). Xe mô phỏng (`@/domain/routing` `simulateVehicle`): mỗi chặng nối
  thẳng mất đúng thời gian của công thức D-76 (xe chạy 50 km/h trên quãng đường × 1,3), sự cố làm xe đứng thêm đúng số phút chậm (tham số
  `delays`), "Đã đến" (`StopProgress.arrivedAt`) đặt xe tại điểm, và xe **chờ ở điểm chưa hoàn tất** tới khi tài xế hoàn tất điểm (tuyến đưa vào
  mô phỏng cắt tại điểm đó; 15 phút dừng mỗi điểm chỉ còn trong lịch thuần và trong ETA). Sau mỗi điểm vị trí, `liveEta` tính lại giờ đến các
  điểm chưa xong **từ vị trí** — không cộng phút chậm lần hai; mức hạn của một điểm **xấu đi** (kịp → sát → trễ) thì kho ghi một sự kiện hệ
  thống `delivery.etaRisk` (`ctx.logSystem`: người làm `null`, công ty của chuyến), một lần cho mỗi lần chuyển; mức khởi đầu là mức của
  `routePlan`, tốt lên thì không báo. Điểm GPS thật (`postDriverLocation`, nguồn `GPS`) tính ETA cùng cách và giữ xe mô phỏng không ghi trong 90
  giây kể từ điểm GPS cuối. **"Dùng GPS thật"** (FE-6-13, D-95) là công tắc trên màn điểm giao của tài xế khi chuyến Đang vận chuyển
  (`driver/DriverGpsToggle` + `useDeviceLocation`): `navigator.geolocation.watchPosition`, điểm đầu gửi ngay rồi vị trí mới nhất mỗi 30 giây qua
  `postDriverLocation`; `setDriverGps(tripId, bật)` của kho cho đồng hồ mô phỏng chạy theo giờ thật khi bật (giờ không nhảy) và, khi tắt, cho xe
  mô phỏng ghi tiếp ngay từ nhịp kế rồi trả đồng hồ về tốc độ `?toc-do`. Gửi hỏng **tạm thời** (`isTransientLocationError`: mất mạng, quá giờ,
  máy chủ 5xx) **không** tắt chia sẻ: công tắc vẫn bật, dòng trạng thái ngắn "Chưa gửi được vị trí — đang thử lại", gửi lại ở nhịp kế rồi thưa dần
  30 → 60 → 120 giây (trần 120 giây), gửi được là về nhịp 30 giây. Trình duyệt tạm mất tín hiệu GPS cũng giữ chia sẻ ("Mất tín hiệu GPS — gửi tiếp
  khi có tín hiệu"), không gửi lại vị trí cũ, có vị trí mới là gửi ngay. Chỉ tài xế tắt, trình duyệt từ chối quyền, kho mẫu từ chối điểm hay máy
  chủ trả 4xx (chuyến không còn Đang vận chuyển — `GPS_TRIP_NOT_IN_TRANSIT`), hoặc rời màn chuyến mới thôi theo dõi, về mô phỏng, màn nói lý do;
  thiết bị không có định vị thì công tắc mờ kèm lý do. Màn nói rõ khi chưa có
  máy chủ vị trí chỉ hiện trong trình duyệt này. Test giả `navigator.geolocation` (`DriverGpsToggle.dom.test.tsx`); E2E dùng
  `context.setGeolocation`. Vị trí nào hiện ra cũng kèm nhãn nguồn ("Mô phỏng" / "GPS"), giờ đến tính từ vị trí mang **MOCK RESULT**. Màn đọc
  lại theo `refreshMs` kho trả (thời gian thật tới điểm kế tiếp, ít nhất 1 giây; `null` khi chuyến không còn chạy) bằng `refetchInterval` của
  Query (`useTripMonitoringQuery` `['trips', tripId, 'monitoring']`, `useFleetMonitoringQuery` `['trips', 'monitoring']`) — không `setInterval`
  riêng, gỡ màn là hết nhịp, không chuyến nào đang chạy thì không có nhịp. Ở Chi tiết chuyến chỉ `TripRouteCard` vẽ lại theo nhịp đó. E2E có
  giá trị đang chạy chờ tới trạng thái dừng (xe tới điểm), không chờ theo giờ (`e2e/live-tracking.spec.ts`).
- **Giờ nghỉ bắt buộc trong ETA** (FE-BL-04). `ROUTING_CONSTANTS` có `MAX_CONTINUOUS_DRIVING_MINUTES` (240) và `REST_MINUTES` (15) — **đã chốt với nghiệp
  vụ**: lái liên tục tối đa 4 giờ thì nghỉ 15 phút; giới hạn lái theo ngày, theo tuần **chưa mô hình hoá**. Một chỗ tính duy nhất: `legWithRests(thời gian
  chạy, bộ đếm lái liên tục)` chia chặng thành các đoạn lái xen nghỉ (đủ giờ lái ngay tại đích thì không nghỉ); dừng ở một điểm từ `REST_MINUTES`
  trở lên đặt lại bộ đếm (`drivenAfterStop`). `routeEta` (và `routePlan`) cộng giờ nghỉ vào ETA và `totalMinutes`, thêm `restCount` /
  `restMinutes` **chỉ khi có nghỉ** (`TripRoutePlan` cũng vậy) — `RoutePlanBar` nói "đã gồm n lần nghỉ bắt buộc (x)" cạnh dòng km · thời gian. Xe
  mô phỏng đứng nghỉ đúng giờ ETA đã cộng (không phải sự cố, không cộng vào `delays`, không cảnh báo) và trả `drivenMs` + `restEndsAt`; `liveEta`
  nhận hai giá trị đó nên ETA từ vị trí khớp ETA kế hoạch (GPS thật không có: coi như vừa nghỉ). Thứ tự điểm của `sequenceStops` vẫn tính theo
  thời gian chạy thuần (heuristic). Có BE thì ETA lấy từ Goong theo giao thông và thay công thức mock.
- **Đổi thứ tự điểm giao khi xe đang chạy** (FE-BL-03, D-87). `reorderRunningStops(tripId, orderedStopIds)` (`db-trip-reorder.ts`) là **ngoại lệ duy
  nhất của `TRIP_LOCKED`** cho chuyến đã rời kho, hẹp: một hàm, chỉ điều phối viên (`ROLE_NOT_ALLOWED`), chuyến
  phải Đang vận chuyển (`TRIP_NOT_IN_TRANSIT`, cùng mã với máy chủ), mọi điểm có toạ độ (`MISSING_STOP_COORDINATES`); `updateTrip`, `changeTripVehicle`… vẫn từ chối.
  Luật thứ tự thuần ở `checkProposedOrder`: phải là hoán vị **khác** thứ tự hiện tại (`STOP_ORDER_INVALID`); các điểm đầu danh sách đã hoàn tất,
  và điểm xe đã tới (`StopProgress.arrivedAt`) đứng nguyên (`STOP_NOT_MOVABLE`). **Khả năng dỡ**: kho chạy `checkStopReorder` (`lifoIssues` của domain, thứ hạng giao thay số điểm) trên
  kiện còn phải dỡ — kiện phương án đã xếp chưa dỡ, không bị bỏ lại kho, không thuộc điểm đã hoàn tất — ở thứ tự cũ và mới; kiện bị che **kín** theo thứ tự mới mà trước đó chưa bị là `STOP_ORDER_BLOCKS_CARGO
  { packages, stopIds }` (song song, kiện thứ i thuộc điểm thứ i) và không đổi gì; che một phần chỉ trả ở `partial` (toast cảnh báo). Đạt thì
  áp dụng bằng `renumberTripStops` (`trip-stop-renumber.ts`): số điểm là vị trí + 1 nên kho đánh số lại tiến độ giao, sự cố giao, lần đối chiếu,
  dòng kiện, sự cố cấp chuyến, tuyến thay thế, cảnh báo trễ hạn, và ghi `DeliveryStop.planNumber` — số của điểm trong phương án đã duyệt
  (revision bất biến đánh số theo lúc duyệt, nên mọi chỗ đọc "kiện của điểm n" từ phương án đổi số qua `plannedStops(plan, trip.stops)` /
  `stopItemIds` / `adaptResult`); `inputVersion` giữ nguyên nên
  phương án đã duyệt không lỗi thời, `routePlan` giữ và tính lại giờ đến, mức hạn. Xe mô phỏng đi tiếp **từ điểm vị trí gần nhất** tới điểm kế
  tiếp mới (`DeliveryProgress.redirect` → `SimulatedStop.startFrom`; điểm vị trí đã ghi theo thứ tự cũ được ghi bù trước khi đổi; đang nghỉ bắt
  buộc thì đi tiếp sau khi nghỉ xong). Nhật ký `trip.stopsReordered { count, lateStops, driverId }` — chuông của tài xế **của chuyến đó**; màn
  tài xế đọc thứ tự mới từ `Trip.stops`. Màn: nút phụ "Đổi thứ tự điểm" ở đầu thẻ chuyến trên `/giam-sat` theo quyền `routes.optimize` (không
  thêm quyền mới; mờ kèm lý do khi dưới hai điểm chưa giao và chưa tới) mở `ReorderStopsDialog`: nút lên / xuống cho điểm tự do, điểm khoá hiện
  "Đã giao xong" / "Xe đã tới"; bị từ chối vì kiện thì hộp liệt kê từng kiện kèm điểm của nó bằng chữ, vì thiếu toạ độ thì liệt kê từng điểm chưa có toạ độ. Máy chủ: mục "Giám sát" của "Nối backend".
- **Màn Giám sát `/giam-sat`** (FE-6-10; `monitoring.view`): `fetchMonitoringBoard` (`['trips', 'monitoring-board']`) đọc phần ít đổi — chuyến Đang
  vận chuyển, xe, tài xế, điểm giao, tên người dùng; vị trí, ETA và sự cố đi theo nhịp của `useFleetMonitoringQuery`. **Chỉ thành phần con đọc
  theo nhịp** (`MonitoringBoard`, `EscalationTab`, số trên tab, `BoardSync`): dải tiêu đề không vẽ lại theo từng điểm vị trí; dòng danh sách là
  `memo`, và `RouteMap` giữ mốc theo khoá — xe chạy chỉ dời mốc của nó (`setLngLat`), không dựng lại mốc kho và điểm giao. Bản đồ chỉ vẽ
  **chuyến đang chọn**: tuyến, kho, điểm giao và xe GPS của chuyến đó (`followVehicle` canh cả tuyến lẫn xe, nhãn "mã chuyến · nguồn vị trí"); chọn dòng khác thì
  xe kia biến;
  danh sách cạnh nó là bản thay thế bản đồ cho trình đọc màn hình; mỗi chuyến tối đa một chip (sự cố, rồi trễ hạn, rồi sát hạn), kịp hạn là chữ thường. Tab, chuyến đang chọn và hai công tắc lọc nằm trên URL
  (`tab=su-co-can-xu-ly`, `chuyen`, `nguy-co-tre`, `co-su-co`). `subscribeTrip` (`monitoring-api.ts` → `monitoring-events.ts`) là kênh sự kiện
  **trong bộ nhớ** thay WebSocket của backend: sự kiện (`LocationUpdate`, `EtaUpdate`, `EtaRiskAlert`, `ExceptionUpdate`, `TripCompleted`) phát khi
  một lần đọc giám sát trả về điều gì mới; lịch sử vị trí của chuyến đang chọn làm mới theo kênh đó (`useTripChannel`), không có hẹn giờ riêng.
  Bảng lịch sử gộp quãng xe đứng yên thành một dòng "Dừng từ …" (`historyRows`), nguồn vị trí nói một lần ở đầu thẻ; bảng giờ đến không
  có hai cột hạn khi không điểm nào có hạn.
  `TripMonitoring` mang thêm `exceptions` và `reroute`.
- **Sự cố cấp chuyến** (FE-6-11, FE-6-12, D-87; `exception-model.ts`, `db-exceptions.ts`, `DbState.exceptions`; khác sự cố giao của từng kiện):
  `TripException` (`EXC-NNN`) — loại (`TRAFFIC`, `ACCIDENT`, `ROAD_CONSTRUCTION`, `VEHICLE_BREAKDOWN`, `OTHER`; nhãn ở `common.tripExceptionTypes`),
  mô tả, số phút dự kiến chậm (0 → 480), trạng thái `OPEN` → `ESCALATED` → `RESOLVED`. Kho **xét vai trò của phiên** cho các lệnh ghi (không có
  phiên thì không xét; sai là `ROLE_NOT_ALLOWED`, xét sau công ty): `reportTripException` — điều phối viên hoặc tài xế của chính chuyến, chuyến phải
  Đang vận chuyển; `escalateTripException`, `resolveTripException`, `requestReroute`, `confirmReroute` — điều phối viên; `renegotiateDeadline` —
  quản lý công ty. Mỗi sự cố thêm một khoảng giữ xe mô phỏng (`TripIncidents.holds` → tham số `delays` của `simulatedSnapshot`): xe đứng thêm
  **đúng số phút chậm**, ETA tự dời theo vị trí — không cộng lần hai. Sự cố `OPEN` quá 30 phút theo đồng hồ của kho thì kho tự chuyển quản lý ở lần
  đọc kế tiếp (`advanceTracking`, sự kiện hệ thống `exception.escalated`, ghi đúng mốc 30 phút). **Tuyến thay thế** (`@/domain/routing`
  `rerouteOptions`, mock — hằng số ở `REROUTE_CONSTANTS`, đã chốt): 2–3 đường tới **điểm kế tiếp** từ vị trí xe (đường tránh +15 % ở
  50 km/h, vành đai +30 % ở 55 km/h, cao tốc +50 % ở 80 km/h khi chặng còn từ 15 km), mang MOCK RESULT; chọn một thì khoảng giữ đang chạy bị cắt và
  xe đứng thêm phần đường vòng chậm hơn đường nối thẳng (`delaysAfterReroute`; đường nhanh hơn — cao tốc — thì không đứng thêm, xe mô phỏng vẫn
  chạy đường nối thẳng), nhật ký `trip.rerouted`. **Chọn tuyến khác không đổi thứ tự điểm giao** (thứ tự chỉ
  đổi qua `reorderRunningStops`) và đường vẽ vẫn nối thẳng. **Gia hạn**: trên sự cố `ESCALATED`, quản lý ghi đã liên hệ khách (bắt buộc) và nhập
  hạn mới cho một yêu cầu giao của chuyến — phải sau giờ của kho (`REQUIREMENT_DEADLINE_PAST`); hạn của điểm giao và mức hạn tính lại ngay
  (`refreshLiveEta`), sự cố giữ `ESCALATED` tới khi điều phối viên đánh dấu đã xử lý. Mã lỗi: `EXCEPTION_INVALID`, `EXCEPTION_STATUS_INVALID`,
  `REROUTE_UNAVAILABLE`; nhật ký nhóm `exception` (`reported`, `escalated`, `resolved`, `deadlineRenegotiated`). Lệnh ghi của màn làm mới
  `['trips']`, `['notifications']`, `['requirements']`, `['dashboard']`. E2E `e2e/monitoring.spec.ts` đi cả luồng trên một tab với `?toc-do=60`.
- **Gói cước, credit, thanh toán** (FE-8-01, FE-8-05, D-89, D-90, D-94; `billing-model.ts`, `billing-core.ts`, `db-billing.ts`; `DbState.plans`,
  `subscriptions`, `creditAccounts`, `creditTransactions`, `payments`). Danh mục gói (`SubscriptionPlan`: hạng `BASIC | PRO | ULTIMATE`, giá VND,
  credit tháng — `null` là không giới hạn, hạng thuật toán `EP_DBLF | EP_DBLF_GA | EP_DBLF_GA_AI`) là dữ liệu nền tảng, mọi phiên đọc được; gói
  của công ty, tài khoản credit, sổ cái và thanh toán thuộc công ty, đi qua `ctx.scope` (phiên nền tảng: `COMPANY_REQUIRED`; không phiên: công ty
  mặc định). **Số dư = tổng sổ cái kể từ lần cấp credit tháng gần nhất, không bao giờ âm**: chỉ `appendTransaction` đổi số dư. Giao dịch `MONTHLY_GRANT | PURCHASE | USAGE | REFUND`;
  lượt dùng `RESERVED → DEDUCTED | REFUNDED`, hoàn đúng một lần theo mã tham chiếu `JOB-NNN`. Vai trò: quản trị công ty đăng ký, huỷ, nạp credit,
  xử lý thanh toán (`ROLE_NOT_ALLOWED`, xét sau công ty); quản lý nền tảng sửa gói; đọc và giữ / hoàn credit của lần chạy không xét vai trò (quyền
  `optimization.run` chặn ở route). **Vòng đời theo đồng hồ của kho, không hẹn giờ**: mọi hàm chạm tới công ty gọi `settle` trước.
  `subscribeToPlan` / `topUpCredits` chỉ tạo thanh toán `PENDING`; `settlePayment(id, 'SUCCESS' | 'FAILED')` (việc của cổng thanh toán, sau này là
  màn giả lập) xử lý **đúng một lần** — kích hoạt gói + cấp credit tháng, nối kỳ gia hạn + cấp credit, hay cộng credit đã mua. Đăng ký chỉ khi chưa
  có gói hoặc đã `EXPIRED` (`SUBSCRIPTION_ACTIVE`); huỷ → `CANCELLED`, còn hiệu lực tới hết kỳ (`BILLING_CONSTANTS.periodDays` = 30); còn
  `renewalNoticeDays` (7, đã chốt) ngày trước hạn mà gói `ACTIVE` tự gia hạn thì kho tạo một thanh toán `RENEWAL` `PENDING`; tới hạn mà chưa trả
  (hoặc đã huỷ) → `EXPIRED`, thanh toán chờ → `FAILED`, số dư giữ nguyên. **Gói đã hết hạn vẫn tiêu được số dư** (D-94; **chỉ kho mẫu** —
  máy chủ khoá công ty không có gói đang hiệu lực, mục 1 "Khoá theo gói cước"): lần chạy tối ưu 3D
  vẫn giữ và trừ credit như thường nhưng chỉ ở hạng Cơ bản `EP_DBLF` (`effectiveAlgorithmTier`; mỗi lần `runCost` = `optimizationCost`, gói
  Ultimate hết hạn không còn không giới hạn) tới khi gói lại `ACTIVE`; nạp thêm thì không (`topUpCredits` → `SUBSCRIPTION_EXPIRED`, hộp nạp mờ
  nút kèm lý do — gia hạn trước, như máy chủ); `/goi-cuoc` vẫn hiện số dư. Giá và credit tháng mới của gói (`updateSubscriptionPlan`, hết cờ
  `provisional`) chỉ áp từ kỳ kế tiếp: thanh toán gia hạn chụp giá và credit lúc tạo, và thanh toán gia hạn đang chờ đổi theo. Mỗi kỳ mới (đăng ký,
  gia hạn) đặt lại số dư về đúng credit tháng của kỳ — credit còn thừa, kể cả credit đã mua, không cộng dồn sang kỳ sau, như máy chủ (Q-27). **Giá và hạn mức Pro, Ultimate, giá ba gói là giá trị tạm** (`provisional: true`, một chỗ: `SEED_PLANS` ở
  `seed-billing.ts`; PRD v2 mục 17.2 chưa chốt) — Bảng giá và danh mục gói nói bằng một câu kèm tên gói, thẻ chọn gói của `/goi-cuoc` có nhãn "Giá trị tạm — chờ chốt". Số của seed: Basic 1.200.000 đ / 3.000 credit, Pro 3.500.000 đ /
  10.000 credit, Ultimate 7.900.000 đ / không giới hạn (vẫn mang cờ tạm). Seed: Long Bình gói Pro (10.000 credit, dư
  nhiều), Phương Nam gói Basic (3.000 credit, đã dùng gần hết: còn 2 — đúng một lần chạy); sổ cái dựng từ các lần chạy của seed sau khi dời giờ và kỳ hiện tại bao giờ của kho (nên số dư của
  seed không đổi theo ngày chạy test). Nhật ký: nhóm `subscription` (`subscribed`, `renewed`, `cancelled`, `expired` — hệ thống ghi) và `credit`
  (`purchased`, `lowBalance` — hệ thống ghi), đối tượng `company` (liên kết tới `/goi-cuoc` cho người có `billing.manage`).
  **Một lần chạy tối ưu 3D = 2 credit** (ra mấy phương án vẫn một lần; một hằng `BILLING_CONSTANTS.optimizationCost` cho giữ, trừ, hoàn, chặn, như
  `INITIAL_OPTIMIZATION_CREDIT_COST` của backend; nối `billing` thì số đọc từ `GET /api/credits/pricing`): `reserveOptimizationCredit(tripId)` giữ
  credit lúc bắt đầu (chưa từng có gói: `SUBSCRIPTION_EXPIRED`, xét trước số dư; số dư ít hơn một lần chạy: `INSUFFICIENT_CREDITS`; gói
  không giới hạn còn hiệu lực ghi `0`; gói đã hết hạn không chặn — trừ như thường, hạng Cơ bản), `saveOptimizationRun({
  creditReference })` trừ hẳn khi lưu xong (mã không còn được giữ: `CREDIT_NOT_RESERVED`, không lưu gì), `refundOptimizationCredit(reference)` hoàn
  khi lỗi hoặc huỷ. **Kho tự tính credit, không tin nơi gọi** (`runCredit`): phiên đăng nhập lưu kết quả mà không kèm mã giữ (`saveOptimizationRun`,
  `addRevision`) thì kho giữ và trừ ngay tại chỗ — hết credit hay chưa có gói là từ chối, không lưu gì; chỉ kho không có phiên (dựng seed, test
  logic kho) mới lưu không tính. Lượt đã trừ hẳn **không hoàn được** (`CREDIT_NOT_RESERVED`) — hoàn chỉ dành cho lượt còn đang giữ; giữ và hoàn
  chỉ điều phối viên gọi được (`ROLE_NOT_ALLOWED`). `creditBlock` (luật thuần) là nguồn chung của kho và màn. Tối ưu tuyến, tìm tuyến khác không
  tốn credit. Số dư sau khi giữ credit ≤ `lowCreditThreshold(gói)` (`Math.ceil(credit tháng × 0,25)`, đã chốt; gói không giới hạn không có ngưỡng, kể cả
  khi đã hết hạn) thì mỗi lần giữ ghi sự kiện hệ thống `credit.lowBalance`; nối backend thì ngưỡng đọc ở `lowBalanceThreshold` của bảng giá máy chủ.
  Lớp `-api.ts` (`optimization-api.ts`): `runOptimization` giữ credit trước khi gọi service, trừ khi lưu xong, hoàn khi service lỗi, request bị từ
  chối, huỷ hoặc kho không lưu được — mỗi lần chạy đúng một bộ giao dịch; `fetchOptimizationCredit` (khoá `['billing', 'optimization-credit']`,
  `staleTime: 0`, làm mới sau mỗi lần chạy cùng `['billing']`, `['notifications']`) đọc gói và số dư cho **thẻ "Credit"** của Thiết lập tối ưu
  (`SetupCreditPanel`): "Lần chạy này dùng 2 credit · còn N" (hộp chạy hiện số còn lại sau khi giữ), hạng thuật toán **được dùng lúc này** (gói đã hết
  hạn: "Hạng thuật toán lúc này" là Cơ bản kèm câu "Gói đã hết hạn nên chỉ dùng hạng Cơ bản…", `basicOnly`), và khi bị chặn thì
  dòng credit mờ + lý do "Không đủ credit cho lần chạy này — liên hệ quản trị công ty" / "Công ty chưa có gói cước — …" ngay trên nút Tối ưu (`aria-describedby`) trước khi
  bấm. Màn chỉ điều phối viên (`optimization.run`) mở được nên chỉ có câu cho điều phối viên; nút "Nạp credit" của quản trị công ty ở `/goi-cuoc`.
- **Danh mục gói cước `/nen-tang/goi`** (FE-8-02; `features/platform`, `subscriptionPlans.manage`, màn chính của quản lý nền tảng): bảng gói (hạng, giá
  `format.currency`, credit tháng hoặc "Không giới hạn", tên thuật toán của hạng, số công ty gắn với gói, công tắc đang bán, menu Sửa / Xoá), gói
  chưa được chốt giá được nêu tên ở một banner trên bảng (`platform.provisional`) tới khi được sửa, không nhãn trên từng dòng. Kho có `createSubscriptionPlan` (hạng chọn bộ
  thuật toán và tính năng: `TIER_ALGORITHM`, `TIER_FEATURES`), `setSubscriptionPlanActive`, `deleteSubscriptionPlan`, `countPlanCompanies`, cùng
  luật vai trò với `updateSubscriptionPlan` (`ROLE_NOT_ALLOWED`): **mỗi hạng một gói đang bán** (`PLAN_TIER_TAKEN` khi tạo gói đang bán hoặc bật bán
  gói thứ hai cùng hạng), gói còn công ty gắn — kể cả công ty đã hết hạn, vì dòng đăng ký của họ vẫn trỏ tới gói — không xoá được (`PLAN_IN_USE`;
  mục Xoá mờ kèm lý do, ngừng bán thay vì xoá). Gói ngừng bán thì công ty đang dùng vẫn giữ và gia hạn. Form (`plan-form.ts`, zod, message là key
  từ điển): giá nguyên đồng ≥ 0, credit tháng nguyên > 0 hoặc "không giới hạn" (kho lưu `null`), hạng chỉ chọn lúc thêm (mở sẵn hạng chưa có gói
  đang bán), và luôn ghi rõ giá, credit mới áp dụng từ kỳ gia hạn kế tiếp của từng công ty. Lớp API `subscription-plans-api.ts` →
  `useSubscriptionPlansQuery.ts`, khoá `['billing', 'plans']`; mọi lần ghi làm mới cả `['billing']`.
- **Gói cước và credit của công ty `/goi-cuoc`** (FE-8-03, FE-8-04; `features/billing`, `billing.manage`, mục "Gói và credit" của quản trị công ty): thẻ
  Gói hiện tại (không nhãn giá tạm: nhãn đó chỉ ở thẻ "Chọn gói", lúc công ty quyết mua; nút phụ "Huỷ gói" — `CancelPlan` — chỉ khi gói đang hiệu
  lực, còn tự gia hạn và không phải dùng thử: hộp xác nhận nói gói và credit còn dùng tới hết kỳ, không tự gia hạn, không hoàn phí như Điều khoản
  sử dụng; đã huỷ thì thay nút bằng một dòng "Đã huỷ gia hạn, dùng được tới …"), Số dư (`BalanceCard`: "3.200 / 10.000 credit của kỳ" cạnh
  thùng xe `PlanTruck` chứa phần credit còn lại của kỳ — cùng hình với Bảng giá, không thanh tiến độ —; từ ngưỡng `TopUpTerms.lowThreshold` trở
  xuống có chip "Sắp hết credit"; nạp quá mức của kỳ thì thùng đầy có kiện tràn kèm một dòng nói dư bao nhiêu; gói không giới hạn ghi "Không giới
  hạn" với thùng đầy, gói đã hết hạn chỉ có số). Đầu thẻ Gói hiện tại mang màu theo hạng của gói, gói đã hết hạn thì xám. Rồi "Chọn gói" **chỉ khi chưa có gói hoặc gói đã hết hạn**, Lịch sử hai tab (`?lich-su=thanh-toan`, vắng là
  credit: `CreditLedgerTable`, `PaymentsTable`; sổ credit không có cột tham chiếu — mã giao dịch / lần chạy ở `title` của dòng —, mã chuyến là chữ, cột
  Ghi chú chỉ có khi có dòng mang ghi chú; thanh toán còn chờ có nút Trả; phân trang bằng `useListUrlState`). **Một nút chính của màn: "Nạp
  credit"** → `TopUpDialog` (gói 50 hoặc 500, 1.000 đ mỗi credit, `format.currency`). Đăng ký và nạp chỉ tạo thanh toán `PENDING` rồi mở
  `paymentPath(mã thanh toán)`; thanh toán gia hạn (hoặc đăng ký dở) đang chờ có banner kèm nút Trả. Khoá Query `['billing', …]`, `staleTime: 0`; mọi
  lần ghi làm mới `['billing']` và `['notifications']`. **Trang thanh toán giả lập `/thanh-toan/gia-lap?giao-dich=<mã thanh toán>`** (cùng quyền
  `billing.manage`): trung tính — không tên, logo hay màu của cổng thanh toán nào —, nói rõ đây là giả lập, hiện số tiền, nội dung, mã giao dịch và ba
  nút Huỷ · Thất bại · Thành công (chính). Trang **không tự chặn gì thêm** cho "đúng một lần": việc đó do `settlePayment` của kho (trả nguyên kết quả
  cũ khi giao dịch đã xử lý); không vẽ nút khi giao dịch không còn `PENDING`. Xong thì về `/goi-cuoc` kèm toast nói đúng điều kho trả về (theo trạng
  thái cuối, không theo nút đã bấm); mã không có hoặc của công ty khác là màn "Không tìm thấy giao dịch". Nối backend thì trang này chuyển về
  `/goi-cuoc`; thanh toán đi qua `/thanh-toan/ket-qua` (mục 9 "Nối backend").
- **Công ty `/nen-tang/cong-ty`** (FE-8-06, D-65; `features/platform`, `companies.manage`, màn chính và mục đầu của quản trị hệ thống): bảng công ty
  (tên + mã, gói + hạng, trạng thái gói — nhãn của `billing.plan.status`, "Chưa có gói" khi chưa từng đăng ký —, số người dùng, nút sửa), **một nút
  chính "Tạo công ty"**. Kho (`db-companies.ts`) chỉ cho quản trị hệ thống (`ROLE_NOT_ALLOWED`, xét sau công ty như mọi hàm ghi):
  `listCompanyOverview` (công ty + gói hiện tại + `planStatus` **tính theo đồng hồ, không ghi** — `effectiveSubscriptionStatus`: gói quá hạn mà
  công ty chưa chạm tới vẫn hiện Đã hết hạn — + số người dùng), `createCompany` (mã `LOG-NNN`, **chưa có gói**, kèm Quản trị công ty đầu tiên đang
  hoạt động có `depot` là tên kho xuất phát; mật khẩu tạm 10 ký tự trả đúng một lần — ngoại lệ duy nhất của luật "phiên nền tảng chỉ tạo vai trò
  nền tảng" của `createUser`; ghi `company.created` — không thuộc công ty nào — rồi `user.created` — thuộc công ty mới) và `updateCompany` (tên,
  địa chỉ, số điện thoại, kho xuất phát; ghi `company.updated` với `fields`, không đổi gì thì không ghi). Thiếu hoặc sai dữ liệu: `COMPANY_INVALID`
  kèm trường (`admin.email`, `depot.coordinates`…); email trùng (không phân biệt hoa thường): `EMAIL_TAKEN`. Đọc gói, số dư của mọi công ty đi qua
  `ctx.scope.platform*` (`tenancy.ts`): phiên nền tảng và kho không phiên đọc được, phiên của một công ty bị `ROLE_NOT_ALLOWED` —
  `getCurrentSubscription`… vẫn chỉ của công ty của phiên. Form (`company-form.ts`, zod, message là key từ điển) dùng `CoordinatePicker` cho kho;
  ba ô của quản trị đầu tiên chỉ có ở form tạo. Tạo xong mở `TemporaryPasswordDialog` (dùng chung với màn Người dùng); kho từ chối thì câu lỗi hiện
  trong hộp thoại, dữ liệu đang nhập giữ nguyên. Lớp API `companies-api.ts` → `useCompaniesQuery.ts`, khoá `['companies', 'overview']` (dưới
  `['companies']` — khoá tên công ty của Người dùng và Nhật ký, `staleTime: Infinity`), mọi lần ghi làm mới `['companies']`, `['users']`, `['audit']`.
- **Yêu cầu hỗ trợ** (FE-8-07, D-67; `features/support`; backend chưa có entity — Q-18). Kiểu `SupportTicket` (`support-model.ts`, mã `TKT-NNN`): công ty,
  người gửi (tên chụp lúc gửi), loại `TECHNICAL | BILLING`, tiêu đề (≤ 120 ký tự), mô tả (≤ 2.000), trạng thái `OPEN | IN_PROGRESS | CLOSED`, các lần
  trả lời (người, vai trò, nội dung, giờ — tên và vai trò cũng chụp lúc trả lời vì người của công ty không đọc được tài khoản nền tảng). Kho
  (`db-support.ts`, `ctx.scope.supportTickets` theo công ty rồi lọc tiếp theo người gửi): **người của công ty chỉ thấy và trả lời yêu cầu do chính
  mình gửi** — của đồng nghiệp hay của công ty khác đọc là `NOT_FOUND`, ghi vào yêu cầu của công ty khác `FORBIDDEN_COMPANY`; **hỗ trợ khách hàng
  thấy mọi yêu cầu** và là người duy nhất đổi trạng thái (`setSupportTicketStatus`, kể cả mở lại); kho còn `getSupportCompanyPanel` (gói,
  `planStatus` tính theo đồng hồ, số dư, 20 giao dịch credit gần nhất, qua `ctx.scope.platform*`) nhưng không màn nào đọc; vai trò nền tảng khác `ROLE_NOT_ALLOWED`; gửi và
  trả lời cần phiên (`NOT_SIGNED_IN`). Hỗ trợ khách hàng trả lời yêu cầu Mở thì yêu cầu sang Đang xử lý; yêu cầu Đóng không nhận trả lời
  (`TICKET_CLOSED`, mở lại bằng đổi trạng thái); sai dữ liệu `TICKET_INVALID`. Nhật ký nhóm `ticket` (`created` mang `ticketKind`, `replied` mang
  người gửi ở `requestedBy`, `statusChanged` mang `ticketStatus`) — **thuộc công ty của yêu cầu** (tham số `companyId` của `ctx.log`) dù người làm
  là tài khoản nền tảng, nên chuông của người gửi nhận được. Seed (`seed-support.ts`): `TKT-001` (Long Bình, Mở, `US-0001`), `TKT-002` (Phương Nam, Đã đóng, `US-PN-03`). **Người dùng công ty**: hộp thoại
  `SupportTicketDialog` mở từ mục "Yêu cầu hỗ trợ" của menu tài khoản (`NavRail`, và `AccountMenu` 56 px của kho, tài xế — cỡ cảm ứng ở nút, ô nhập,
  chữ) — danh sách yêu cầu của mình, gửi yêu cầu mới, đọc và trả lời. **`/ho-tro`** (`support.handle`, màn chính của hỗ trợ khách hàng): bảng mọi
  yêu cầu (hoạt động gần nhất trước; lọc `cong-ty`, `loai`, `trang-thai`, tìm theo tiêu đề / mã / người gửi — trên URL), `?ticket=<mã>` mở cuộc trao
  đổi ở cột phải (trả lời, ô "Trạng thái yêu cầu") — không có khung thông tin công ty, gói hay giao dịch credit của khách; màn không có nút chính
  ngoài "Gửi trả lời". Khoá Query `['support', 'tickets']`, `['support', 'thread', mã yêu cầu]`, `staleTime: 0`; mọi lần ghi làm mới `['support']`, `['audit']`, `['notifications']`.
- **Liên hệ của khách** (entity `ContactOfGuest` của backend; `contact-model.ts`, `db-contacts.ts`, `DbState.guestContacts`, seed `seed-contacts.ts`).
  `GuestContact` (`LH-NNN`): họ tên, email, số điện thoại / tên công ty / gói quan tâm / nội dung tuỳ chọn, loại `INQUIRY | DEMO_REQUEST | PRICING |
  CONTRACT | OTHER`, trạng thái `NEW | IN_PROGRESS | RESOLVED | CLOSED`, người nhận việc (mã + tên chụp lúc giao), ghi chú nội bộ, `resolvedAt` (lần
  đầu thành Đã giải quyết / Đã đóng, giữ khi mở lại). **Gửi không cần phiên** và không qua phạm vi công ty (`createGuestContact`): kho kiểm độ dài theo
  cột của backend (`CONTACT_LIMITS`), email, loại, gói có trong danh mục — sai là `CONTACT_INVALID { field }`; yêu cầu mới luôn `NEW`. Đọc và sửa đi
  qua `ctx.scope.guestContacts` (phiên của một công ty: `ROLE_NOT_ALLOWED`) rồi chỉ hai vai trò `CONTACT_HANDLER_ROLES` (quản trị hệ thống, hỗ trợ khách hàng). `updateGuestContact(id, {
  status?, assignedToId?, note? })`: trạng thái đổi mọi chiều, người nhận việc là người đang hoạt động của ba vai trò đó (`null` bỏ người nhận),
  `note: ''` xoá ghi chú; không đổi gì thì không ghi. Nhật ký nhóm `contact` (`received` — người làm "Chưa đăng nhập" —, `updated` mang `fields`)
  **không thuộc công ty nào** nên chỉ quản trị hệ thống đọc; đối tượng là liên kết `/lien-he-khach?lien-he=<mã>` cho người có `contacts.handle`.
  Không vào chuông: số yêu cầu Mới nằm ở dòng số đếm của màn. **Email** của khách theo một luật cho form và kho (`isContactEmail`, định dạng email
  của zod): `?`, `&`, `=`, `%` không qua được, nên email không chèn được người nhận hay tiêu đề vào liên kết `mailto:` của khung xử lý (liên kết
  còn mã hoá phần trước và sau `@`, `mailtoHref`). `CONTACT_INVALID` nói tên mục bằng lời người dùng (`contacts.fields`). **Trang công khai**
  (`features/marketing`, lối vào ở mục 1): bảng giá đọc gói đang bán (`listPublicPlans`, khoá `['billing', 'plans', 'public']` — sửa danh mục gói
  làm mới cả nó), số cột theo số gói (tối đa ba, mỗi hạng một gói đang bán) để không hàng nào lẻ một thẻ. **Tên gói trên mọi chỗ công khai**
  (Bảng giá, Gói cước của trang giới thiệu, ô "Gói quan tâm" của form liên hệ, câu của trợ lý) là tên theo hạng ở từ điển (`publicPlanName`,
  `pricing.planNames`: "Gói Cơ bản" / "Gói Chuyên nghiệp" / "Gói Toàn diện AI" · "Basic" / "Pro" / "Ultimate AI"; hạng lạ giữ tên của danh mục) —
  tên của máy chủ là chữ tiếng Việt cố định; nhãn hạng cạnh tên chỉ khi tên chưa nói hạng (`publicTierTag`). Màn trong ứng dụng vẫn dùng tên của
  danh mục. **`features` của gói không hiện ở đâu trên trang công khai** (máy chủ trả câu tiếng Việt tự do, có lời hứa web không viết). **Mỗi gói là một thùng xe**
  (04–05/12/2026). Dải trời đầu trang: tiêu đề, câu mô tả, "Nhận tư vấn", và thanh kéo "Bạn chạy tối ưu bao nhiêu lần mỗi tháng?"
  (`PricingRunsSlider`: cùng thang 15 mức `RUN_STOPS` với `PlanAdvisorSlider` của trang giới thiệu nhưng **đứng sẵn ở 1.000 lần**,
  `PRICING_DEFAULT_STOP` — ba thùng của danh mục mẫu đầy 67 % / 20 % / 7 %; trang giới thiệu vẫn 300; kiểu riêng cho nền tối `.pricing-range`,
  có `-moz-`; số lớn "1.000 lần mỗi tháng", dòng "1.000 × 2 credit = 2.000 credit mỗi tháng", câu gói gợi ý `aria-live`; chỉ hiện khi danh mục
  đã tải và có gói). Thẻ gói (`PlanCard`, nằm hẳn dưới dải trời — không `sky-overlap`) là `div role="group"` trong lưới `.plan-grid`: từ 768 px
  **subgrid năm hàng** (tên + nhãn · thùng xe · số + giá · ô hạng thuật toán · nút) nên các hàng thẳng nhau giữa ba thẻ. Thùng xe (`PlanTruck`
  ở `components/plan/`, dùng chung với `/goi-cuoc`; SVG đẳng cự dựng bằng `lib/isometric.ts`; hình học thuần `truck-geometry.ts`: cabin, khung gầm, bánh, thùng hở nóc, 54 ô kiện theo thứ tự xếp
  vách trước → cửa, tầng dưới trước; màu ở class của `pricing.css`) lấp kiện theo **tỷ lệ credit cần (số lần × credit một lần chạy) ÷ credit
  tháng của gói** (`plan-load.ts`, thuần: `planLoad` — đủ / vượt / không giới hạn, % nguyên, dưới 1 % là "dưới 1%"; `truckFill` — số kiện làm
  tròn lên, vượt thì thùng đầy và 1–5 kiện tràn ra sau cửa); hình `aria-hidden`, chữ dưới thùng nói cùng con số: "Dùng 67% credit" · "Không đủ —
  cần 4.000 credit" (tông cảnh báo, kèm icon) · "Không giới hạn credit", bên phải "3.000 credit / tháng". Con số lớn "≈ N lần tối ưu 3D mỗi
  tháng" (N = credit tháng ÷ credit một lần chạy, làm tròn xuống; gói không giới hạn là "Không giới hạn lần tối ưu"), giá tháng kèm "≈ X ₫ mỗi
  lần tối ưu" (giá ÷ N, làm tròn 10 đ) — hàm thuần `plan-figures.ts`, credit một lần chạy là `BILLING_CONSTANTS.optimizationCost` vì
  `GET /api/credits/pricing` cần đăng nhập; dòng "M lần chạy lại" chỉ khi nguồn có giá chạy lại (trang công khai chưa có nên không hiện); một câu
  nguồn `pricing.figuresNote`. Ô "Hạng thuật toán · Tiêu chuẩn / Nâng cao / AI (Lumo Ultimate)" kèm một câu tối đa hai dòng có tên thuật toán
  (đây là chỗ khách so gói). **Nhãn hạng ba cấp** cạnh tên (`PlanTierBadge` → `TierChip` ở `components/plan/`): Cơ bản là nhãn tint cyan; Chuyên nghiệp là chip gradient
  `--cyan-700` → `--azure-700` chữ trắng kèm `Zap`; Toàn diện AI là chip gradient `--genai-*` pha tối về `--cyan-950` (chữ trắng ≥ 5,5:1) kèm
  `Sparkles` và ánh lấp lánh quét qua một lần (mục 8); chữ là hạng (`publicTierTag`), khi tên đã nói hạng (bản tiếng Anh) thì là hạng thuật toán
  ngắn (`pricing.tierShort`). **Thẻ hạng AI là thẻ tối** (`.plan-card-dark`: nền `--landing-cinema`, chữ `--sky-text*`, quầng màu AI sau
  thùng) có viền gradient AI 3 px nhiều điểm màu và quầng mờ cùng gradient phía sau (`.plan-card-ai`; lưới `isolation: isolate` để quầng nằm
  dưới thẻ), xoay chậm khi thẻ ở trong khung nhìn (`useInViewAttr`, mục 8). Nút: thẻ rẻ nhất đủ dùng có viền + vòng `--primary` kèm nhãn theo hạng của
  gói (như phần Gói cước của trang giới thiệu: "Rẻ nhất đủ dùng" / "Phù hợp nhu cầu" / "Tối đa hiệu năng", câu dưới thanh kéo cùng luật) và nút đầu của thẻ đó ("Đăng ký dùng ngay" khi khách tự đăng ký được, không thì "Liên hệ tư vấn") là **nút chính duy nhất** — có thẻ đó
  thì "Nhận tư vấn" ở dải trời lùi thành nút kính, chưa có (đang tải, lỗi, không gói nào đủ) thì nó là nút chính; thẻ khác nút phụ có viền
  (`--e1`), trên thẻ tối là `skySolid`. Khách tự đăng ký được: "Đăng ký dùng ngay" rộng hết thẻ, rồi gói Basic có "Dùng thử" và "Tư vấn" mỗi nút
  nửa bề ngang, gói khác "Liên hệ tư vấn"; nút tư vấn kèm icon `MessageCircle`. Dưới lưới là khối "Gói nào cũng có" (`PlanEssentials`: card nền
  đặc, icon + chữ ba cột, chỉ điều app đang làm; dòng trợ lý AI trong ứng dụng chỉ khi nhóm `assistant` nối máy chủ), rồi ghi chú. Câu "Bản demo
  hiện tối ưu ở hạng Tiêu chuẩn cho mọi gói." chỉ ở kho mẫu (nhóm `trips` chưa nối). Không nhãn "Phổ biến nhất" (không có số liệu), không nâng thẻ
  khi rê chuột. Trang bọc `RevealProvider`: chuyển động chính là lượt xếp kiện vào ba thùng (mục 8), số lớn lăn một lần (`Odometer`). Mỗi gói có nút "Liên hệ tư vấn" (tên gói chỉ cho trình đọc màn
  hình, nên tên truy cập "Liên hệ tư vấn Gói Chuyên nghiệp" bắt đầu bằng đúng chữ hiện ra) mở `/gioi-thieu?goi=<mã gói>&loai=bao-gia#lien-he` — form đọc `goi`,
  `loai` (slug ở `lib/contact-slugs.ts`, dùng chung với bộ lọc của màn) để chọn sẵn; gói lạ hoặc đã ngừng bán thì không chọn, loại lạ là "Hỏi
  thông tin". **Ô đồng ý với chính sách bảo mật** (Checkbox Radix, bắt buộc — zod `consentRequired`; nhãn có liên kết tới `/chinh-sach-bao-mat?lang=…`
  mở ở thẻ mới) chỉ mở được nút gửi, **không gửi đi** (`toNewContact` không có nó). **Chặn chương trình gửi tự động** (`looksAutomated`,
  `contact-form.ts`): ô bẫy `name="website"` ngoài react-hook-form (đẩy ra ngoài khung nhìn, không `display: none`; `aria-hidden`, `tabIndex -1`,
  `autoComplete="off"`) có chữ, hoặc gửi khi form hiện ra chưa đủ `MIN_FILL_MS` (3 giây, tính từ lúc form mount — không từ phím đầu tiên, vì trình
  duyệt tự điền thì người thật không gõ phím nào; "Gửi yêu cầu khác" dựng lại form nên đếm lại) — thì không gọi kho hay máy chủ, không báo thành
  công giả (D-20), chỉ banner `danger` ngay trên nút gửi; dữ liệu đang nhập giữ nguyên, ô bẫy được xoá để người thật bấm gửi lại là đi. Test DOM
  giả `Date` (`vi.useFakeTimers({ toFake: ['Date'] })`) rồi tua 3 giây; E2E chờ 3 giây trước khi gửi. Kho từ chối thì banner `danger` ngay trên
  nút gửi, dữ liệu đang nhập giữ nguyên. Gửi xong form nhường chỗ cho vùng
  `role="status"` "Đã ghi nhận yêu cầu LH-…" (tiêu đề nhận focus); "Gửi yêu cầu khác" đưa con trỏ về ô Họ tên. Nút chính của trang giới thiệu nằm
  ở phần mở đầu ("Nhận tư vấn", hay "Đăng ký trải nghiệm" khi nối backend), nên nút gửi của form là nút phụ. **`/lien-he-khach`** (`features/contacts`, `contacts.handle`): bảng mọi yêu cầu, mới nhất
  trước (lọc `trang-thai`, `loai`, tìm theo tên / email / điện thoại / công ty / mã — trên URL); bấm tên mở khung xử lý ở cột phải
  (`?lien-he=<mã>`: chi tiết, ô trạng thái, người nhận việc, ghi chú, "Lưu thay đổi" là nút chính duy nhất, mờ kèm lý do khi chưa đổi gì) và bảng
  bỏ ba cột khung đã có. **Khung chỉ gửi ô người dùng đã sửa** (`contactPatch` theo `dirtyFields`): người khác vừa lưu thì kho trả bản mới, ô chưa
  sửa theo kho, ô đang sửa giữ chữ đang nhập (`reset(…, { keepDirtyValues: true })`) — lưu không ghi đè việc của người khác. Mở khung và lưu xong thì
  tiêu đề của khung nhận focus; đóng khung thì focus về liên kết tên của dòng đó. Người đang nhận việc mà tài khoản đã khoá vẫn hiện tên trong ô
  (mục mờ, không chọn lại được); danh sách người nhận việc tải lỗi thì ô có gợi ý tải lại; tên gói không đọc được thì hiện mã gói. Danh sách người
  nhận việc (`listContactHandlers`, chỉ người đang hoạt động) nối backend đọc `GET /api/contact-guests/handlers`. Khoá `['contacts', …]`, `staleTime: 0`; gửi và sửa làm
  mới `['contacts']`, `['audit']`. Máy chủ nối dòng `[Phản hồi email lúc <Instant>]: …` vào ghi chú nội bộ mỗi lần gửi email cho khách: khung
  hiện mốc đó thành ngày giờ như giờ gửi của yêu cầu hỗ trợ (`readableNote`, "19/11/2026 20:59"), chỉ đổi cách hiện — chưa sửa gì thì không có gì
  để lưu. Yêu cầu đăng ký dùng thử đã nhận việc kết thúc bằng "Đã giải quyết" như mọi loại, không chuyển sang đơn dùng thử của quản lý nền tảng.

### Kiểm thử

- `pnpm test` chạy Vitest: project `unit` (node) cho `tests/**/*.test.ts` và `src/**/*.test.ts`;
  project `dom` (jsdom + React Testing Library) cho `src/**/*.dom.test.tsx`, setup ở `src/test/setup-dom.ts`.
- Test ở **seam** đã thống nhất (giao diện công khai), không test file nội bộ. Ví dụ: domain geometry
  chỉ test qua `@/domain/geometry`.
- Logic domain làm theo TDD: một test đỏ → cài đặt tối thiểu → xanh, rồi mới sang test sau.
  Giá trị kỳ vọng lấy từ nguồn độc lập (literal trong Spec, số đã kiểm bằng máy), không tính lại
  theo cách code tính.
- Benchmark domain: `pnpm test:bench` (file `*.bench.ts`). Vitest 5 lấy `bench` từ context của
  `test` (`test(name, async ({ bench }) => …)`), không còn `import { bench } from 'vitest'`.
- **Cổng ngân sách constraint engine** (D-29, LM-023): `constraint-engine.bench.ts` **fail** khi p95 của dựng + `evaluateAll`
  1.000 kiện vượt 50 ms hoặc `evaluateMove`/`commitMove` vượt 8 ms (75/12 ms khi có biến `CI`). p95 tính từ mẫu
  (`retainSamples`), không lấy p99 thay. Ghi số đo: `BENCH_RECORD=docs/benchmarks/<tên>-<ngày>.json pnpm test:bench`.
  Đổi engine hoặc lưới không gian thì chạy lại cổng này, và `engine-equivalence.test.ts` phải xanh mà **không** ghi lại snapshot: 62 phương
  án có hạt giống (`src/test/random-plans.ts`) giữ mã băm kết quả của engine; chỉ `-u` khi cố ý đổi một luật kiểm. Đo lúc máy nghỉ: cùng một
  mã từng cho p95 32–37 ms lúc nghỉ và 45–50 ms lúc máy bận.
- File `*.bench.ts` được kiểm kiểu bằng `tsconfig.bench.json` (có kiểu Node để ghi file); `tsconfig.app.json` loại chúng
  ra để code app không thấy kiểu Node.
- Màn tính theo "hôm nay" (kỳ của bảng điều khiển) giả đồng hồ bằng `vi.useFakeTimers({ toFake: ['Date'] })` về ngày neo seed; chỉ
  giả `Date` để `setTimeout` (độ trễ kho, `findBy…`) vẫn chạy thật (LM-090).
- Project `dom` chờ tối đa 15 giây mỗi test (màn đi cả luồng người dùng chạy song song cả bộ, LM-085).
- E2E: `pnpm test:e2e` (Playwright, `e2e/*.spec.ts`, project `desktop`/`tablet`/`phone` theo tag
  `@tablet`/`@phone`). Tự bật Vite ở `127.0.0.1:5175`; cổng đang do checkout khác giữ thì đặt
  `E2E_PORT`. Trước khi so tư thế camera phải chờ camera đã vẽ xong (`waitCameraSettled`) —
  overlay debug có thể báo nghỉ sớm. CI: `.github/workflows/ci.yml` (LM-006) chia E2E thành **8 phần chạy
  song song** trên tám máy (`--shard=n/8`, chia theo file spec, mỗi máy một worker). Job 45 phút, bước test 36 phút để chừa thời gian thiết lập và thu artifacts.
  Các shard giữ đủ toàn bộ test nodes. Ở máy dev chỉ chạy spec bị ảnh hưởng; bộ đầy đủ để CI chạy.
- **Máy CI chậm hơn máy dev nhiều** (LM-101) — mọi thứ đo bằng thời gian phải chịu được điều đó:
  - Không bấm nút đóng của toast: sonner chỉ dừng đếm giờ khi con trỏ nằm **trên** toast, nên trên máy chậm toast đã tự tắt trước
    khi bấm và lệnh chờ tới hết giờ. Chờ `[data-sonner-toast]` về 0 thay vì bấm.
    Cùng lý do, đừng dựa vào toast còn trên màn để khẳng định một việc đã xảy ra.
  - Thao tác sau khi gõ vào ô lọc phải chờ danh sách lọc xong (URL hoặc số dòng), vì giữa gõ và lọc có debounce.
  - Chữ tiếng Việt lọt vào giao diện `en` có thể là **tên riêng trong dữ liệu**: Radix Select dựng sẵn `<option>` ẩn cho form nên
    tên tài xế, tên xe vào DOM ngay khi truy vấn về. Cổng `i18n-en.spec.ts` lấy danh sách tên từ kho (`seedNames`), không liệt kê tay.
  - Đo hiệu năng 3D ở CI (SwiftShader, 2 nhân) chạy dưới 4 FPS là bình thường; test phải hỏi "loop còn chạy không", không hỏi
    "có frame nào trong 250 ms vừa rồi không". Dựng lại máy chậm tại chỗ bằng CDP `Emulation.setCPUThrottlingRate` (40×).
  - Cửa sổ lấy mẫu animation tính từ lúc animation **hiện ra**, không từ lúc bấm: máy chậm tiêu hết cửa sổ cho quãng bấm → React
    render → spring chạy.
  - Kéo thả bằng phím (dnd-kit) chờ đúng câu đọc cho trình đọc màn hình ("… đang ở điểm N trên M.") trước mỗi phím kế, không chờ theo giờ:
    trình nghe phím và số đo chỗ thả có **sau** lúc nhấc, phím tới sớm là mất (`moveStopRight` ở `e2e/spec-flow-helpers.ts`).
  - Root R3F lấy theo canvas **đang có mặt** và chờ nó xuất hiện (`_roots.get(canvas)`), vì canvas có thể vừa được dựng lại.
  - Chờ scene nghỉ bằng `waitDemandIdle` (đọc thẳng R3F lúc luồng chính rảnh: không còn frame được xin, renderer không vẽ thêm), không
    theo `data-idle` của overlay — overlay lấy mẫu 500 ms một lần nên còn giữ mẫu cũ. Lấy mẫu animation tới khi nó **chạy xong**, không
    theo cửa sổ thời gian: react-spring tiến tối đa 64 ms mỗi frame, hình dỡ 700 ms của Planner cần 11 frame. CDP không hãm tiến trình GPU: dựng lại
    2–4 FPS bằng `E2E_FRAME_INTERVAL_MS`, hãm CPU bằng `E2E_CPU_THROTTLE` (`emulateSlowMachine` ở `e2e/viewer-helpers.ts`).
- Playwright **cuộn được cả vùng `overflow-hidden` bằng code** (`scrollIntoView` trước mỗi thao tác), nên màn
  người dùng không lăn được vẫn xanh. Kiểm cuộn bằng `page.mouse.wheel` (`layout-1366.spec.ts`, test "mouse wheel"); thêm màn cuộn
  dài mới thì thêm vào danh sách của test đó.

### Chia chunk theo route

Mọi màn trong `app/routes/` đều `lazy()`, riêng Planner nạp bằng `useChunk` (mục 7 "Tải khung 3D sớm"). Nhờ đó Three.js chỉ tải khi mở màn 3D, thư viện biểu đồ
chỉ tải khi mở màn cần nó, và máy tính bảng ở kho không gánh code của dispatcher.
`tests/viewer-static-imports.test.ts` canh Three.js không lọt vào nhánh nhập tĩnh của vỏ Planner, trang giới thiệu, kho, tài xế: hình học mà vỏ màn cần (`truck-layout`,
`reefer-box`, `frame-fit`) không import `three`, mảnh vẽ để ở tệp khác.
`src/domain` khai không tác dụng phụ với bộ đóng gói (`vite.config.ts`) để Web Worker chỉ mang đúng hàm nó gọi: file trong đó không chạy gì lúc import ngoài khai báo.
Thêm màn mới thì thêm theo đúng lối này. Màn Thiết lập tối ưu chọn bản kho mẫu / máy chủ ngay lúc tải (`optimization/setup-page-chunk.ts`): nối
máy chủ thì không tải form và bảng lần chạy của kho mẫu. Từ điển `en` cũng là chunk riêng (mục 6). Kho mẫu (`lib/mock-db`) vẫn nằm trong
bundle đầu: `AuthProvider` và mọi `-api.ts` gọi nó đồng bộ. Nhưng **khách chưa đăng nhập không dựng kho** khi mở trang (dựng seed là việc
nặng nhất lúc mở): `restoreSession(null)` chỉ xoá phiên của kho đã dựng (`peekMockDb`), bảng giá công khai đọc `SEED_PLANS` tới khi kho
được dựng, và trang giới thiệu chỉ hỏi danh mục gói khi phần Gói cước hay form liên hệ tới gần khung nhìn (`useNearViewport`). E2E kiểm cả trang giới thiệu thì cuộn hết trang trước (`scrollThrough` ở `e2e/i18n-en.spec.ts`): form liên hệ chỉ hiện sau khi danh mục gói về.

## 10. Khả năng truy cập

- Tương phản chữ tối thiểu 4,5:1. Không dùng chữ mảnh hoặc xám nhạt cho nội dung quan trọng.
- Vùng chạm tối thiểu 44px desktop, **56px trên tablet và điện thoại**.
- Hộp thoại chọn kết quả (tìm nhanh) theo mẫu combobox + listbox (`aria-activedescendant`), con trỏ ở ô nhập; mở bằng phím tắt thì đóng
  xong trả con trỏ về chỗ cũ (LM-099).
- Màn hình dispatcher phải dùng được hoàn toàn bằng bàn phím. Màn 3D có phím tắt: Space phát/dừng, ←/→ lùi/tiến một bước, Home về đầu. Đang chạy giả định: Space dừng / chạy tiếp, ←/→ điểm trước / điểm kế, Home chạy lại từ đầu, Esc thoát. Kéo thả điểm giao làm được bằng bàn phím qua dnd-kit (Space nhấc, mũi tên di chuyển, Space thả).
- Màu điểm giao luôn đi kèm nhãn hoặc số, không bao giờ chỉ dựa vào màu. Trong 3D, chèn nhãn ẩn `sr-only` cho khối màu.
- Chữ tối thiểu 16px trên tablet và điện thoại.
- Mọi màn toàn màn hình (kho, tài xế, 3D) phải có lối thoát nhìn thấy được. Màn kiosk không có nghĩa là không có đường ra.

## 11. Khi dựng lại màn hình từ mockup

Mockup hiện hành là `design/v2.3/screens/` (ảnh `.jpg` là đích, `.html` để đo). Làm theo từng đợt ở
`design/v2.3/README.md`. Trước khi sửa một màn: chụp màn hiện tại bằng Playwright **cùng kích thước khung**, so với ảnh đích và
ghi danh sách lệch vào issue (`design/v2.3/CHANGES.md` mục 5). Sau khi sửa: chụp lại và so lần nữa; lệch có chủ ý ghi vào bảng
cuối mục này. Chữ trong mockup không phải chuẩn — chuẩn là `lib/i18n`; số trong mockup lấy từ seed, lệch thì tin `lib/mock-db`.

1. Xác định trước những component **đã tồn tại** trong repo có thể dùng lại. Không tạo component mới trùng chức năng.
2. Lấy màu và khoảng cách từ token, không đo từ ảnh.
3. Nếu mockup vi phạm luật ở mục 5, **làm theo luật ở mục 5** và nói rõ chỗ đã lệch khỏi mockup.
4. Dữ liệu để mock đặt trong file riêng `*.mock.ts` (xem mục 3 để biết đặt ở đâu), không nhúng vào component.
5. Không viết một file dài quá 250 dòng. Tách sớm — thường tách được ngay ở phần header hoặc từng panel.
   Giới hạn này tính cho file **có logic**: component, hook, module. File chỉ
   chứa dữ liệu phẳng — từ điển `src/lib/i18n/{vi,en}/*.ts`, `*.mock.ts`, fixture — được dài hơn, vì cắt chúng
   ra chỉ thêm chỗ để hai bản dịch lệch nhau. Mỗi nhánh của từ điển vẫn phải có chú thích nói nó phục vụ màn nào.

### Những chỗ đã lệch khỏi bản design gốc, có chủ ý

| Bản design | Đã làm | Vì |
|---|---|---|
| Bóng `0 1px 2px` trên card | Chỉ viền 1px | Mục 5 cấm bóng trên card |
| Nhãn mục viết hoa + giãn chữ | Viết thường | Mục 5 cấm viết hoa toàn bộ |
| Nút "XÁC NHẬN ĐÃ XẾP" xanh lá, viết hoa; "Xác nhận đã xếp", "Kiện này không có ở kho" | Không đưa lại: "Đối chiếu kiện" (nút chính, viết thường) và "Kiện hỏng" (phụ) | Mục 5; mỗi kiện phải đối chiếu (FE-6-05) |
| Nút "Chỉ đường" màu primary trên màn tài xế | Đổi sang secondary | Mỗi màn chỉ một nút primary |
| Chữ 11px và 13px rải rác | Ép về 11px (micro) hoặc 12/14px | Giữ thang chữ ở mục 4 |
| Màn kho không có nút thoát | Thêm nút quay lại 56px | Mục 10: màn toàn màn hình phải có lối ra |
| Ô vị trí 3D ở màn kho là ảnh tĩnh | Three.js xoay được | Công nhân cần nhìn quanh kiện để đặt đúng |
| Thanh trên màn kho: một nút "VI" kính (V2.3 đợt 6) | Hai nút `LanguageSwitch` 56 px, điều khiển đặc | Luật mục 1; kính chưa đo ở thiết bị kho |
| Chú thích 13–14 px ở màn kho | Nâng lên 16 px | Mục 10: chữ tối thiểu 16 px trên tablet |
| Màn kho trống / chờ duyệt lại: ô icon, không linh vật | Giữ Lumo, nằm trong card trắng | Mục "Thương hiệu": tư thế chờ việc của kho |
| Bước Soạn hàng và hộp đối chiếu ba mức không có trong mockup kho | Áp ngôn ngữ V2.3 cho màn hiện có, giữ danh sách phẳng kèm "Báo thiếu" từng dòng | Luồng kho đã đổi sau khi mockup được vẽ |
| Màn Xếp xong có tên tài xế và số điện thoại | Bỏ hai dòng đó; có tuyến, xe (khi chuyến còn ở danh sách kho) và ngày chạy | Màn không có nguồn số điện thoại / tài xế (không bịa số) |
| Màn tài xế: nút "VI" kính, tab đáy, nút tròn "Đã dỡ" từng dòng kiện, "Bắt đầu giao" (V2.3 đợt 6) | Hai nút `LanguageSwitch` 56 px đặc; không tab đáy; dòng kiện chỉ hiện trạng thái, dỡ qua hộp đối chiếu; nút chính "Xuất phát" → "Đã đến điểm n" → "Hoàn tất điểm giao" | Luật mục 1; luồng đã đổi sau khi mockup được vẽ (FE-6-03, FE-6-06) |
| Màn điểm giao tài xế: "Báo sự cố" là nút vuông 48 px cạnh nút chính ở chân màn; "Sự cố trên đường" không có trong mockup | "Báo sự cố" là nút phụ 56 px trong vùng cuộn, chân màn chỉ có nút chính; "Sự cố trên đường" nằm sau nút phụ "Thêm" mở tờ trượt từ đáy (hàng 56 px, giữ quyền và hộp thoại cũ) | Mục 10 (vùng chạm 56 px); mỗi màn một nút chính; không bốn nút phụ xếp chồng giữa màn |
| Chip "đang xếp" / "đang chạy" màu tím (mockup kho, tài xế); chữ 13 px, hộp "Báo sự cố" có dấu sao bắt buộc ở nhãn (màn tài xế) | Thang azure; chữ 16 px; nhãn không kèm dấu sao | Không dùng tím; mục 10; tên truy cập của nhãn giữ nguyên |
| Thẻ chuyến liệt kê điểm cho mọi nhóm | Chỉ nhóm Đang vận chuyển và Xếp xong — chờ xuất phát; số kiện của điểm lấy từ phương án; giờ đến của điểm ở dòng thứ hai dưới tên (dự kiến từ tuyến hoặc vị trí xe, hay giờ đã đến), một dòng nguồn + MOCK RESULT cho cả danh sách | Nhóm khác chưa có việc ở từng điểm; không bịa số; ở 360 px giờ và chip mức hạn không còn chỗ trên dòng tên |
| Tổng kết chuyến: Lumo thay dấu kiểm | Giữ Lumo nhỏ ở đầu thẻ, dấu kiểm ở từng điểm | Mục "Thương hiệu": tư thế xong việc |
| Card đè lên dải trời (mọi màn có `PageHero`, màn Xếp xong, chờ duyệt lại) | Card nằm dưới dải, không đè | Quyết định của chủ sản phẩm: card che tiến trình và tab khi cuộn |
| Đội xe: tab trạng thái trên dải trời; bảng vật cản một dòng 10 cột; nhãn "Chưa dùng trong tính toán" ở Trục xe | Giữ ô số làm công tắc lọc; bảng vật cản hai dòng; bỏ nhãn | Quyết định của chủ sản phẩm; trục xe đã dùng để tính tải trục |
| Ma trận quyền 13 quyền × 5 vai trò | 37 quyền × 8 vai trò | Ma trận thật của sản phẩm |
| Nhật ký nhóm theo ngày, có đường thời gian | Giữ bảng có sắp xếp, phân trang | Quyết định của chủ sản phẩm |
| Màn lỗi dùng ô icon và khối "Chi tiết kỹ thuật" | Lumo; không hiện chi tiết kỹ thuật | Mục "Thương hiệu"; không lộ stack cho người dùng cuối |
| Đăng nhập V2.3: card giữa nền trời, hình bên phải kèm ba ý giới thiệu | Mẫu "sân kho": form trái, video kho dựng 3D tràn phải, không chữ trên cảnh | Quyết định của chủ sản phẩm (12/2026): cảnh phải như thật, có chuyển động, bỏ chữ dưới hình |
| Mẫu đăng ký "sân kho": "Trả theo năm, bớt 15 %", mã OTP sống 5 phút, "Không giới hạn credit" | Giá năm = 12 tháng, không nói hạn mã, credit theo danh mục gói | Không bịa số: máy chủ không giảm giá năm, mã sống 10 phút |
| Ảnh đại diện tròn ở thẻ Hồ sơ | Ô vuông bo góc | Luật ảnh đại diện trong nội dung |

## 12. Tối ưu token và context

- Dùng trạng thái code hiện tại làm nguồn chuẩn cho task tiếp theo. Không đọc lại toàn repo hoặc file đã audit nếu chúng không thay đổi.
- Ưu tiên `git diff`, tìm symbol và import/reference; chỉ mở đúng phần liên quan. Tận dụng findings và kết quả kiểm tra đã có.
- Nếu cần research song song, chỉ dùng tối đa 1–2 subagent với scope hẹp, không giao đọc trùng code. Subagent trả findings ngắn, không viết essay hoặc paste code dài.
- Làm song song **nhiều issue** thì mỗi issue một git worktree riêng, chỉ giao issue không sửa chung file và đã đủ phụ thuộc. Agent không sửa `docs/progress.md`; người điều phối gộp nhánh và cập nhật tiến độ sau khi kiểm tra lại lint/build/test trên nhánh gộp.
- Không refactor ngoài scope, không over-engineer; chỉ thêm abstraction/dependency khi có nhu cầu đã chứng minh.
- Khi giải pháp đơn giản đạt acceptance criteria và performance target, dừng khám phá phương án khác.
- Chạy full `pnpm lint`, `pnpm build` và `pnpm test` để xác nhận cuối task (thêm `pnpm test:e2e` khi task đụng UI); không lặp lại sau từng thay đổi nhỏ nếu chưa có lỗi hoặc rủi ro mới cần kiểm tra.
- Mỗi task xong: ghi kết quả vào file issue tương ứng và thêm một mục nhật ký có ngày vào `docs/progress.md`.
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
- Không gộp nhánh chưa từng qua CI. Chạy `pnpm lint && pnpm build && pnpm test` trên chính nhánh đó trước, kể cả khi
  đó là code của người khác.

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

### Viết lại lịch sử — chỉ khi thật cần, theo đúng thứ tự

1. `git bundle create <file> --all` để sao lưu toàn bộ ref.
2. Viết lại trên **bản sao**, không làm trên repo đang có việc chưa commit.
3. So `git rev-parse <nhánh>^{tree}` trước và sau: phải **trùng khít** — chỉ thông điệp được đổi, nội dung thì không.
4. Push, rồi đồng bộ repo đang làm việc bằng cách dời ref (giữ nguyên phần chưa commit).
5. Báo mọi người clone lại; ai push từ bản cũ là lịch sử cũ quay về.
