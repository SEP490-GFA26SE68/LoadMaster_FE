# Luật: đội xe bản máy chủ (`src/features/fleet/backend/`)

Đọc khi sửa code trong `src/features/fleet/backend/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 9 · Nối backend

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
