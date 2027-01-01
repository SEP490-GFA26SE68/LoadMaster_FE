# Luật: thẻ xe ở Planner (`src/features/viewer3d/vehicle/`)

Đọc khi sửa code trong `src/features/viewer3d/vehicle/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 7 · Operations và scene dùng chung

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
