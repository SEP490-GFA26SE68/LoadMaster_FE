# Luật: màn kho (`src/features/warehouse/`)

Đọc khi sửa code trong `src/features/warehouse/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.
Xem thêm — luật soạn → xếp → giao, đối chiếu kiện: `src/lib/mock-db/`.

## Mục 7 · Foundation engine

- **Kho** (`/kho`, LM-086, FE-6-01 → FE-6-05): danh sách chuyến chia **nhóm theo trạng thái và dòng phụ** (`WAREHOUSE_STAGES`): Đang xếp hàng (tiến
  độ) · Chờ soạn (Đã lập kế hoạch, bản duyệt còn hiệu lực) · Xếp xong — chờ xuất phát (kho không ghi số seal: bỏ theo quyết định của chủ sản phẩm 19/11/2026) · Chờ điều
  phối tối ưu lại (bản duyệt lỗi thời, không có nút); nút chính của màn là chuyến đang xếp dở, không thì chuyến chờ soạn sớm nhất.
  Tiêu đề nhóm đã nói trạng thái nên thẻ chuyến không có `StatusBadge`; chip chỉ cho thiếu kiện và xác nhận tay chờ duyệt, tiến độ là thanh kèm "x / y".
  `/kho?chuyen=<mã>` là phiên của chuyến theo bản duyệt chốt lúc `startLoading` — bước Soạn hàng rồi bước Xếp, tiến độ ghi vào kho qua các hàm
  đối chiếu (mục 9), mở lại tiếp tục ở kiện chưa ghi đầu tiên; bản duyệt lỗi thời **không** vào phiên (chờ điều phối duyệt lại). Scene cm đưa cho
  `PositionViewer`; kiện hỏng bị bỏ lại kho (`leftOutIds`) vẽ như kiện đã gỡ (`unloadedIds` của `deriveSceneSemantics`), như khung 3D tài xế.

## Mục 9 · Nối backend

- **Kho** (`warehouse`; `warehouse-backend-api.ts`, DTO ở `warehouse-dto.ts`, `WAREHOUSE_CAPABILITIES` ở `warehouse-server-api.ts`): `/kho` là
  `ServerWarehouseTripsPage` — `GET /api/warehouse/tasks` trả chuyến chờ xếp và chuyến Đang xếp hàng kèm phiên (`executionId`,
  `executionStatus`, `tripName`, `stagedPackages`, `loadedPackages` — thẻ đang xếp có thanh "Đã soạn" rồi "Đã xếp" n / tổng, `null` hay vắng ở máy chủ cũ thì
  không vẽ; web và app di động gửi `includeAwaitingReplan=true` nên có thêm nhóm "Chờ điều phối tối ưu lại" — chuyến quay về lập kế hoạch vì
  thiếu / hỏng, `awaitingReplan` + `replanReason`, không nút; lượt gọi không gửi thì danh sách như cũ; phiên cũ của chuyến đã dừng, duyệt
  phương án mới thì bắt đầu phiên mới) — và `ServerLoadingSession`: "Bắt đầu soạn hàng" `POST /api/warehouse/tasks/{tripId}/start` gửi `{ staging: true }` (bước soạn
  là tuỳ chọn ở máy chủ, web và app di động đều gửi: lượt gọi không gửi thì phiên không có bước soạn — `stagingRequired` vắng là đã soạn đủ), mở lại phiên ở bất kỳ thiết
  bị nào `GET /api/warehouse/tasks/{tripId}` (cùng dạng; phiên đọc từ máy chủ, không giữ ở tab; mở thẳng `/kho?chuyen=` của chuyến chưa có phiên thì danh sách việc của kho nói vì sao và không gọi lượt đọc này — `ServerSessionNotOpen`, chuyến chờ xếp bắt đầu được ngay ở đó). Phiên có lòng thùng và từng kiện (kích thước,
  vị trí, mã QR, mã kiện, điểm giao, trạng thái, đã soạn, báo thiếu, xác nhận tay) và số xác nhận tay chờ. **Soạn hàng**
  (`ServerStagingStep`, như `StagingStepPage`): đối chiếu không cần thứ tự `POST …/tasks/{tripId}/staging/packages/{packageId}/confirm` (quét lại
  là `alreadyStaged`, không ghi), xác nhận tay `…/manual` (chỉ tính là đã soạn khi điều phối viên duyệt; còn chờ thì dòng ghi "chờ duyệt" và bước soạn chưa xong, bị từ
  chối thì về chưa soạn), "Báo thiếu" `…/shortage`; soạn đủ thì màn tự sang bước xếp (`STAGING_INCOMPLETE`).
  Cả hai nguồn dùng chung `StagingList`: danh sách phẳng, mỗi điểm giao một dòng đầu mục, "Báo thiếu" là nút icon 56 px có tên kèm mã kiện.
  Step 6 regression: Driver useMyTripsQuery đọc GET mỗi 10s chỉ khi backend-mode còn preparing, foreground,
  tối đa 20 phút/lần mở; lỗi/hết preparing thì dừng. Nút làm mới GET có cả khi danh sách rỗng.
  loadingCompleted luôn từ server, start bị từ chối không navigate thành công; IN_TRANSIT/DELIVERED giữ nguyên nhóm.
  **Warehouse 3D Loading Guide**: `/kho?chuyen=<id>&xem=3d` → ServerApprovedPlanPage, preview đọc
  GET /api/warehouse/tasks/{tripId}/plan, không start/confirm/complete khi chỉ xem. Mọi thẻ chuyến không stale có link mở 3D. Chọn kiện là inspection,
  không phải tiến độ; PositionViewer preview không ẩn kiện phía sau theo selected step. Kết quả/kiện cần xếp lấy riêng từ backend.
  Position Guide dùng minimum-corner XYZ và packed dimensions theo cm; sáu mặt = x, L-(x+l), y, W-(y+w), z, H-(z+h).
  Màn hiện ngay ba số cần đặt (cách vách trước, cách vách trái, cao so với sàn — `PlacementPosition`, dùng chung với thẻ kiện cần xếp) và hình hướng đặt;
  toạ độ, trục và ba khoảng còn lại nằm trong phần gập "Chi tiết kỹ thuật". Danh sách kiện phân trang (`ServerPlanPackageList`), có nút lọc "Chưa xếp".
  Không clamp số âm; thiếu/sai geometry hoặc rotation 0–5 thì cảnh báo, không bịa số đo/hướng nhãn. Giữ đúng 3=WHL, 4=HLW.
  Scene giữ loadPlanId thật và obstacles thật; thiếu metadata cần thiết thì không dựng scene thay thế. Poll GET 10s khi foreground,
  tối đa 20 phút/lần mở, có nút làm mới. Plan đổi thì bỏ selection cũ và thông báo; stale/lỗi refresh ẩn scene cache.
  Step 5: IN_PROGRESS + soạn đủ + không manual pending mới mở PackageVerify CODE cho next required từ server,
  không dùng kiện đang inspect làm target. Trước POST GET lại approved plan; đổi plan/execution/geometry thì hủy form và yêu cầu xem lại.
  Tái sử dụng confirm mutation/adapter Step 3 POST→GET, không queue/auto-retry CODE. Timeout/conflict chỉ GET đối soát;
  GET lỗi thì khóa ghi cho tới đối soát thành công. NOT_STARTED không start tự động, dẫn về danh sách bắt đầu phiên.
  COMPLETED chỉ đọc và chờ tài xế; staging/QR/manual/deviation/damaged/complete vẫn ở phiên hiện có, không nhân đôi workflow.
  Trạng thái phiên xếp chỉ hiện ở thanh trên của màn 3D; chữ trên màn không nêu mã phương án, mã phiên, rotation hay nhịp làm mới.
  **Xếp**: CODE chỉ đối chiếu Package Code; QR đối chiếu QR/mã vạch. FE gửi nguyên mã đã nhập và phương thức,
  backend kiểm lại nhãn của đúng kiện; không dùng packageId/placementId làm bằng chứng. Confirm gửi `{ tripId, method, code }` vào
  `POST /api/warehouse/placements/{id}/confirm`, xác nhận tay `…/manual`, ghi sai lệch vị trí `…/deviation` (cm nguyên + lý do), "Kiện hỏng"
  **Xếp**: đối chiếu bằng quét QR hoặc gõ mã (mã QR, mã vạch, mã kiện — tab kiểm vì máy chủ không kiểm) rồi
  `POST /api/warehouse/placements/{id}/confirm` (`{ method: QR | CODE }`, như bước soạn), xác nhận tay `…/manual`, ghi sai lệch vị trí `…/deviation` (cm nguyên + lý do), "Kiện hỏng"
  `…/damaged` (không kiện nào tựa lên thì bỏ lại kho — trạng thái `DAMAGED` —, có thì chuyến về Đã lập kế hoạch; số kiện tựa lên trên hộp
  thoại đếm như máy chủ, `restingCount`), xong thì `POST /api/warehouse/tasks/{tripId}/complete` (`INCOMPLETE_LOADING`; còn xác nhận tay chờ:
  nút mờ kèm lý do, máy chủ `LOADING_MANUAL_CONFIRM_PENDING`); xếp xong là màn `ServerLoadingFinished`, nút
  về danh sách là nút chính duy nhất — app không gọi `POST …/tasks/{tripId}/seal` của máy chủ nữa.
  Staging gửi `{ method, code }`; deviation có `tripId` trong body, manual/damaged có query `tripId`.
  Mọi POST thành công đều GET lại phiên; khi lỗi/timeout/conflict, query đang mở GET lại trạng thái thật và giữ lỗi, không xác nhận cục bộ.
  Backend chỉ ghi trên approved plan hiện hành không stale, Trip LOADING và execution IN_PROGRESS; complete kiểm soạn đủ, còn kiện hợp lệ
  và không manual pending, giữ Trip LOADING cho Driver xuất phát. Đọc/chọn kiện 3D không gửi confirm. Điều phối viên quyết báo thiếu ở thẻ "Kiện kho báo thiếu" của Chi tiết chuyến máy chủ (`MissingPackagesCard server`,
  `shortage-backend-api.ts`: `GET /api/trips/{id}/staging-shortages`, `POST …/{shortageId}/resolve` — tìm tiếp, hoặc bỏ kiện: chuyến về Đã lập kế
  hoạch, phương án lỗi thời) và duyệt / từ chối xác nhận tay của kho ở cùng thẻ `ManualConfirmCard` với tài xế (`step` `STAGING` / `LOADING`).
  Khung 3D vị trí kiện dựng từ phiên (`server-session-scene.ts`; kiểu thân xe là `bodyStyle` của phiên), chỉ khi có lòng thùng và mọi kiện có điểm giao; khối lượng kiện
  (`placements[].weightKg`) và tải trọng xe (`maxPayloadKg`) vào khung, thẻ kiện cần xếp hiện khối lượng như kho mẫu (không có tổng tải; máy chủ
  không trả thì bỏ dòng). Chuông `variant="touch"` chỉ khi `notifications` nối (`WAREHOUSE_CAPABILITIES.notifications`).
- **Xe trong kho, điều chuyển xe** (`warehouse/vehicle-presence-api.ts`, `vehicle-transfers/vehicle-transfer-api.ts`; kho mẫu chỉ có trạng
  thái rỗng nói bản dùng thử không có việc này, kèm nút về chuyến cần xếp). `/kho/xe` (`warehouse.operate`, mục "Xe trong kho") là màn **trong khung ứng dụng**, không phải màn cảm ứng
  toàn màn hình: thanh điều hướng, `PageHero` có nút về `/kho` và "Làm mới" (thẻ xe đặt vào `actions` bằng portal, chỉ khi đã chọn kho; chỉ
  đọc lại xe và điều chuyển). Điều khiển 40 px trên máy bàn, 56 px và chữ 16 px trên máy cảm ứng (`components/touch-control.ts`); ô chọn là
  `NativeSelectField`. Từ 1.536 px hai cột: trái thẻ "Xác nhận xe có mặt tại kho" — một hàng công cụ (kho được phân công — chỉ một kho thì chọn sẵn —, tìm xe, công tắc "Chỉ
  xe đang ở kho đã chọn"), bảng `PresenceTable` (ô khai ở cấp module, giá trị đổi qua context; xe · hiện diện kèm tên kho · trạng thái khai thác
  · lần ghi nhận gần nhất · lịch sử + xác nhận), phân trang 20 xe —; phải thẻ "Điều chuyển xe" (`TransferList`, nhóm rỗng thì ẩn). Hẹp hơn là
  một cột, bảng cuộn ngang trong thẻ. Lịch sử xác nhận là hộp thoại (`PresenceHistoryDialog`). Luật khoá nút xác nhận là hàm thuần
  `confirmBlocked` (`presence-view.ts`); lần xác nhận giữ khoá chống gửi trùng, "Thử lại lần xác nhận" gửi lại đúng khoá đó. Màn không hiện mã
  thô của máy chủ (`AVAILABLE`, `#id`, mã người làm): nhãn đã dịch, tên kho, giờ qua `isoFromBackendOrNull`. `/doi-xe/dieu-chuyen`
  (`fleet.edit`, nhóm `fleet`; mở từ Đội xe): `PageHero` có nút về `/doi-xe`; từ 1.280 px form "Tạo yêu cầu điều chuyển" trong thẻ bên trái,
  danh sách điều chuyển bên phải.
