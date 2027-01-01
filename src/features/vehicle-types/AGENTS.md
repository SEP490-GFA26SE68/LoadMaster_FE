# Luật: loại xe (`src/features/vehicle-types/`)

Đọc khi sửa code trong `src/features/vehicle-types/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 9 · Kho kiện, yêu cầu giao, loại hàng

**Giới hạn theo loại xe và loại kiện** (FE-5b-01, D-78, D-79). Loại xe (`VehicleType`) có `frontAxleLimitKg?`, `rearAxleLimitKg?` (để trống là
chưa khai) và `maxCogOffsetRatio` (mặc định 0,15, trong (0, 0,5]; form `/doi-xe/loai-xe` nhập bằng %, `vehicle-type-form.ts`). `VehicleConfig`
có ba trường cùng tên, **ngoài type Spec** (khai ở `spec-contract.test.ts`): kho lưu xe không kèm giới hạn và **ghép giới hạn của loại xe đang
gắn lúc đọc** (`listVehicles`, `getVehicle` → `withTypeLimits`, `vehicle-limits.ts`), nên request tối ưu và revision chụp đúng giới hạn lúc
chạy; xe chưa gắn loại không có trường nào — tải trục so với `axles[].maxLoadKg`, trọng tâm dùng `DEFAULT_MAX_COG_OFFSET_RATIO`. Sửa giới hạn
của loại, hoặc gắn / gỡ loại làm **giới hạn hiệu lực** của xe đổi (`sameLimits`), làm phương án của chuyến đang lập kế hoạch với xe đó lỗi thời,
như khi sửa xe. **Kiểu thân xe** `VehicleType.bodyStyle?` (`VEHICLE_BODY_STYLES` ở `types/vehicle-body-style.ts`: bốn kiểu van và bốn kiểu xe tải — form chỉ liệt kê
kiểu khung 3D đang vẽ được; nhãn `common.vehicleBodyStyles`) **chỉ đổi hình xe** (khung 3D và hình nhìn ngang ở danh sách): kho kiểm giá trị (`VEHICLE_TYPE_INVALID`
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
