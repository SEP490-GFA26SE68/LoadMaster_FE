# Luật: chuông thông báo (`src/features/notifications/`)

Đọc khi sửa code trong `src/features/notifications/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

**Chuông thông báo theo vai trò**

`NOTIFICATION_ACTIONS` quyết định ai nhận gì; vai trò không có nguồn nào (quản lý nền tảng, hỗ trợ khách hàng) không có chuông; sự kiện của
luồng mới thêm ở issue của luồng đó. Các ý dưới đây là chuông của kho mẫu; nhóm `notifications` nối backend thì chuông đọc máy chủ theo
cùng ý đó, trừ sự kiện máy chủ chưa ghi (mục 9 "Nối backend").

- Điều phối viên: đồng nghiệp duyệt phương án, kho báo thiếu kiện lúc soạn / kiện hỏng lúc xếp / xếp xong, sự cố giao, chuyến hoàn thành,
  chuyến bị huỷ, xác nhận tay mới gửi (`manualConfirm.requested`), tài xế báo sự cố (`exception.reported`), kho tự chuyển sự cố
  cho quản lý sau 30 phút (`exception.escalated`, sự kiện của hệ thống), quản lý đã nhập hạn mới (`exception.deadlineRenegotiated`, để xử lý tiếp).
  Còn nhận **nguy cơ trễ hạn giao** (`delivery.etaRisk`, sự kiện của hệ thống, không có người làm) ở chuông **và toast**: `EtaRiskWatcher`
  (`features/monitoring`, đứng cạnh chuông, không vẽ gì) đọc giám sát của các chuyến Đang vận chuyển theo nhịp điểm vị trí; cảnh báo kho phát sau
  lần đọc đầu thành toast (sát hạn: cảnh báo; trễ hạn dự kiến: lỗi) và chuông đọc lại ngay, cảnh báo có từ trước chỉ nằm ở chuông.
- Quản lý công ty: chuyến hoàn thành, chuyến bị huỷ, sự cố giao, kiện **của một yêu cầu giao** bị bỏ khỏi chuyến vì thiếu hoặc hỏng (yêu cầu
  thành giao thiếu, D-92), sự cố chuyển lên mình (`exception.escalated`). Không nhận `delivery.etaRisk`. `EtaRiskWatcher` chạy cho cả hai vai trò
  (kho chỉ tự chuyển sự cố khi có người đọc giám sát) và hiện toast cảnh báo khi một sự cố vừa chuyển lên — trừ sự cố chính người đó vừa chuyển.
- Nhân viên kho: quyết định của điều phối viên với kiện **mình báo thiếu** và chuyến bị huỷ **lúc đang xếp** (dỡ phần đã xếp). Nhân viên kho và
  tài xế có thêm đúng một loại cá nhân: xác nhận tay **của chính mình** bị từ chối (`manualConfirm.rejected`, lọc theo `requestedBy` —
  `PERSONAL_ACTIONS`); chuông của họ là nút 56 px ở thanh màn chính `/kho`, `/tai-xe` (`NotificationBell variant="touch"`, chữ 16 px), và thông
  báo về một chuyến mở chuyến đó ở màn của vai trò (`operationHrefs`), vì họ không mở được Chi tiết chuyến.
- Tài xế: việc của **chuyến mình** — chỉ sự kiện nêu đúng người đó ở tham số `driverId` (`DRIVER_TRIP_ACTIONS`; xác nhận tay bị từ chối vẫn lọc
  theo người gửi). Kho chỉ nêu tài xế khi họ đã biết chuyến (`isKnownToDriver`): chuyến đang hiện ở "Chuyến của tôi" (`isShownToDriver`: từ lúc
  kho bắt đầu soạn hàng tới khi giao xong) hoặc đang tạm dừng sau lần quay về Đã lập kế hoạch (`Trip.replan`, tới khi kho soạn lại).
  `loading.started` (chuyến mới; kho soạn lại sau lần quay về thì sự kiện mang `replanReason` và câu là "Kho đang soạn lại hàng cho chuyến"),
  `loading.completed` (xếp xong — chờ xuất phát), `loading.damaged` có kiện tựa lên và `loading.shortageDropped` (chuyến tạm dừng, chờ điều phối
  lập lại phương án — báo tài xế của chuyến, không theo người báo thiếu; kiện hỏng bị bỏ lại kho mà kho xếp tiếp không nêu tài xế),
  `trip.cancelled` (huỷ lúc còn lập kế hoạch lần đầu không báo tài xế nào), đổi tài xế (`trip.updated` mang `driverId` của người mới — chuyến mới
  — và `previousDriverId` của người bị thay — không còn chạy chuyến này; thông báo của chuyến đó thôi mở chuyến với người bị thay),
  `trip.stopsReordered` khi điều phối viên đổi thứ tự điểm (FE-BL-03). Mỗi sự kiện về chuyến của tài xế
  nói bằng câu của tài xế (`driverNotice` → `notifications.driver.*`) và chỉ giữ chi tiết họ làm theo (`DRIVER_NOTICE_PARAMS`, theo từng câu): số
  kiện đã lên xe (xếp xong, huỷ), lý do huỷ, số kiện hoàn trả, số điểm trễ hạn dự
  kiến theo thứ tự mới. Vai trò khác vẫn nhận đúng những gì đã nhận; nhật ký đọc thêm dòng "Tài xế" / "Tài xế trước" / "Lý do soạn lại".
- Quản trị hệ thống, quản trị công ty: việc trên tài khoản và đăng nhập sai. Quản trị công ty còn nhận **"Sắp hết credit"** (`credit.lowBalance`,
  sự kiện hệ thống khi số dư sau một lần chạy tối ưu 3D xuống tới ngưỡng `lowCreditThreshold` — 25 % credit tháng của gói, làm tròn lên; gói không giới hạn không báo): bấm
  mở `/goi-cuoc`; đối tượng `company` của sự kiện là liên kết tới đó cho người có `billing.manage`, nhật ký cũng vậy.
- Mọi vai trò công ty: **trả lời yêu cầu hỗ trợ của chính mình** (`ticket.replied`, lọc theo người gửi — tham số `requestedBy`).
- Chuông không tự lọc theo công ty — kho lọc: quản trị công ty chỉ nhận sự kiện tài khoản của công ty mình (kể cả việc quản trị hệ thống làm
  trên người của công ty), không nhận gì về tài khoản nền tảng hay công ty khác.

## Mục 9 · Nối backend

- **Chuông thông báo** (`notifications`; `notifications-api.ts`, DTO ở `notifications-dto.ts`, dòng ở `server-notifications.ts`): máy chủ dựng
  thông báo **lúc đọc** từ nhật ký của công ty (7 ngày, 20 dòng), lọc theo vai trò và người (tài xế: chuyến nêu `driverId` của mình; người
  gửi xác nhận tay, yêu cầu hỗ trợ: `requestedBy`), không gồm việc chính mình làm; "đã đọc" lưu ở máy chủ. `GET /api/notifications`,
  `POST /api/notifications/read` (`{ ids }`, trả lại danh sách); đọc lại bằng `refetchInterval` 60 giây của Query. Câu dịch từ mã + tham số như
  Nhật ký máy chủ (`serverAudit`); câu của tài xế theo `notifications.driver.*`. Chuông hiện ở mọi vai trò có nguồn (`BELL_SOURCES`) — kể cả nút
  56 px của `/kho`, `/tai-xe` bản máy chủ; mã viewer là mã của **backend** (`getCachedCurrentUser`). Liên kết: chuyến tới `/chuyen/<mã chuyến>`
  khi `tripLinkable` và `trips.view`, kho `/kho?chuyen=<mã số>`, tài xế `/tai-xe/diem-giao?chuyen=<mã số>` (trừ chuyến đã đổi tài xế khỏi mình),
  `CREDIT_LOW_BALANCE` tới `/goi-cuoc` khi có `billing.manage`. Máy chủ có nguồn cho: tài khoản (`USER_*`), duyệt phương án, xếp xong, sự cố
  giao, nguy cơ trễ hạn, hoàn thành / huỷ / đổi trạng thái / đổi tài xế của chuyến, xác nhận tay gửi / bị từ chối, sự cố cấp chuyến báo / chuyển
  quản lý / gia hạn, trả lời yêu cầu hỗ trợ, sắp hết credit, việc của kho (điều phối viên: kho báo
  thiếu `STAGING_SHORTAGE_REPORTED`, kiện hỏng `LOADING_DAMAGE_REPORTED`, tìm thấy kiện `PACKAGE_FOUND`; quản lý công ty: kiện hỏng và quyết định
  bỏ kiện báo thiếu `STAGING_SHORTAGE_RESOLVED`; nhân viên kho: quyết định với kiện chính mình báo thiếu; tài xế của
  chuyến: chỉ khi chuyến quay về lập kế hoạch — kiện hỏng có kiện tựa lên, kiện thiếu bị bỏ —, câu `notifications.driver.replanDamaged` /
  `replanShortage`), đổi thứ tự điểm khi xe đang chạy (`TRIP_STOPS_REORDERED`, tài xế của chuyến). Chưa có nguồn nên không có ở chuông máy
  chủ: đăng nhập sai. Chi tiết (`server-audit-parts.ts`, dùng
  chung với Nhật ký máy chủ) chỉ hiện mã đã có nhãn trong từ điển — mã lạ bị bỏ, không hiện mã thô; chip trạng thái "trước → sau" chỉ khi cả hai
  phía có nhãn.
