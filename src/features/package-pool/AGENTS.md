# Luật: kho kiện, loại kiện, nhãn QR (`src/features/package-pool/`)

Đọc khi sửa code trong `src/features/package-pool/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 9 · Kho kiện, yêu cầu giao, loại hàng

**Quy tắc xếp chồng nhập vào** (kho mẫu và máy chủ như nhau): form kiện của chuyến, form loại kiện và file nhập chỉ có công tắc **Hàng dễ vỡ** (không đặt gì
lên trên) và ô **Tải trên tối đa** (kg; để trống là không giới hạn, 0 là không đặt gì lên trên) — không ô mức dễ vỡ, xếp chồng, nhóm kiện, độ ưu tiên
hay bắt buộc xếp. Ba trường của Spec (`fragilityLevel`, `stackable`, `maxTopLoadKg`) đổi qua lại ở **một chỗ** `domain/cargo/stacking-rule.ts`
(`isFragile`, `stackingOf`, `topLoadOf`; không giới hạn ghi thành `UNLIMITED_TOP_LOAD_KG`). `priority` và `mustLoad` vẫn là trường của Spec: chỉ yêu cầu
giao ghi (`REQUIREMENT_CARGO_PRIORITY`), bộ xếp mẫu dùng để chọn kiện trước, không chặn chạy hay duyệt.

**Màn Kho kiện** (`features/package-pool`, FE-3b-03, FE-3b-02): tạo kiện, nhập file, gỡ cờ làm mới `['package-pool']`, `['package-types']`, `['requirements']`.
Bảng (`PackagesPage` + `PackagesTable`, hàm thuần `packages-list.ts`): mới nhất trước; tab trạng thái `trang-thai` và ba bộ lọc `loai-hang`,
`co`, `gan` (đã / chưa vào yêu cầu giao hay chuyến) là slug trên URL; bấm dòng mở `PackageDetailPanel` (mã QR, cờ, lịch sử), panel mở thì bảng bỏ
bốn cột đã có trong panel. Cột kiện của Kho kiện và Loại kiện có hình thùng theo tỉ lệ dài, rộng, cao thật (`PackageGlyph`, SVG đẳng cự,
`aria-hidden`; màu theo loại hàng như chip: hàng lạnh xanh lam, hàng nguy hiểm đỏ, còn lại cyan); thiếu kích thước thì chừa chỗ trống. **Lịch sử kiện** là `Package.history` do kho ghi ở đúng chỗ đổi kiện (tạo, `movePackage`, gắn / gỡ cờ) — màn không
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
chủ chỉ cho điều phối viên gỡ cờ. "Quét mã QR" là nút chính của màn. Chưa tra gì thì có ảnh góc kho (`PackageLookupIdle`; từ 1.280 px ảnh ở cột phải). Màn nằm trong khung ứng dụng; nhân viên kho (`warehouse.operate`) được nút, ô nhập
56 px, chữ từ 16 px và nút "Về màn kho" trên dải trời.
