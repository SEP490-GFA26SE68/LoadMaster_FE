# Luật: đội xe (`src/features/fleet/`)

Đọc khi sửa code trong `src/features/fleet/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 5 · V2.3 đợt 7 — đội xe, quản trị, đăng nhập, hồ sơ, màn lỗi

- **Đội xe**: dòng dưới tiêu đề là số đếm từ danh sách xe (`FleetHeroSummary`). Cột tên của Đội xe và Loại xe (cả hai nguồn) có hình
  xe nhìn ngang (`fleet/side-view`: `side-view.ts` thuần, dùng `truckLayout` của khung 3D nên bánh, cabin, chiều cao sàn theo đúng hạng xe và kiểu
  thân; `VehicleSideView`, `aria-hidden`); loại xe qua `type-side-view.ts`, chưa có số của loại xe thì chừa chỗ trống (`VehicleSideViewSlot`). Cột
  lòng thùng vẽ hình nhìn từ trên bằng SVG, cùng tỉ lệ cho
  mọi dòng (`vehicle-top-view.ts`; vật cản xám, cạnh cửa sau cyan) kèm thể tích m³. Cột trạng thái ghi mã chuyến kèm pha của chuyến
  (`fetchVehicleStates` đọc thêm `listTrips` khi có xe đang chạy) hoặc "Từ ngày · ghi chú bảo dưỡng". Bảng máy chủ có cùng cột lòng thùng, số
  lấy từ loại xe (`FleetTypesContext`); trang một xe của máy chủ là `PageHero` + khung 3D và `VehiclePreviewReadout` cạnh nhau (`VehicleModelCard`). Bốn `KpiTile` vẫn là công tắc lọc.
- **Form xe**: `PageHero` (crumbs, chip trạng thái ở `badge`, nút Lưu là nút chính duy nhất), một thẻ ba phần đánh số (`VehicleFormSection`),
  thẻ xem trước 3D nền tối đặc, tóm tắt lỗi đánh số; bảng vật cản giữ hai dòng mỗi vật cản và gọi vật cản bằng số thứ tự
  (mã `OBS-…` không hiện ở form). Ô số viết theo nhóm nghìn (`NumberField`, ô chữ `inputMode="decimal"`). Loại xe gắn ở ô "Loại xe" của form
  (`vehicleTypes.edit`), không ở trang Loại xe. Lưu mờ kèm lý do khi chưa đổi gì; Xoá nằm trong menu "Thao tác". Mọi ô bắt buộc có dấu `*` (`aria-hidden`):
  test tìm ô bằng role + `name`, không bằng `getByLabel` khớp cả chuỗi.

## Mục 7 · Operations và scene dùng chung

- Xem trước 3D ở form xe (LM-042): `fleet/VehiclePreview.tsx` lo `useWatch` + debounce 250 ms + `previewVehicle` (chỉ phần hình học hợp lệ, không thì giữ hình cũ), rồi lazy-load `viewer3d/VehiclePreviewViewer`: `SceneCanvas` không kiện với `specView` — tier `balanced` cố định ở DPR màn hình (tối đa 2×; `?debug&quality=` khoá tier khác), có cabin, bánh, khung gầm, thùng sáng hơn (`sceneMaterials(lift)`) và không có nhãn "Cửa sau / Hướng dỡ". **Mọi số có hình đều vẽ đúng số đang nhập**: vách sau có ô cửa đúng rộng × cao (`doorOpening`: trụ cửa và phần vách trên cửa, cánh cửa bản lề ở mép ô), đường kích thước dài · rộng · cao, viền ô cửa và vị trí từng trục đã khai đo từ vách trước (`VehicleSpecMarks` — mọi đoạn thẳng trong **một** `Line`, một draw call; hình học thuần ở `scene/vehicle-spec-marks.ts`), bánh xe vẽ tại `positionXCm` của trục đã khai (`previewVehicle` đưa trục vào hình; chưa khai trục thì bánh là minh hoạ và bảng số nói rõ). Nhãn là DOM neo vào đường; góc nhìn cố định ẩn nhãn nằm dọc tia nhìn (`HIDDEN_SPEC_LABELS`), tự xoay thì hiện lại; đang làm nổi một vật cản thì chỉ còn nhãn của vật cản (`ObstacleCallout`). Dưới hình là bảng số DOM `fleet/VehiclePreviewReadout` (lòng thùng + m³, cửa + kiện lọt tối đa theo khoảng hở, tải trọng, số vật cản, trục) — tải trọng và khoảng hở không có hình nên chỉ có ở đây (`previewFacts`). Bốn góc nhìn (Góc chéo · Bên hông · Cửa sau · Trên) là thanh kính tối (`GlassSegmented`) nổi ở mép trên **trong** khung hình (lớp phủ `pointer-events-none`, chỉ nhóm nút nhận bấm; khung hẹp là lưới hai cột; 44 px, 56 px trên máy cảm ứng), nên khung của nơi gọi phải `relative`; bấm lại góc đang chọn canh lại khung (`fitRequest`). Camera chừa đúng phần thanh chiếm (`useTopBarInsets` đo → `frameInsets` của `SceneCanvas`), nên xe và nhãn kích thước nằm dưới thanh. Camera canh theo các điểm hình thật sự chạm tới và dời tâm nhìn cho hình nằm giữa phần khung còn trống (`specFramePoints` + `fitInsetFrame` ở `scene/frame-fit.ts`, thuần) — chỉ phụ thuộc kích thước lòng thùng, nên camera chỉ canh lại qua `frameVehicle` khi kích thước đó đổi; kho, tài xế vẫn canh theo hộp bao quanh tâm thùng (Planner: mục "Khung nhìn của Planner"). Làm nổi vật cản từ ngoài canvas đi qua `highlightedObstacleId`/`onObstacleSelect` của `SceneCanvas`: `setColorAt` màu `--highlight`, không thêm draw call. Không có `WebGLRenderingContext` (jsdom) thì chỉ vẽ phác thảo SVG, không tải chunk 3D.
