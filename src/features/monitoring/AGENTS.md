# Luật: giám sát, vị trí xe, sự cố (`src/features/monitoring/`)

Đọc khi sửa code trong `src/features/monitoring/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 3 · Cấu trúc thư mục

```
    monitoring/         vị trí xe và ETA trực tiếp của chuyến Đang vận chuyển (`LiveLocationBar`, `EtaRiskWatcher`), màn Giám sát `/giam-sat`
                        (`MonitoringPage` → `MonitoringBoard`; hàm thuần `monitoring-view.ts`), kênh sự kiện `monitoring-events.ts`
                        (`subscribeTrip`), sự cố cấp chuyến (`exceptions-api.ts`, `ReportExceptionDialog`, `RerouteDialog`,
                        `TripExceptionList`; màn tài xế mở `ReportExceptionDialog` từ tờ "Thêm" của `driver/StopMoreActions`), tab của quản lý
                        (`EscalationTab`, `RenegotiateDialog`), việc màn làm được theo nguồn dữ liệu `monitoring-capabilities.ts`
```

## Mục 9 · Nối backend

- **Giám sát** (`monitoring`; `monitoring-backend-api.ts`, DTO ở `monitoring-dto.ts` + `monitoring-exception-dto.ts`): `/giam-sat` đọc
  `GET /api/dispatcher/dashboard` (bảng) và `GET /api/trips/monitoring` (vị trí, giờ đến, cảnh báo, sự cố); vị trí `GET …/location/latest|history`;
  sự cố `POST|GET /api/trips/{id}/exceptions`, `POST …/exceptions/{eid}/resolve`, chuyển quản lý `POST …/exceptions/{eid}/escalate`
  (điều phối viên, máy chủ ghi lý do `NO_ROUTE`); tuyến khác `POST …/reroute`, `POST …/reroute/{i}/confirm`. Giờ
  đến do máy chủ tính không mang MOCK RESULT; tuyến thay thế vẫn mang (hệ số cố định). Hạn trên màn là giờ đến kế hoạch của tuyến, chuyến không có
  tuyến thì là hạn giao của khách. Điểm vắng khỏi `stops[]` của chuyến là đã giao xong; điểm còn trong `stops[]` mà không có `eta` (chưa có toạ độ) là
  "Chưa có giờ đến dự kiến" và không có cảnh báo nào (đọc được cả khi trường vắng lẫn khi là `null`). Có hạn mà máy chủ chưa trả mức hạn thì chip là "Chưa biết có kịp hạn"
  (`deadlineLevel` `UNKNOWN`) — không bao giờ "Không có hạn" hay "Kịp hạn"; hạn đã qua thì máy chủ vẫn trả `MISSED`. Tìm tuyến khác khi điểm kế tiếp chưa có
  toạ độ là 400 `MISSING_STOP_COORDINATES` kèm `errors.stopIds`: hộp thoại nói tên đúng điểm đó. Tab "Sự cố cần xử lý" của quản lý công ty đọc sự cố `ESCALATED` của
  máy chủ; "Nhập hạn mới" (`RenegotiateDialog`) chọn yêu cầu giao của chuyến từ `GET /api/delivery-requirements` (lọc theo mã chuyến ở FE)
  ghép điểm giao của `GET /api/trips/{id}/detail` (chỉ yêu cầu còn điểm chưa hoàn tất; `listRenegotiableRequirements`), rồi gửi
  `POST …/exceptions/{eid}/renegotiate` (`requirementId` mã số, `newDeadline` giờ Việt Nam không múi giờ, `contactNote`; quản lý công ty, sự cố
  `ESCALATED`). Phản hồi không mang lần gia hạn nên dòng không có câu "Đã nhập hạn mới — chờ điều phối viên…". "Đổi thứ tự điểm" gửi
  `POST /api/trips/{id}/stops/reorder` (`{ stopIds }` mã số điểm của máy chủ; chỉ điều phối viên, chuyến Đang vận chuyển — `TRIP_NOT_IN_TRANSIT`):
  máy chủ kiểm cùng luật với kho mẫu, kiện bị che kín là 409 `STOP_ORDER_BLOCKS_CARGO` kèm `packages` / `stopIds` cùng dạng, che một phần trả
  ở `partial`; thiếu toạ độ là 400 `MISSING_STOP_COORDINATES` kèm `errors.stopIds` (mã số điểm; chỉ xét điểm chưa hoàn tất và xe chưa
  tới). `MONITORING_CAPABILITIES` ẩn
  mở chuyến (trừ khi `trips` cùng nguồn). Thẻ xác nhận tay của chuyến
  đang chọn là bản máy chủ khi nhóm `driver` cũng nối (mục Tài xế), không thì không có. `EtaRiskWatcher` im lặng (chuông vẫn kho mẫu, mỗi lần
  đọc giám sát backend gọi dịch vụ chỉ đường); màn Giám sát tự hiện toast nguy cơ trễ (`EtaRiskToasts`). Hộp "Sự cố trên đường" của tài xế theo nguồn
  của nhóm `driver` (mục Tài xế); `getTripMonitoring` (Chi tiết chuyến, khi `trips` còn là kho mẫu), `setDriverGps` vẫn là kho mẫu.

## Mục 9 · Dữ liệu dùng chung và tối ưu

- **Vị trí xe và ETA trực tiếp** (FE-6-08, FE-6-09; `db-tracking.ts`, hàm thuần `trip-tracking.ts`, kiểu ở `tracking-model.ts`;
  `postDriverLocation`, `getLatestLocation`, `getLocationHistory`, `getTripMonitoring`, `listTripMonitoring`). Kho **không chạy hẹn giờ nào**: mỗi
  lần được đọc, nó ghi bù các điểm vị trí mô phỏng từ điểm đã ghi tới giờ của kho — một điểm mỗi 30 giây mô phỏng kể từ lúc tài xế xuất phát, mỗi
  điểm tính **như lúc đó** nên kết quả không phụ thuộc lúc nào có người đọc; lịch sử giữ 2.000 điểm gần nhất mỗi chuyến (`DbState.tracking`, seed
  để trống — chuyến seed đang chạy đứng theo tiến độ giao của nó ở giờ hiện tại). Xe mô phỏng (`@/domain/routing` `simulateVehicle`): mỗi chặng nối
  thẳng mất đúng thời gian của công thức D-76 (xe chạy 50 km/h trên quãng đường × 1,3), sự cố làm xe đứng thêm đúng số phút chậm (tham số
  `delays`), "Đã đến" (`StopProgress.arrivedAt`) đặt xe tại điểm, và xe **chờ ở điểm chưa hoàn tất** tới khi tài xế hoàn tất điểm (tuyến đưa vào
  mô phỏng cắt tại điểm đó; 15 phút dừng mỗi điểm chỉ còn trong lịch thuần và trong ETA). Sau mỗi điểm vị trí, `liveEta` tính lại giờ đến các
  điểm chưa xong **từ vị trí** — không cộng phút chậm lần hai; mức hạn của một điểm **xấu đi** (kịp → sát → trễ) thì kho ghi một sự kiện hệ
  thống `delivery.etaRisk` (`ctx.logSystem`: người làm `null`, công ty của chuyến), một lần cho mỗi lần chuyển; mức khởi đầu là mức của
  `routePlan`, tốt lên thì không báo. Điểm GPS thật (`postDriverLocation`, nguồn `GPS`) tính ETA cùng cách và giữ xe mô phỏng không ghi trong 90
  giây kể từ điểm GPS cuối. **"Dùng GPS thật"** (FE-6-13, D-95) là công tắc trên màn điểm giao của tài xế khi chuyến Đang vận chuyển
  (`driver/DriverGpsToggle` + `useDeviceLocation`): `navigator.geolocation.watchPosition`, điểm đầu gửi ngay rồi vị trí mới nhất mỗi 30 giây qua
  `postDriverLocation`; `setDriverGps(tripId, bật)` của kho cho đồng hồ mô phỏng chạy theo giờ thật khi bật (giờ không nhảy) và, khi tắt, cho xe
  mô phỏng ghi tiếp ngay từ nhịp kế rồi trả đồng hồ về tốc độ `?toc-do`. Gửi hỏng **tạm thời** (`isTransientLocationError`: mất mạng, quá giờ,
  máy chủ 5xx) **không** tắt chia sẻ: công tắc vẫn bật, dòng trạng thái ngắn "Chưa gửi được vị trí — đang thử lại", gửi lại ở nhịp kế rồi thưa dần
  30 → 60 → 120 giây (trần 120 giây), gửi được là về nhịp 30 giây. Trình duyệt tạm mất tín hiệu GPS cũng giữ chia sẻ ("Mất tín hiệu GPS — gửi tiếp
  khi có tín hiệu"), không gửi lại vị trí cũ, có vị trí mới là gửi ngay. Chỉ tài xế tắt, trình duyệt từ chối quyền, kho mẫu từ chối điểm hay máy
  chủ trả 4xx (chuyến không còn Đang vận chuyển — `GPS_TRIP_NOT_IN_TRANSIT`), hoặc rời màn chuyến mới thôi theo dõi, về mô phỏng, màn nói lý do;
  thiết bị không có định vị thì công tắc mờ kèm lý do. Màn nói rõ khi chưa có
  máy chủ vị trí chỉ hiện trong trình duyệt này. Test giả `navigator.geolocation` (`DriverGpsToggle.dom.test.tsx`); E2E dùng
  `context.setGeolocation`. Vị trí nào hiện ra cũng kèm nhãn nguồn ("Mô phỏng" / "GPS"), giờ đến tính từ vị trí mang **MOCK RESULT**. Màn đọc
  lại theo `refreshMs` kho trả (thời gian thật tới điểm kế tiếp, ít nhất 1 giây; `null` khi chuyến không còn chạy) bằng `refetchInterval` của
  Query (`useTripMonitoringQuery` `['trips', tripId, 'monitoring']`, `useFleetMonitoringQuery` `['trips', 'monitoring']`) — không `setInterval`
  riêng, gỡ màn là hết nhịp, không chuyến nào đang chạy thì không có nhịp. Ở Chi tiết chuyến chỉ `TripRouteCard` vẽ lại theo nhịp đó. E2E có
  giá trị đang chạy chờ tới trạng thái dừng (xe tới điểm), không chờ theo giờ (`e2e/live-tracking.spec.ts`).
- **Đổi thứ tự điểm giao khi xe đang chạy** (FE-BL-03, D-87). `reorderRunningStops(tripId, orderedStopIds)` (`db-trip-reorder.ts`) là **ngoại lệ duy
  nhất của `TRIP_LOCKED`** cho chuyến đã rời kho, hẹp: một hàm, chỉ điều phối viên (`ROLE_NOT_ALLOWED`), chuyến
  phải Đang vận chuyển (`TRIP_NOT_IN_TRANSIT`, cùng mã với máy chủ), mọi điểm có toạ độ (`MISSING_STOP_COORDINATES`); `updateTrip`, `changeTripVehicle`… vẫn từ chối.
  Luật thứ tự thuần ở `checkProposedOrder`: phải là hoán vị **khác** thứ tự hiện tại (`STOP_ORDER_INVALID`); các điểm đầu danh sách đã hoàn tất,
  và điểm xe đã tới (`StopProgress.arrivedAt`) đứng nguyên (`STOP_NOT_MOVABLE`). **Khả năng dỡ**: kho chạy `checkStopReorder` (`lifoIssues` của domain, thứ hạng giao thay số điểm) trên
  kiện còn phải dỡ — kiện phương án đã xếp chưa dỡ, không bị bỏ lại kho, không thuộc điểm đã hoàn tất — ở thứ tự cũ và mới; kiện bị che **kín** theo thứ tự mới mà trước đó chưa bị là `STOP_ORDER_BLOCKS_CARGO
  { packages, stopIds }` (song song, kiện thứ i thuộc điểm thứ i) và không đổi gì; che một phần chỉ trả ở `partial` (toast cảnh báo). Đạt thì
  áp dụng bằng `renumberTripStops` (`trip-stop-renumber.ts`): số điểm là vị trí + 1 nên kho đánh số lại tiến độ giao, sự cố giao, lần đối chiếu,
  dòng kiện, sự cố cấp chuyến, tuyến thay thế, cảnh báo trễ hạn, và ghi `DeliveryStop.planNumber` — số của điểm trong phương án đã duyệt
  (revision bất biến đánh số theo lúc duyệt, nên mọi chỗ đọc "kiện của điểm n" từ phương án đổi số qua `plannedStops(plan, trip.stops)` /
  `stopItemIds` / `adaptResult`); `inputVersion` giữ nguyên nên
  phương án đã duyệt không lỗi thời, `routePlan` giữ và tính lại giờ đến, mức hạn. Xe mô phỏng đi tiếp **từ điểm vị trí gần nhất** tới điểm kế
  tiếp mới (`DeliveryProgress.redirect` → `SimulatedStop.startFrom`; điểm vị trí đã ghi theo thứ tự cũ được ghi bù trước khi đổi; đang nghỉ bắt
  buộc thì đi tiếp sau khi nghỉ xong). Nhật ký `trip.stopsReordered { count, lateStops, driverId }` — chuông của tài xế **của chuyến đó**; màn
  tài xế đọc thứ tự mới từ `Trip.stops`. Màn: nút phụ "Đổi thứ tự điểm" ở đầu thẻ chuyến trên `/giam-sat` theo quyền `routes.optimize` (không
  thêm quyền mới; mờ kèm lý do khi dưới hai điểm chưa giao và chưa tới) mở `ReorderStopsDialog`: nút lên / xuống cho điểm tự do, điểm khoá hiện
  "Đã giao xong" / "Xe đã tới"; bị từ chối vì kiện thì hộp liệt kê từng kiện kèm điểm của nó bằng chữ, vì thiếu toạ độ thì liệt kê từng điểm chưa có toạ độ. Máy chủ: mục "Giám sát" của "Nối backend".
- **Màn Giám sát `/giam-sat`** (FE-6-10; `monitoring.view`): `fetchMonitoringBoard` (`['trips', 'monitoring-board']`) đọc phần ít đổi — chuyến Đang
  vận chuyển, xe, tài xế, điểm giao, tên người dùng; vị trí, ETA và sự cố đi theo nhịp của `useFleetMonitoringQuery`. **Chỉ thành phần con đọc
  theo nhịp** (`MonitoringBoard`, `EscalationTab`, số trên tab, `BoardSync`): dải tiêu đề không vẽ lại theo từng điểm vị trí; dòng danh sách là
  `memo`, và `RouteMap` giữ mốc theo khoá — xe chạy chỉ dời mốc của nó (`setLngLat`), không dựng lại mốc kho và điểm giao. Bản đồ chỉ vẽ
  **chuyến đang chọn**: tuyến, kho, điểm giao và xe GPS của chuyến đó (`followVehicle` canh cả tuyến lẫn xe, nhãn xe chỉ ghi nguồn vị trí "Mô phỏng" / "GPS" — mã chuyến đã có ở dòng đang chọn); chọn dòng khác thì
  xe kia biến;
  danh sách cạnh nó là bản thay thế bản đồ cho trình đọc màn hình; mỗi chuyến tối đa một chip (sự cố, rồi trễ hạn, rồi sát hạn), kịp hạn là chữ thường. Tab, chuyến đang chọn và hai công tắc lọc nằm trên URL
  (`tab=su-co-can-xu-ly`, `chuyen`, `nguy-co-tre`, `co-su-co`). `subscribeTrip` (`monitoring-api.ts` → `monitoring-events.ts`) là kênh sự kiện
  **trong bộ nhớ** thay WebSocket của backend: sự kiện (`LocationUpdate`, `EtaUpdate`, `EtaRiskAlert`, `ExceptionUpdate`, `TripCompleted`) phát khi
  một lần đọc giám sát trả về điều gì mới; lịch sử vị trí của chuyến đang chọn làm mới theo kênh đó (`useTripChannel`), không có hẹn giờ riêng.
  Bảng lịch sử gộp quãng xe đứng yên thành một dòng "Dừng từ …" (`historyRows`), nguồn vị trí nói một lần ở đầu thẻ; bảng giờ đến không
  có hai cột hạn khi không điểm nào có hạn.
  `TripMonitoring` mang thêm `exceptions` và `reroute`.
- **Sự cố cấp chuyến** (FE-6-11, FE-6-12, D-87; `exception-model.ts`, `db-exceptions.ts`, `DbState.exceptions`; khác sự cố giao của từng kiện):
  `TripException` (`EXC-NNN`) — loại (`TRAFFIC`, `ACCIDENT`, `ROAD_CONSTRUCTION`, `VEHICLE_BREAKDOWN`, `OTHER`; nhãn ở `common.tripExceptionTypes`),
  mô tả, số phút dự kiến chậm (0 → 480), trạng thái `OPEN` → `ESCALATED` → `RESOLVED`. Kho **xét vai trò của phiên** cho các lệnh ghi (không có
  phiên thì không xét; sai là `ROLE_NOT_ALLOWED`, xét sau công ty): `reportTripException` — điều phối viên hoặc tài xế của chính chuyến, chuyến phải
  Đang vận chuyển; `escalateTripException`, `resolveTripException`, `requestReroute`, `confirmReroute` — điều phối viên; `renegotiateDeadline` —
  quản lý công ty. Mỗi sự cố thêm một khoảng giữ xe mô phỏng (`TripIncidents.holds` → tham số `delays` của `simulatedSnapshot`): xe đứng thêm
  **đúng số phút chậm**, ETA tự dời theo vị trí — không cộng lần hai. Sự cố `OPEN` quá 30 phút theo đồng hồ của kho thì kho tự chuyển quản lý ở lần
  đọc kế tiếp (`advanceTracking`, sự kiện hệ thống `exception.escalated`, ghi đúng mốc 30 phút). **Tuyến thay thế** (`@/domain/routing`
  `rerouteOptions`, mock — hằng số ở `REROUTE_CONSTANTS`, đã chốt): 2–3 đường tới **điểm kế tiếp** từ vị trí xe (đường tránh +15 % ở
  50 km/h, vành đai +30 % ở 55 km/h, cao tốc +50 % ở 80 km/h khi chặng còn từ 15 km), mang MOCK RESULT; chọn một thì khoảng giữ đang chạy bị cắt và
  xe đứng thêm phần đường vòng chậm hơn đường nối thẳng (`delaysAfterReroute`; đường nhanh hơn — cao tốc — thì không đứng thêm, xe mô phỏng vẫn
  chạy đường nối thẳng), nhật ký `trip.rerouted`. **Chọn tuyến khác không đổi thứ tự điểm giao** (thứ tự chỉ
  đổi qua `reorderRunningStops`) và đường vẽ vẫn nối thẳng. **Gia hạn**: trên sự cố `ESCALATED`, quản lý ghi đã liên hệ khách (bắt buộc) và nhập
  hạn mới cho một yêu cầu giao của chuyến — phải sau giờ của kho (`REQUIREMENT_DEADLINE_PAST`); hạn của điểm giao và mức hạn tính lại ngay
  (`refreshLiveEta`), sự cố giữ `ESCALATED` tới khi điều phối viên đánh dấu đã xử lý. Mã lỗi: `EXCEPTION_INVALID`, `EXCEPTION_STATUS_INVALID`,
  `REROUTE_UNAVAILABLE`; nhật ký nhóm `exception` (`reported`, `escalated`, `resolved`, `deadlineRenegotiated`). Lệnh ghi của màn làm mới
  `['trips']`, `['notifications']`, `['requirements']`, `['dashboard']`. E2E `e2e/monitoring.spec.ts` đi cả luồng trên một tab với `?toc-do=60`.
