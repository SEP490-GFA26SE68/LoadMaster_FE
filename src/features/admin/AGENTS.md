# Luật: người dùng, nhật ký, ma trận quyền (`src/features/admin/`)

Đọc khi sửa code trong `src/features/admin/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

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

## Mục 5 · V2.3 đợt 7 — đội xe, quản trị, đăng nhập, hồ sơ, màn lỗi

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

## Mục 9 · Nối backend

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
  Từ 1.024 px form ở trái, `CompanySign` ở phải (hẹp hơn thì trên form): ảnh `kho.webp` với tấm biển mang tên công ty **đã lưu**.
