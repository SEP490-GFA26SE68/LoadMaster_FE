# Luật: bản đồ, ô chọn toạ độ (`src/components/map/`)

Đọc khi sửa code trong `src/components/map/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 7 · Ảnh xem trước tĩnh dùng SVG, không dùng Three.js

Bản đồ địa lý (FE-4b-07): `components/map/RouteMap` vẽ kho, điểm giao (màu điểm giao kèm
số), đường tuyến và vị trí xe bằng MapLibre GL. Cùng lối với khung 3D: không có WebGL (jsdom) thì chính `RouteMap` vẽ sơ đồ SVG từ cùng
dữ liệu và không tải chunk bản đồ; hình luôn `aria-hidden`, nội dung tương đương là danh sách điểm `sr-only`. Mốc là phần tử DOM của React,
không dùng sprite hay font của style nền. Khung bản đồ hẹp hơn 512 px thì mốc điểm giao 32 px, số trên mốc 16 px; nhãn xe sát mép khung thì tự
dời vào trong, sát mép dưới thì lật lên trên mốc (`tagPlacement`, `placeVehicleTag` ở `vehicle-tag.ts`); sơ đồ SVG vẽ theo đúng số px của khung
và không đặt mốc nào dưới nút "Phóng lớn bản đồ". Chi tiết chuyến (FE-4b-09) đặt `RouteMap`
cạnh danh sách điểm giao (`trips/RouteDiagram.tsx`: kéo đổi thứ tự, lọc bảng kiện) từ 1.024 px, cao theo danh sách, hẹp hơn thì ngay dưới, trong cùng card: kho rồi các điểm
**có toạ độ** theo thứ tự đi; điểm chưa có toạ độ không có trên bản đồ. Đường của tuyến: chuyến của máy chủ vẽ theo
polyline của tuyến đã lưu (`GET /api/trips/{id}/route-plans/active`, `route-plan-api.ts`), chưa có tuyến (`ROUTE_PLAN_NOT_FOUND`) hay chuyến
của kho mẫu thì nối thẳng kho → điểm giao; đọc tuyến lỗi thì màn nói ra. **Không gọi dịch vụ chỉ đường công khai nào** (toạ độ của khách
chỉ đi tới máy chủ của mình qua `api-client`).

## Mục 9 · Kho kiện, yêu cầu giao, loại hàng

**Ô chọn toạ độ** `CoordinatePicker` (`@/components/map`, FE-4b-03, D-72) dùng chung cho yêu cầu giao, điểm giao thêm tay, kho xuất phát: giá trị
là **chữ** của hai ô vĩ độ / kinh độ (`CoordinateText`), đổi thành số bằng `parseCoordinates` (thuần, trả mã lỗi theo ô; nhận dấu chấm lẫn dấu
phẩy); form giữ một trường `{ lat, lng }` qua `Controller` và chặn lưu bằng cùng hàm đó, câu lỗi của từng ô do ô chọn toạ độ tự hiện (sau khi
con trỏ rời nhóm ô, hoặc `showErrors` khi form đã bấm lưu). Ba lối nhập: danh sách **địa danh mẫu** (`SEED_PLACES` ở `seed-places.ts`, **toạ độ
gần đúng ở mức khu vực**; tìm bỏ dấu `searchPlaces`, combobox + listbox), gõ tay, và bấm lên bản đồ (`CoordinatePickerMap`, chunk lười) **chỉ
khi có `VITE_GOONG_MAPTILES_KEY` và WebGL**. Tìm địa chỉ đi qua `places-api.ts`: kho mẫu tìm trong địa danh mẫu; đăng nhập bằng máy chủ thì `GET /api/places/autocomplete` · `/detail`
(máy chủ gọi Goong, trình duyệt không), cho điều phối viên, quản lý công ty, tài xế, quản trị công ty và quản trị hệ thống — vai trò khác
không có ô tìm (`addressSearchAvailable`), gõ toạ độ.
