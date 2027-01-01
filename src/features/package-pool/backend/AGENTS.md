# Luật: kho kiện bản máy chủ (`src/features/package-pool/backend/`)

Đọc khi sửa code trong `src/features/package-pool/backend/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 9 · Nối backend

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
