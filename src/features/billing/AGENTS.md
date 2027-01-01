# Luật: gói cước, credit, thanh toán (`src/features/billing/`)

Đọc khi sửa code trong `src/features/billing/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **Khoá theo gói cước** (chỉ khi đăng nhập bằng máy chủ; quyết định tạm của chủ sản phẩm 15/11/2026, sẽ xem lại): công ty **không có gói đang
  hiệu lực** — chưa từng có gói, gói `EXPIRED`, hoặc gói đã quá `expiresAt` — thì máy chủ (`FlaggedUserEnforcementFilter`) trả 403
  `SUBSCRIPTION_EXPIRED` cho mọi API nghiệp vụ của người công ty đó, và `GET /api/users/me` trả `subscriptionExpired: true`. App
  (`AppShell`): quản lý công ty, điều phối viên, nhân viên kho, tài xế chỉ thấy màn khoá `TrialExpiredLockedView` (một nút Đăng xuất); quản trị
  công ty chỉ còn `/goi-cuoc` và `/thanh-toan/**` (thanh điều hướng còn đúng mục "Gói và credit" và nút "Yêu cầu hỗ trợ") để gia hạn hoặc đăng
  ký gói. Ba vai trò nền tảng không bị khoá. App di động khoá tài xế, nhân viên kho theo cùng cờ. Kho mẫu **không** khoá (D-94 còn ở kho mẫu,
  mục 9 "Gói cước, credit, thanh toán") — đổi kho mẫu theo khi chủ sản phẩm chốt luật.

## Mục 9 · Nối backend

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

## Mục 9 · Dữ liệu dùng chung và tối ưu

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
- **Gói cước và credit của công ty `/goi-cuoc`** (FE-8-03, FE-8-04; `features/billing`, `billing.manage`, mục "Gói và credit" của quản trị công ty): thẻ
  Gói hiện tại (không nhãn giá tạm: nhãn đó chỉ ở thẻ "Chọn gói", lúc công ty quyết mua; nút phụ "Huỷ gói" — `CancelPlan` — chỉ khi gói đang hiệu
  lực, còn tự gia hạn và không phải dùng thử: hộp xác nhận nói gói và credit còn dùng tới hết kỳ, không tự gia hạn, không hoàn phí như Điều khoản
  sử dụng; đã huỷ thì thay nút bằng một dòng "Đã huỷ gia hạn, dùng được tới …"), Số dư (`BalanceCard`: "3.200 / 10.000 credit của kỳ" cạnh
  thùng xe `PlanTruck` chứa phần credit còn lại của kỳ — cùng hình với Bảng giá, không thanh tiến độ —; từ ngưỡng `TopUpTerms.lowThreshold` trở
  xuống có chip "Sắp hết credit"; nạp quá mức của kỳ thì thùng đầy có kiện tràn kèm một dòng nói dư bao nhiêu; gói không giới hạn ghi "Không giới
  hạn" với thùng đầy, gói đã hết hạn chỉ có số). Đầu thẻ Gói hiện tại mang màu theo hạng của gói, gói đã hết hạn thì xám. Rồi "Chọn gói" **chỉ khi chưa có gói hoặc gói đã hết hạn**, Lịch sử hai tab (`?lich-su=thanh-toan`, vắng là
  credit: `CreditLedgerTable`, `PaymentsTable`; sổ credit không có cột tham chiếu — mã giao dịch / lần chạy ở `title` của dòng —, mỗi loại giao dịch một icon, số cộng xanh lá đậm kèm dấu cộng, mã chuyến là chữ, cột
  Ghi chú chỉ có khi có dòng mang ghi chú; thanh toán còn chờ có nút Trả; phân trang bằng `useListUrlState`). **Một nút chính của màn: "Nạp
  credit"** → `TopUpDialog` (gói 50 hoặc 500, 1.000 đ mỗi credit, `format.currency`). Đăng ký và nạp chỉ tạo thanh toán `PENDING` rồi mở
  `paymentPath(mã thanh toán)`; thanh toán gia hạn (hoặc đăng ký dở) đang chờ có banner kèm nút Trả. Khoá Query `['billing', …]`, `staleTime: 0`; mọi
  lần ghi làm mới `['billing']` và `['notifications']`. **Trang thanh toán giả lập `/thanh-toan/gia-lap?giao-dich=<mã thanh toán>`** (cùng quyền
  `billing.manage`): trung tính — không tên, logo hay màu của cổng thanh toán nào —, nói rõ đây là giả lập, hiện số tiền, nội dung, mã giao dịch và ba
  nút Huỷ · Thất bại · Thành công (chính). Trang **không tự chặn gì thêm** cho "đúng một lần": việc đó do `settlePayment` của kho (trả nguyên kết quả
  cũ khi giao dịch đã xử lý); không vẽ nút khi giao dịch không còn `PENDING`. Xong thì về `/goi-cuoc` kèm toast nói đúng điều kho trả về (theo trạng
  thái cuối, không theo nút đã bấm); mã không có hoặc của công ty khác là màn "Không tìm thấy giao dịch". Nối backend thì trang này chuyển về
  `/goi-cuoc`; thanh toán đi qua `/thanh-toan/ket-qua` (mục 9 "Nối backend").
