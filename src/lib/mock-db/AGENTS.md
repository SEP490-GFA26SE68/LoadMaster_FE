# Luật: kho mẫu (`src/lib/mock-db/`)

Đọc khi sửa code trong `src/lib/mock-db/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.
Xem thêm — vị trí xe, sự cố, đổi thứ tự điểm: `src/features/monitoring/`; credit và gói: `src/features/billing/`; bộ tối ưu mẫu: `src/services/optimization/`.

## Mục 1 · Tài khoản, công ty, phạm vi

- **Seed:** hai công ty logistics, 20 tài khoản, mỗi công ty đủ năm vai trò công ty. Nhân viên seed thuộc `LOG-001` (Long Bình); năm tài
  khoản `@phuongnam.vn` thuộc `LOG-002` (Phương Nam; `viet.lam@phuongnam.vn`, `US-0015`, là nhân viên kho). Dữ liệu vận hành có từ trước
  thuộc Long Bình; Phương Nam có bộ nhỏ riêng ở `seed-phuong-nam.ts` (`TRIP-PN-001` đã duyệt, gán `taixe@phuongnam.vn`; `TRIP-PN-002` nháp). Mã của
  Phương Nam và tài khoản seed thêm ở FE-0-03 mang `PN` / `NT` / `LB` (`TRIP-PN-…`, `VEHICLE-PN-…`, `REV-PN-…`, `US-NT-…`, `US-LB-…`, `US-PN-…`)
  nên `nextId` không tính: mã kế tiếp ghi trong test giữ nguyên (ví dụ `US-0016`).

## Mục 3 · Cấu trúc thư mục

```
    mock-db/            kho in-memory (LM-026). Quy ước tên: `<x>-model.ts` kiểu + hằng số + luật thuần, `db-<x>.ts` hàm kho (mọi hàm
                        đọc/ghi qua `ctx.scope`), `db-api-<x>.ts` hàm công khai, `seed-<x>.ts` dữ liệu mẫu. Đáng biết: `tenancy.ts` (cách ly theo
                        công ty của phiên; `tenancy.test.ts` liệt kê mọi hàm công khai), `session-role.ts` (người đăng nhập và kiểm vai trò),
                        `db-revisions.ts` + `revisions.ts` (revision bất biến, Duyệt, lần chạy tối ưu), `seed-phuong-nam.ts`, `seed-shift.ts`, `clock.ts` (đồng hồ mô phỏng), `tab-sync.ts` + `tab-sync-tables.ts` (đồng bộ
                        kho giữa các tab cùng trình duyệt; `app-db.ts` nối nó vào kho của app), `trip-stops.ts` (điểm giao tự sinh, thuần),
                        `trip-route.ts` (tuyến của chuyến), `trip-report.ts` (báo cáo chuyến, thuần), `verify-model.ts` (đối chiếu kiện ba
                        mức), `source-types.ts` + `db-api-review1.ts` (kiểu và hàm của loại kiện, loại xe, lần chạy, nhãn QR)
```

## Mục 9 · Lớp dữ liệu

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
- Test và E2E đưa chuyến qua các bước bằng `src/test/trip-flow.ts` (`stageAll`, `loadAll`, `loadTrip`, `unloadStop`) — E2E gọi qua
  `e2e/operations-helpers.ts`. Seed: mọi chuyến đã ở kho đều soạn đủ và mọi kiện đều đối chiếu bằng quét; điểm đã tới có `arrivedAt`.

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
- Kết quả là **revision bất biến** theo `jobId`. Duyệt tạo revision approved mới; sửa xe/kiện sau khi tối ưu làm revision lỗi thời và chặn Duyệt.
  Kho và tài xế chỉ đọc revision đã duyệt.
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
