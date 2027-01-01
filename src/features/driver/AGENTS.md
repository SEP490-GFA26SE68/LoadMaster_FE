# Luật: màn tài xế (`src/features/driver/`)

Đọc khi sửa code trong `src/features/driver/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.
Xem thêm — luật giao, đối chiếu kiện, huỷ chuyến: `src/lib/mock-db/`; GPS và giờ đến: `src/features/monitoring/`.

## Mục 7 · Foundation engine

- **Tài xế** (`/tai-xe` "Chuyến của tôi", LM-087, FE-6-01; chỉ chuyến có `driverId` là mình, chỉ vai trò có `driver.operate`): nhóm theo trạng thái
  (`MY_TRIP_GROUPS`): Đang vận chuyển · Xếp xong — chờ xuất phát · Kho đang soạn / xếp (chỉ xem: nút phụ "Xem trước" mở màn điểm giao ở chế độ chỉ
  xem) · Đã giao gần đây (5 chuyến); chuyến còn Đã lập kế hoạch và chuyến đã huỷ không hiện. `/tai-xe/diem-giao?chuyen=` đọc qua `driver-api.ts` →
  `adaptResult`, phương án là bản kho chốt lúc bắt đầu soạn hàng (kho chưa xếp xong thì chỉ xem). Chuyến còn lập kế hoạch không xem trước phương
  án nào (phương án còn đổi): màn nói kho chưa soạn hàng, hoặc "Chuyến tạm dừng" kèm lý do khi chuyến đang xếp vừa quay về (`Trip.replan`, tới khi
  kho soạn lại hàng). Kiện hỏng bị bỏ lại kho không nằm trong danh sách dỡ và
  mô phỏng; xuất phát, đã đến, dỡ, sự cố, hoàn tất điểm ghi vào kho (FE-6-06). Thẻ liên hệ của điểm có giờ đến và hạn giao (`StopEta`, hàm
  thuần `stop-timing.ts`): chưa đến là giờ đến dự kiến kèm nguồn, mức hạn bằng chữ và MOCK RESULT — Đang vận chuyển thì tính từ vị trí xe
  (`fetchDriverTripMonitoring` → `useDriverTripMonitoringQuery`, đọc lại theo `refreshMs`), không thì theo `Trip.routePlan`; đã đến là giờ đến
  thật và "Đến kịp hạn" / "Đến trễ hạn" (cùng phép so của báo cáo chuyến); chuyến không có tuyến (thứ tự đã chốt mà chưa tính được giờ đến) thì không có giờ đến dự kiến, giờ đã đến thật và hạn giao vẫn hiện. Danh sách điểm của
  thẻ "Chuyến của tôi" (`MyTripStops`) theo cùng luật (`stopListTimings` gọi `stopTiming`
  cho từng điểm; chữ, chip và dòng nguồn dùng chung ở `StopTimingParts`): điểm chưa hoàn tất có dòng "Dự kiến HH:mm" hoặc "Đã đến HH:mm" dưới tên,
  mức hạn bằng chữ chỉ khi điểm có hạn; điểm đã hoàn tất giữ dấu xong, không giờ; cả danh sách một dòng nguồn kèm MOCK RESULT; chuyến không có
  tuyến thì không điểm nào có giờ dự kiến, điểm đã đến vẫn giữ giờ đến thật. Chỉ chuyến Đang vận chuyển đã có tuyến bật nhịp đọc lại vị trí xe, qua cùng hook đó.
  Danh sách kiện của điểm giao (`DeliveryItemList`, chia nhóm thuần ở `delivery-groups.ts`): kiện có sự cố, hoàn trả, xác nhận tay chờ duyệt hay bị từ
  chối luôn hiện riêng ở đầu; kiện chưa dỡ giống nhau gộp một dòng "40 × tên" mở ra mới thấy mã; kiện đã dỡ thu gọn. Gộp chỉ là cách bày, không đổi thứ tự dỡ.

## Mục 9 · Nối backend

- **Tài xế** (`driver`; `driver-backend-api.ts`, DTO ở `driver-dto.ts`): mã tài xế đọc một lần ở `GET /api/users/me`, không gọi endpoint tài xế
  nào thiếu `driverId`. "Chuyến của tôi" là `GET /api/driver/trips` — nhóm Đang vận chuyển, Xếp xong — chờ xuất phát (`LOADING` +
  `loadingCompleted`), Kho đang soạn / xếp (`LOADING` chưa xong) và Đã giao gần đây (`DELIVERED`, 5 chuyến theo `completedAt` — giờ hoàn tất điểm
  cuối, chuyến cũ là giờ đến điểm cuối), thẻ bỏ tên tuyến, số kiện, điểm đang giao. Thẻ `LOADING` có nút "Xuất phát"
  (`departFromList`, `POST /api/driver/trips/{id}/start`): kho chưa xếp xong thì nút mờ kèm lý do "Kho chưa xếp xong"; máy chủ vẫn từ chối thì
  toast, xong thì mở màn điểm giao. Ở điểm đang giao, "Đã đến điểm n" (`POST /api/driver/stops/{id}/arrive`) là nút chính trước khi dỡ.
  Màn điểm giao `BackendDriverStop` đọc danh sách trước rồi mới `current-stop`: chỉ mở chuyến có trong danh sách của mình. Giờ đến
  (`actualArrival`) và kiện đã dỡ (`unloaded`, `unloadedAt`) **đọc từ máy chủ** ở `current-stop`, nên tải lại trang hay đổi máy vẫn đúng; 409
  `DELIVERY_STOP_ALREADY_ARRIVED` là đã đến (đọc lại giờ đến của máy chủ). Chỉ giờ đến là "đã đến": `ARRIVED` không kèm giờ vẫn là chưa đến
  (máy chủ đòi giờ đến mới cho dỡ), và hoàn tất một điểm để điểm kế tiếp ở `PENDING`. Dỡ qua hộp đối chiếu đủ ba mức: quét QR hoặc gõ mã của kiện
  (`codeLabel` / `codeHint` riêng; `packageOfCode`: `qrToken`, `packageCode`, `trackingBarcode`, mã kho kiện in ở góc nhãn; không phân biệt hoa
  thường; mã bên gửi trùng nhiều kiện của điểm là `UNLOAD_CODE_AMBIGUOUS`) → `POST …/packages/{id}/unload` (thân `{ method: QR | CODE }` — quét hay gõ mã, như bước soạn; kiện máy chủ báo đã dỡ thì không gọi;
  409 là đã dỡ), hoặc **xác nhận tay** kèm lý do `POST /api/driver/packages/{id}/manual-unload` — kiện ghi đã dỡ chờ điều phối viên duyệt, còn chờ
  thì nút hoàn tất mờ kèm lý do và máy chủ từ chối `MANUAL_CONFIRM_PENDING`; bị từ chối thì kiện về chưa dỡ kèm lý do. "Báo sự cố" theo kiện
  `POST /api/driver/packages/{id}/issues` (`kind` viết hoa); khách từ chối thì kiện ở lại xe và thành hoàn trả (`RETURNED`) khi hoàn tất điểm. Sự cố, trạng
  thái và lý do xác nhận tay của từng kiện đọc lại ở `current-stop`. Kiện của máy chủ có mã nội bộ là số: dòng kiện, ô chọn kiện, toast nói mã in
  trên nhãn (`item.label`). Hoàn tất `POST …/stops/{id}/complete`; GPS `POST /api/driver/location`. Giờ đến và hạn giao (thẻ liên hệ
  `ServerStopEta`, danh sách điểm của thẻ chuyến Đang vận chuyển / Xếp xong `ServerMyTripStops`) đọc `GET /api/driver/trips/{id}/stops`
  (`serverStopTiming`: đã đến → giờ đến thật, kịp / trễ hạn; chưa đến → giờ đến theo GPS, không có GPS thì giờ kế hoạch), đọc lại theo
  `refreshMs`, **không** MOCK RESULT. "Xem vị trí hàng" vẽ phương án kho đã xếp `GET /api/driver/trips/{id}/load-plan` (`driverServerScene`: thứ
  tự dỡ của máy chủ, kiện đã dỡ mờ như đã gỡ; kiểu thân xe là `bodyStyle` của chính phương án đó); thiếu lòng thùng, kiện thiếu điểm giao hay chưa có phương án đã xếp (`NO_LOADED_PLAN`) thì
  không có nút. Hoàn tất điểm không đọc lại phương án đó (kiện trên xe chỉ đổi khi dỡ; chuyến vừa giao xong thì máy chủ không còn trả nó). "Sự cố trên đường" của cả chuyến: hàng đầu của tờ "Thêm" (`StopMoreActions`), `ReportExceptionDialog touch serverRecorded` gửi
  `POST /api/driver/trips/{id}/exceptions` theo mã số chuyến (tiêu đề ghi mã chuyến; 400 là chuyến không còn đang vận chuyển). Điều phối viên
  duyệt / từ chối xác nhận tay ở thẻ `ManualConfirmCard server` của Chi tiết chuyến máy chủ và của Giám sát (`manual-confirm-backend-api.ts`:
  `GET /api/trips/{id}/manual-confirmations`, `POST …/{cid}/approve`, `POST …/{cid}/reject` — `{id}` là mã số hoặc mã chuyến; quản lý công ty chỉ
  xem). **Bằng chứng giao hàng** (ảnh, tên và chữ ký người nhận) chỉ ghi ở app điện thoại; web chỉ xem: thẻ `DeliveryProofCard` của Chi tiết chuyến
  máy chủ (`delivery-proof-api.ts`: `GET /api/trips/{id}/proofs`, ảnh `…/proofs/files/{fileId}` tải bằng token khi bấm "Xem"; chuyến Đang vận
  chuyển, Đã giao, Đã huỷ). Bằng chứng là tuỳ chọn, không chặn hoàn tất điểm; chưa có, hay máy chủ cũ (404), thì không có thẻ. App không có nhận
  hàng dọc đường (chủ sản phẩm đã bỏ tính năng): `current-stop` của chuyến cũ còn mang `stopType: PICKUP` và
  `pickupPackages` thì app không đọc hai trường đó — điểm như vậy là một điểm không có kiện phải dỡ, tài xế bấm "Đã đến" rồi hoàn tất như
  điểm giao (`driver-dto.ts`). `DRIVER_CAPABILITIES`
  (`useDriverCapabilities`) ẩn xuất phát ở màn điểm giao, chuông (trừ khi `notifications` nối), vị trí xe mô phỏng; `qrVerify`, `manualConfirm`, `deliveryIssues` và `tripExceptions` bật ở cả hai nguồn.
