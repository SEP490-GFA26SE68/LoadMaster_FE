# Luật: chuyến, So sánh, Planner bản máy chủ (`src/features/trips/`)

Đọc khi sửa code trong `src/features/trips/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.
Xem thêm — pha chuyến, soạn → xếp → giao, đối chiếu kiện: `src/lib/mock-db/`.

## Mục 5 · Luật thành phần

### Chi tiết chuyến

Hai nguồn cùng một bố cục: **cột chính** rồi **cột phụ** từ 1.280 px, hẹp hơn thì một cột theo đúng thứ tự đó. Việc đang chờ người (kiện kho báo
thiếu, xác nhận tay, phiếu xin chuyến) đứng đầu: ở máy chủ là đầu cột phụ, ở kho mẫu là đầu cột chính; một cột thì trên cùng.

- **Máy chủ** (`BackendTripDetailPage`): cột chính là phương án xếp hàng → tuyến (đề xuất, điểm giao và bản đồ) → bằng chứng giao; cột phụ là "Hàng và xe"
  (`BackendTripOperationsCard`), gợi ý xe, "Các lần tối ưu" (`BackendLoadPlansCard`, thu gọn các lần cũ). Yêu cầu giao gỡ ngay ở
  dòng của điểm (`ServerStopList`), không có thẻ điểm giao riêng. Không có đề xuất tuyến thì không có thẻ "Phương án tuyến".
  **Lối tối ưu xếp hàng chỉ ở đầu màn** (`backend-trip-headline.ts`: nút chính khi chưa có phương án dùng được, không thì nút phụ "Tối ưu lại"), chỉ
  khi chuyến Đã lập kế hoạch và người xem có `optimization.run`; "Các lần tối ưu" chỉ là lịch sử, không có nút chạy. Thẻ phương án: từ 640 px hàng
  chọn A · B · C và "Mở 3D" nằm trên hình, hẹp hơn đứng trước hình; không dựng được hình thì không có khung rỗng.
- **Kho mẫu** (`TripDetailPage`): cột chính là tuyến → bảng kiện → yêu cầu giao → kiện từ kho kiện; cột phụ là kiểm tra sẵn sàng, phân nhóm
  hàng, tóm tắt hàng và xe.
- **Danh sách điểm giao xếp dọc, cạnh bản đồ** từ 1.024 px (`SortableStops` là vỏ dnd-kit chung): kéo bằng chuột, Space rồi ↑ / ↓, hoặc hai nút
  dời ở từng điểm.
- **Mỗi số một chỗ, thẻ rỗng một dòng.** Đủ điều kiện tối ưu thì `TripReadinessCard` còn một dòng "Sẵn sàng tối ưu", chưa đủ thì chỉ liệt kê mục
  chưa đạt và cảnh báo; nút mũi tên mở danh sách đủ. Yêu cầu giao, kiện từ kho kiện khi trống, và phân nhóm hàng khi không có gì phải xử lý, chỉ
  còn tiêu đề kèm số hoặc loại hàng. Cột "Lỗi" và chip "Chỉ kiện có lỗi" của bảng kiện chỉ có khi có kiện lỗi.
- **Chip chỉ cho điều cần chú ý.** Cột Yêu cầu của bảng kiện: chỉ "Dễ vỡ" là chip, yêu cầu khác (giữ đứng, không xếp chồng, được xoay) là chữ thường nối bằng " · ".
  Danh sách chuyến: dòng phụ của tên là số điểm giao (kho mẫu: tên các điểm ở `title`), thêm "Chưa có tuyến" chỉ khi chuyến Đã lập kế hoạch mà thiếu
  tuyến; đã có tuyến thì không nói.

## Mục 6 · Không để từ vựng kỹ thuật rò ra màn vận hành

Tên trường dữ liệu trong code vẫn giữ đúng hợp đồng với backend (`generation`);
giao diện làm lớp dịch. Ngoại lệ: màn **So sánh phương án** được dùng từ vựng thuật
toán (tên phương pháp, random seed, LIFO) vì ở đó người đọc đang so sánh thuật toán (LM-051). Màn này
chỉ hiện thiết lập và metrics có trong revision đã lưu; không đặt nhãn thuật toán nào chưa thật sự chạy.
Người dùng **không chọn mục tiêu hay thuật toán** (FE-5b-05, FE-5b-06, D-77): một lần chạy ra **một tới ba phương án khác nhau** — "Gọn
nhất" (`GON_NHAT`), "Gom theo điểm giao" (`GOM_DIEM_GIAO`), "Vững nhất" (`VUNG_NHAT`); tên và câu nói nó ưu tiên gì ở `runs.objectives`,
là ngôn ngữ của điều phối viên, dùng được ở màn vận hành. **Nhãn A · B · C là thứ tự trong lần chạy**, không gắn cố định với tên phương án;
gói Basic của máy chủ chỉ ra một phương án. Hai tiêu chí chọn trùng một cách xếp thì máy chủ lấy cách đủ kiện tốt kế tiếp cho tiêu chí sau và trả
`alternative: true`: thẻ ở So sánh và dòng ở danh sách phương án mang nhãn trung tính "Cách xếp kế tiếp", thẻ kèm một câu nói vì sao. **Tên thuật toán đã chạy** chỉ hiện trong hộp chạy của máy chủ và các phần
gập: dòng chỉ đọc của "Thiết lập nâng cao" và phần cuối lịch sử ở Thiết lập tối ưu, "Chi tiết lần chạy" (hay "Thiết lập đã chạy") ở màn So sánh. Mock chạy dưới tên "EP + DBLF" của hạng Basic cho mọi công ty nên nhãn luôn
kèm chữ **"(mock)"** — `runs.algorithms.EP_DBLF` là "EP + DBLF (mock)"; **hạng thuật toán của gói** (FE-8-05) hiện ở thẻ "Credit" của Thiết lập tối ưu (`optimization.credit.tiers`: "EP-DBLF + Heuristic-4", "… + SA",
"… + tìm kiếm nâng cao" — lõi tối ưu mới ghi cùng mã `LUMO_ULTIMATE` mà không dùng AI nên app không gọi tên AI — theo `plan_algorithms_for` của dịch vụ tối ưu) — đó là hạng gói được dùng, **không phải** thuật toán đã chạy. **Hệ thống tự chọn thuật toán** trong hạng của
gói, người dùng không chọn (D-77, như dịch vụ tối ưu của backend); có backend thì phương án ghi tên thuật toán backend trả về. Mock vẫn chạy "EP + DBLF (mock)" cho mọi hạng,
thẻ nói rõ và phương án ghi đúng tên đã chạy; không bao giờ có chữ "AI optimized". Màn So sánh theo lần chạy
(`/chuyen/:tripId/so-sanh?lan-chay=<mã lần chạy>`): dải đầu (`RunSummaryStrip`) trả lời bằng một câu xếp được bao nhiêu kiện, kèm giờ
chạy và người chạy; thuật toán, seed, LIFO, trọng tâm thấp, giới hạn thời gian, thời gian tính nằm trong phần gập "Chi tiết lần chạy". Dưới đó mỗi phương
án một thẻ (`RunPlanCard`: nhãn, tên phương án, **tối đa một nhãn** — "Đã duyệt" hay số kiện chưa xếp —, ảnh thu nhỏ SVG kèm MOCK RESULT, câu nói phương án
hơn ở đâu, nút Planner), rồi **một bảng chỉ số** đặt các phương án cạnh nhau (`PlanMetricsTable` ở `components/plan-metrics`, luật dòng thuần ở
`lib/plan-metric-rows.ts`, dùng chung với bản máy chủ), rồi **mức hạn các điểm giao một lần** — các phương án cùng một tuyến. Hai màn Thiết lập tối ưu
và So sánh không hiện mã phương án, mã lần chạy hay mã job. Bảng đưa chỉ số **đọc ra khác nhau** lên trước; chỉ số bằng nhau và nhóm "Tham khảo" gập
lại, mỗi nhóm một dòng nói trong đó có gì. Các chỉ số: chiều dài dùng, lấp đầy thể tích, lấp đầy
tải trọng, kiện xếp được, chồng lấn điểm giao, tỷ lệ đỡ nhỏ nhất, chiều cao trọng lượng, kiện dễ đổ, kiện dễ trượt (kèm giả định
`RestraintNote`); nhóm "Tham khảo" là tải trục trước / sau và trọng tâm hàng — không dùng để chọn hay chặn phương án; xe chưa khai trục thì bảng
nói "chưa kiểm tải trục", không vẽ số. Không có điểm tổng của phương án. **Giá trị tốt nhất đánh dấu trung tính**: in đậm kèm nhãn xám "Tốt
nhất" (`Badge` `shape="tag"` tông mặc định, `bestPlanMetrics`) — không tô xanh lá / đỏ cho tốt / xấu; chỉ số mà các phương án bằng nhau, hoặc
có phương án không có số, thì không đánh dấu; hoà — kể cả hai số khác nhau mà viết ra giống nhau — thì đánh dấu mọi phương án hoà (nhóm Tham khảo không
có "tốt nhất"). Phương án xếp ít kiện hơn chỉ được đánh dấu ở lượng hàng (kiện xếp được, lấp đầy thể tích, tải trọng): thùng thiếu hàng thì tự ngắn,
nhẹ và ít kiện dễ đổ hơn; một câu dưới bảng nói vậy (`comparePlanMetrics` → `uneven`). Câu "hơn ở đâu" của thẻ (`planLeads`) chỉ nói chỉ số phương án đứng đầu trong bảng; bảng không so được chỉ số nào thì thẻ không có câu
đó. **MOCK RESULT ghi một lần cho cả nhóm chỉ khi mọi phương án trong nhóm đều là kết quả mock**; lẫn lộn thì ghi ở từng thẻ, từng cột. Phương
án thiếu kiện nói vì sao kèm mã kiện (`PlanUnfitNotice`) và không duyệt được. Màn **không có nút primary**: mỗi thẻ một nút phụ "Mở trong Planner", duyệt ở Planner; thẻ của phương án
đã duyệt mang nhãn cyan "Đã duyệt" và liên kết tới bản đã duyệt. Không có `lan-chay` thì là **mọi phương án đã lưu** của chuyến (D-37, `RevisionComparison`): `RevisionPicker` chọn một
bản — gom theo lần chạy —, nút primary duy nhất "Mở trong 3D" mở bản đang chọn, dưới là cùng `PlanMetricsTable` và phần gập "Thiết lập đã chạy"; bản duyệt
giữ nguyên chỗ xếp của phương án gốc thì không có cột riêng. Lối chạy tối ưu ở cả hai dạng chỉ có khi chuyến còn lập kế hoạch và người xem có
`optimization.run`.

## Mục 9 · Nối backend

- **Chuyến** (`trips`; `trips-backend-api.ts`, DTO ở `trips-dto.ts`): mã chuyến (`tripCode`) là mã trên URL như Giám sát; Chi tiết chuyến tìm
  `GET /api/trips?search=` rồi `GET /api/trips/{id}/detail` theo mã số.
  Tiến trình trên dải trời (`backendTripProgress`) đọc mốc "Tối ưu", "Duyệt phương án" từ phương án xếp hàng: trạng thái Đã lập kế hoạch không nói đã duyệt. Ghi (`trip-edit-backend-api.ts`, theo `trips.edit`): form sửa
  `/chuyen/:mã/sua` (`BackendTripEditPage`, `PATCH /api/trips/{id}`: tên, ngày giờ xuất phát, xe, tài xế, kho xuất phát — chỉ gửi trường
  đã đổi, `backend-trip-edit.ts`; máy chủ chỉ sửa chuyến Nháp và Đã lập kế hoạch, trạng thái khác thấy một dòng lý do; máy chủ không trả mã
  kho nên ô kho mặc định "Giữ kho hiện tại"), "Đổi xe" ở Chi tiết chuyến cho chuyến Đã lập kế hoạch (`ChangeVehicleDialog`, như ở Planner),
  huỷ kèm lý do (`POST …/cancel`; Chi tiết chuyến máy chủ hiện lý do huỷ và số kiện thành Hoàn trả `cancelReturnedCount`) — cả chuyến Đang
  vận chuyển: hộp huỷ đọc `GET /api/trips/{id}/exceptions`, không còn sự cố `OPEN` / `ESCALATED` thì nút huỷ mờ kèm lý do (máy chủ 409
  `TRIP_CANCEL_NEEDS_OPEN_EXCEPTION`), huỷ xong toast nói số kiện thành Hoàn trả —, gỡ yêu cầu giao (`DELETE …/delivery-requirements/{rid}`). **Thứ tự điểm giao** (`stop-order-api.ts` → `useStopOrder`; cùng khối
  "Ba cách, một chỗ" với kho mẫu — mục "Dữ liệu dùng chung và tối ưu" —, `BackendTripRouteSection` → `ServerStopOrderPanel`): "Chốt thứ tự" gửi
  `POST /api/trips/{id}/confirm-stop-order` (`{ stopIds }`: mã số của mọi điểm, mỗi điểm một lần, theo thứ tự giao; cần `trips.edit` và `routes.optimize`,
  chuyến Nháp hoặc Đã lập kế hoạch; chờ tối đa 30 giây: lệnh có thể chờ khoá chuyến khoảng 8 giây rồi chờ dịch vụ bản đồ tới 10 giây). Chốt xong chuyến là Đã lập kế hoạch **dù không có
  tuyến**: `warnings` (`MISSING_STOP_COORDINATES`, `ROUTE_SERVICE_UNAVAILABLE`, mã lạ là một câu chung) thành lý do chưa có quãng đường và giờ đến
  (`NoRouteNotice`; tải lại trang thì suy từ điểm và kho xuất phát chưa có toạ độ), "Tính lại giờ đến" gửi lại đúng thứ tự đang lưu. Máy chủ từ chối 400
  `STOP_ORDER_INVALID` (điểm giao vừa đổi ở nơi khác, câu `stopOrder.invalid`) hay 409 `TRIP_NOT_EDITABLE` thì màn đọc lại chuyến. Phương án xếp hàng có lỗi thời
  hay không chỉ đọc cờ `loadPlansMarkedStale`, không suy từ `orderChanged`. **Không nhận được trả lời** (mất mạng, hết giờ chờ, 502 / 503 / 504 không kèm mã —
  `isUnansweredApiError`) không phải là thất bại: màn đọc lại chuyến rồi nói đúng điều đọc được (đã chốt, chưa chốt, không còn chốt được, hay chưa biết — `StopOrderDoubt`), có nút
  "Đọc lại chuyến", và **không tự gửi lại lệnh**. Chỉ nói đã chốt khi chuyến đọc lại là Đã lập kế hoạch với đúng thứ tự vừa gửi: chuyến đã sang kho hay đã huỷ
  thì thứ tự trùng cũng không nói vậy, mà nói vì sao hết sửa được (`stopOrder.doubt.closed`: kho đã soạn hàng, chuyến đã huỷ, lý do khác) — chuyến đã huỷ hay xe đã rời kho không còn khối thứ tự thì câu đó, và lý do máy chủ từ chối `TRIP_NOT_EDITABLE`, nằm ngay dưới tiêu đề sơ đồ tuyến (`StopOrderClosing`). "Tính lại giờ đến" gửi đúng thứ tự đang lưu nên chỉ nói đã có hay vẫn chưa có giờ đến khi lần đọc lại thành công; đọc lại lỗi thì nói chưa biết. Đã chốt một thứ tự khác khi chuyến đang có phương án xếp hàng thì nói luôn phương án đó đã lỗi thời, kể cả khi danh sách
  phương án chưa đọc lại được. Chưa đọc được danh sách phương án (`useLoadPlanState` là `unknown`) thì coi như có và hỏi trước khi chốt, cả chuyến Nháp. Đọc lại chuyến lỗi tạm thời thì Chi tiết chuyến giữ thông tin của lần đọc trước kèm một dòng nói vậy. "Tối ưu tuyến" chỉ sinh
  đề xuất A · B · C; thẻ "Phương án tuyến" và trang So sánh tuyến chỉ hiện các đề xuất có nhãn đó (`proposalsOf`, `route-proposals.ts`) — tuyến máy chủ
  tính cho thứ tự tự chốt, hay bản đổi đường khi xe đang chạy, không phải một lần tối ưu. Duyệt một đề xuất (`ApproveRoutePlanButton`, ở cả hai màn; nút chỉ
  có khi chuyến còn sửa được) gọi `POST /api/route-plans/{id}/approve`. Máy chủ luôn làm phương án xếp hàng lỗi thời khi duyệt tuyến nên app hỏi đúng một lần
  trước khi gọi: đề xuất đổi thứ tự thì bằng hộp so thứ tự cũ / mới, cùng thứ tự mà chuyến còn phương án xếp hàng hiệu lực thì bằng hộp xác nhận ngắn; không có
  gì đổi hay mất thì duyệt ngay. Lần tối ưu tính theo danh sách điểm giao cũ (chuyến vừa thêm hay bớt điểm — `isOutdatedRun`) thì mọi nút duyệt của nó mờ kèm
  một câu lý do; chuyến không còn tuyến nào đang dùng thì không đề xuất nào mang nhãn "Đã duyệt" và duyệt lại được.

  **So sánh theo lần chạy** (`BackendRunComparisonPage` → `BackendRunPlanCard`): dải lần chạy `BackendRunStrip` (một câu xếp được bao nhiêu kiện, nút chạy
  lại; hạng của gói, thời gian tính của job, thuật toán và thời gian của từng phương án trong phần gập "Chi tiết lần chạy"); dưới đó một tới ba thẻ theo thứ tự trong lần chạy, mỗi thẻ bốn hàng trên lưới con từ `lg` để các thẻ thẳng
  hàng, dưới `lg` một cột: đầu thẻ (chữ cái, tên phương án theo `planType`, một câu nó ưu tiên gì, tối đa một nhãn: "Đã duyệt", hay số kiện chưa xếp khi thẻ không có phần lý do) · ảnh
  cách xếp · phương án hơn ở đâu, "Cách xếp kế tiếp" và "Phương án thiếu kiện" (`PlanUnfitNotice` từ `unfit`: xe chắc chắn không chứa hết, hay chưa tìm ra cách xếp
  hết trong thời gian tính, kèm lý do; phương án cũ không có `unfit` thì tóm tắt mã ràng buộc) · nút "Mở trong Planner". Ảnh `ThumbnailFrame` dựng từ chỗ xếp thật trong lòng thùng của xe phương án được tính cho
  (`server-plan-thumbnail.ts`; xe đọc ở `run-vehicles-api.ts` — `/api/vehicles/{id}/config`, phương án không ghi xe thì xe của chuyến; đọc lỗi
  chỉ mất ảnh). Dưới các thẻ là bảng chỉ số `PlanMetricsTable`, cùng thành phần với màn So sánh kho mẫu (mục 6), đúng số `planMetrics` máy chủ trả,
  không MOCK RESULT; phương án không có bảng (chỉnh tay, chưa xếp được kiện nào, phương án cũ — `missingMetricsReason`) có một câu nói vì sao, không
  số 0. Mỗi phương án mang `algorithmName` — thuật toán đã tạo ra nó (`EP_DBLF`, `GA`, `SA`,
  `EP_LUMO_R1_1`, `LUMO_R1`, `LUMO_R1_1`, `LUMO_R2`; phương án cũ là mã của job) — và `runAlgorithm`, hạng của gói ghi ở job (job cũng trả
  `runAlgorithm`); tên đọc được ở `server-algorithms.ts` (nhánh `serverPlans.algorithms`, mã lạ hiện nguyên mã, không "(mock)") và chỉ hiện
  ở "Chi tiết lần chạy" của So sánh, phần gập cuối lịch sử (`BackendRunHistoryCard`) và hộp chạy của Thiết lập tối ưu. Planner dựng scene từ `GET /api/trips/{id}/load-plans` (`backend-plan-scene.ts`, không MOCK RESULT,
  số máy chủ không trả thì bỏ: tải trục tính ở FE, thời gian chạy của bản chỉnh tay, kích thước kiện chưa xếp khi máy chủ không
  trả; mức hạn từng điểm đọc `plannedArrival` của tuyến máy chủ, không MOCK RESULT; kiểu thân xe là `bodyStyle` của cấu hình xe đã đọc — xe
  của phương án khi khác xe hiện tại, không gọi thêm) và Duyệt bằng
  `POST /api/load-plans/{id}/approve` (điều phối viên, chuyến Đã lập kế hoạch). Phương án máy chủ đánh dấu `stale` (đổi xe, đưa / gỡ yêu cầu
  giao) có thanh lỗi thời, nút Duyệt mờ kèm lý do, không chỉnh tay; máy chủ từ chối `PLAN_STALE`. Phương án mang xe của lần chạy
  (`vehicleId`): khác xe hiện tại của chuyến (đã đổi xe) thì Planner đọc `GET /api/vehicles/{id}/config` và vẽ phương án trong chính xe đó,
  thanh lỗi thời nói tên xe; máy chủ không biết xe (phương án cũ) hay đọc xe đó lỗi thì kiện không vừa thùng xe hiện tại không được vẽ
  (`planShownOn`). **Chỉnh tay** (`plans.approve`, chuyến Đã lập
  kế hoạch, chưa lỗi thời): constraint engine dựng từ chính các chỗ xếp (`engineInputOf`: mỗi chỗ xếp một instance; hướng xoay được là
  `allowedRotations` máy chủ trả cho từng chỗ xếp theo cờ xoay của loại kiện và `upright_only` của kiện, luôn gồm hướng đang dùng — không có
  loại kiện thì không xoay). Phương án **còn kiện chưa xếp** (`complete: false` hoặc còn `unplaced`,
  `isIncompletePlan`) vẫn hiện và chỉnh tay được nhưng không duyệt được, kể cả bản chỉnh: nút Duyệt mờ kèm số kiện thiếu, máy chủ từ chối 409
  `PLAN_INCOMPLETE`. "Duyệt bản chỉnh" chỉ chặn lỗi ràng buộc **mới** do bản chỉnh gây ra (`backend-edit-approval.ts`)
  rồi gửi `POST /api/load-plans/{id}/approve-edits` (`placements[{placementId, posX, posY, posZ, rotationType}]`, `pinnedPlacementIds` chỉ khi
  đổi ghim): máy chủ kiểm lại (hướng xoay — `MANUAL_EDIT_ROTATION_NOT_ALLOWED`, kích thước xếp tính lại từ kích thước thật của kiện —, lòng thùng,
  chồng lấn, chỗ đỡ ≥ 70 %, tải trục — `MANUAL_EDIT_*`), tính lại trọng tâm, tải trục và lưu một bản duyệt mới `manuallyEdited` — giữ `planType` của
  phương án nguồn, không có `planMetrics` —, màn mở bản đó (`?revision=`). **Đổi xe** ở góc khung 3D (`trips.edit`, chuyến Đã lập kế hoạch) dùng `ChangeVehicleDialog` với
  `GET /api/trips/{id}/vehicle-choices` (xe kèm lý do cùng mã với `vehicleFit`) và `PATCH /api/trips/{id}` (`trip-vehicle-backend-api.ts`) — máy chủ có gợi ý xe thì
  hộp đọc gợi ý xe thay `vehicle-choices` (mục "Gợi ý xe" dưới).

  `TRIPS_CAPABILITIES` vẫn bỏ phương án trên danh sách, kiện, tên tuyến; lệnh ghi khác từ chối `NOT_SUPPORTED`. **Báo cáo chuyến**
  (`ServerTripReportPage`, `server-trip-report-api.ts`): `GET /api/trips/{id}/report` (điều phối viên, quản lý công ty) cho chuyến đã giao hoặc
  huỷ lúc đang vận chuyển (`cancelledFromStatus` của Chi tiết chuyến; khác là `TRIP_REPORT_NOT_AVAILABLE`), cùng bố cục với bản kho mẫu,
  không MOCK RESULT (trừ tuyến thay thế); ô "Thời gian giao" theo `deliveryMinutes` (chuyến cũ không ghi giờ xe rời kho là `null` — không
  có ô), cột Hoàn tất ghi `completedAt` của từng điểm (máy chủ cũ: đã xong hay chưa), bảng đối chiếu tách Quét QR / Gõ mã theo
  `verificationMethods` (máy chủ cũ: một cột "Bằng nhãn"), chuyến huỷ lúc đang chạy nói số kiện hoàn trả (`cancellation.returned`); nút "Báo cáo chuyến" ở Chi tiết chuyến máy chủ cho mọi người xem được chuyến. Vị trí xe ở Chi tiết chuyến (`liveMonitoring`) và nút mở chuyến của Giám sát chỉ có khi
  `trips` và `monitoring` cùng nguồn.
- **Gợi ý xe** (theo nhóm `trips`, Review 3 giai đoạn 5; kiểu và luật thuần `trips/vehicle-suggestion.ts`, DTO `vehicle-suggestion-dto.ts`, lớp mạng
  `vehicle-suggestions-api.ts` → `useVehicleSuggestionsQuery.ts`, phần vẽ chung `VehicleSuggestionParts.tsx`; nhánh từ điển `vehicleSuggest`). Máy chủ chạy
  ba lớp: lớp 1 lọc nhanh (xe rảnh ở kho xuất phát; tải trọng, thể tích, kiện không lọt), lớp 2 xếp thử theo thể tích thùng tăng dần, lớp 3 trong job
  tối ưu gói Toàn diện AI. App vẽ đúng điều máy chủ trả: thứ tự xe như máy chủ, kết luận `verdict` một dòng (`RECOMMENDED` · `NOT_FOUND` "chưa tìm ra" ·
  `CANNOT_FIT` "chắc chắn không vừa" · `NO_VEHICLE` · `UNCHECKED` "chưa xếp thử" — hai câu giữa là hai chuyện khác nhau; máy chủ xếp thử lâu nên app chờ tới 40 giây, `SUGGEST_TIMEOUT_MS`), nhãn kết quả từng xe
  ("Nhỏ nhất xếp đủ", "Xếp đủ", "Chưa xếp thử", "Xếp thử n / m kiện"), xe bị loại mờ kèm lý do bằng chữ (thể tích, khối lượng, tải trục dùng câu của hộp Đổi xe; kiện không lọt là câu riêng đếm theo **kiện** — máy chủ đếm theo kiện, hộp Đổi xe của kho mẫu theo dòng kiện; `PACKING_CANNOT_FIT` không tham số là "chắc chắn không chở được hết hàng", khác `PACKING_SHORT` "xếp thử không đủ"); mã lý do lạ hay tham số sai dạng thành một câu chung,
  xe bị loại không bao giờ chọn được dù máy chủ gửi gì, không mã thô nào lên màn. Lời từ chối `VEHICLE_CANNOT_CARRY_CARGO` (tạo chuyến, gán yêu cầu
  giao, đổi xe) đọc `errors.issues` thành cùng các câu đó (`cargoRefusalOf`, `CargoRefusal`). Kho mẫu không có gợi ý xe (D-20).
  **`/chuyen/moi` bản máy chủ** (`BackendTripCreateGate`): mở màn không gọi `POST /api/trips/vehicle-suggestions`, chỉ hỏi khi đã có kho và ít nhất một
  yêu cầu; lượt hỏi đó gặp 404 không mã / 405 (máy chủ cũ, `NOT_SUPPORTED`) thì chuyển sang form cũ `BackendTripFormPage` chọn xe từ
  `departure-choices`. Màn mới (`BackendTripCreatePage`): (1) tên, ngày giờ, tài xế (không ô xe) · (2) kho
  xuất phát và kho về · (3) `TripRequirementPicker`: yêu cầu đang chờ, chưa vào chuyến, cùng vùng với kho xuất phát (yêu cầu chưa đủ kiện mờ kèm lý
  do), thứ tự giao sắp bằng nút lên / xuống — là thứ tự điểm giao · (4) `NewTripVehicleSection`: gợi ý xe hỏi lại khi kho, danh sách hay thứ tự đã
  đứng yên 600 ms (`useSettledKey`; khoá đổi thì lượt cũ bị huỷ qua `signal`). Xe chọn sẵn (`nextVehiclePick`): `RECOMMENDED` → xe nhỏ nhất xếp đủ,
  `UNCHECKED` → xe chọn được đầu danh sách, kết luận khác không chọn sẵn; người dùng đã tự chọn thì giữ, xe đó không còn chọn được thì bỏ chọn kèm
  một câu và không chọn xe khác thay. Chỉ cho tạo khi xe đã chọn nằm trong danh sách mới nhất; `POST /api/trips` gửi `requirementIds` theo thứ tự
  (một giao dịch ở máy chủ). **Chi tiết chuyến** (Nháp / Đã lập kế hoạch có điểm giao, `trips.edit`): thẻ `TripVehicleSuggestionCard` đọc `GET
  /api/trips/{id}/vehicle-suggestions` (khoá `['trips', tripId, 'vehicle-suggestions']`, nên gán / gỡ yêu cầu, đổi xe làm mới nó): xe đang dùng là xe
  nhỏ nhất xếp đủ thì một dòng; không thì nêu xe gợi ý, tình trạng xe đang dùng và nút phụ "Đổi xe". Xe đang dùng đã có phương án xếp đủ còn hiệu lực thì
  phương án đó thắng lượt xếp thử nhanh: một dòng nói vậy, chỉ mời đổi khi xe gợi ý nhỏ hơn; câu kết luận không khuyên nâng gói. Thân dạng cũ (`current` / `smaller` /
  `larger`) hay không có đường dẫn: không thẻ, hộp Đổi xe về `vehicle-choices`. **So sánh `?lan-chay=`** (`RunVehicleOffers`, phương án còn hiệu
  lực, chuyến Nháp / Đã lập kế hoạch): job có `smallerVehicle` → khối "Xe nhỏ hơn cũng xếp đủ" (tên, n / n kiện); phương án đầy nhất thiếu kiện →
  khối xe lớn hơn kế tiếp chọn được (`nextLargerVehicle`, G11: lớn hơn xe đang dùng, nhỏ nhất theo thể tích, tải trọng, tên); nút phụ "Đổi sang xe
  này" (`trips.edit`) hỏi lại trước, nói phương án hiện tại sẽ lỗi thời, đổi xong toast có lối tới Thiết lập tối ưu.

## Mục 9 · Kho kiện, yêu cầu giao, loại hàng

**Kiện Đã nhập đưa thẳng vào chuyến** (FE-4b-05, D-68): `addTripPackages(tripId, packageIds, target)` (điểm đang có hoặc điểm tay mới),
`removeTripPackage`, `listTripPackages` (kèm đường vào chuyến `REQUIREMENT | POOL | TRIP`) ở `db-trip-pool.ts`; kiện phải `IMPORTED`, không cờ,
không thuộc yêu cầu nào; sang `ASSIGNED`, không có hạn; bỏ khỏi chuyến về `IMPORTED`. Liên kết dòng mang `fromPool`: sửa dòng chỉ đổi `stopId`
của kiện, không ghi đè mã, kích thước, điểm đến. Lớp API `trips/trip-pool-api.ts` → `useTripPoolQuery.ts` (khoá `['trips', tripId,
'pool-packages']`); Chi tiết chuyến có thẻ "Kiện đưa thẳng từ kho kiện" và hộp thoại `PoolPackagePicker` (ô chọn điểm chỉ liệt kê điểm tay).
Nhật ký: `trip.packagesAdded`, `trip.packageRemoved`.

## Mục 9 · Đối chiếu kiện, soạn → xếp → giao, huỷ chuyến

- **Báo cáo chuyến** (FE-6-14; `tripReport(trip, plan, { exceptions, reroutes })`, thuần): mỗi điểm giao có giờ đến dự kiến của tuyến
  (`routePlan`), giờ đến thật (`arrivedAt`), hạn giao kèm mức hạn — đã đến thì "Đến kịp hạn" / "Đến trễ hạn" theo giờ đến thật, chưa đến thì
  mức hạn của tuyến — và số kiện hoàn trả; thêm số kiện đã soạn, bảng cách đối chiếu theo bước (lần đối chiếu mới nhất của từng kiện), xác
  nhận tay kèm người gửi và người duyệt, sự cố cấp chuyến, tuyến đã đổi (`listTripReroutes`, MOCK RESULT), lý do chở chung khác loại hàng.
  Chuyến bị huỷ lúc đang vận chuyển: kiện của điểm chưa hoàn tất tính là hoàn trả, "đã giao" chỉ tính điểm đã hoàn tất. Menu thao tác hiện
  mục "Báo cáo chuyến" cho **mọi người xem được chuyến** (quản lý công ty mở từ đây) khi chuyến đã giao hoặc bị huỷ lúc đang vận chuyển; sửa,
  đổi xe, huỷ vẫn theo `trips.edit`. Bản in: chữ dài xuống dòng (`print:line-clamp-none`), không cắt.

## Mục 9 · Dữ liệu dùng chung và tối ưu

- **Đổi xe của chuyến Đã lập kế hoạch** (FE-5b-08, D-80). Hàm thuần `vehicleFit(xe, dòng kiện)` (`domain/constraints/vehicle-fit.ts`) trả mã + tham
  số, chỉ kiểm **điều kiện cần** trên tổng hàng (không xếp thử): `CARGO_TOO_LARGE` (dòng kiện không có hướng đặt nào vừa lọt cửa kèm clearance
  vừa nằm trong lòng thùng), `CARGO_VOLUME_EXCEEDED`, `CARGO_WEIGHT_EXCEEDED` là **lỗi** (tải trục là số tham khảo, không loại xe;
  `AXLE_CAPACITY_EXCEEDED` chỉ còn khi máy chủ chạy luật cũ gửi về); loại hàng là **cảnh báo** của
  luật phân tách hàng (`REFRIGERATION_MISSING`, `HAZARDOUS_VEHICLE_REQUIRED` — hiện ở dòng xe, không khoá xe). Kho: `changeTripVehicle(tripId,
  vehicleId)` (`db-trip-vehicle.ts`) từ chối theo thứ tự — chuyến đã sang pha vận hành `TRIP_LOCKED`, còn Nháp `TRIP_NOT_PLANNED`, xe của công ty
  khác `FORBIDDEN_COMPANY`, trùng xe đang dùng `VEHICLE_UNCHANGED`, đang bảo dưỡng `VEHICLE_IN_MAINTENANCE`, đang chạy chuyến khác `VEHICLE_BUSY
  { vehicleId, tripId }`, có lỗi `vehicleFit` (trên xe đã ghép giới hạn của loại xe) `VEHICLE_UNFIT { vehicleId, reasons }`. Đổi xong
  `inputVersion` tăng — **mọi phương án của chuyến lỗi thời**, bản đã duyệt cũng phải tối ưu lại rồi duyệt; điểm giao không đổi nên thứ tự đã chốt, `routePlan`
  và trạng thái Đã lập kế hoạch giữ nguyên. Nhật ký `trip.vehicleChanged { fields: 'vehicleId', before, after }` — mang `fields` như
  `trip.updated` để thanh lỗi thời (`staleReason`) đọc được lần đổi xe. Lớp API `trips/trip-vehicle-api.ts` (`changeTripVehicle`,
  `fetchVehicleChoices` — mọi xe kèm trạng thái và `vehicleFit`) → `useTripVehicleQuery.ts`, khoá `['trips', tripId, 'vehicle-choices']`
  (`staleTime: 0`); đổi xe làm mới `['trips', tripId]`, `['trips', 'list']`, `['dashboard']`, `['warehouse']`. UI: `ChangeVehicleDialog` theo
  `trips.edit` — mở từ mục "Phương tiện" và menu "Thao tác" của Chi tiết chuyến, và từ góc khung 3D của Planner (mục 7); mọi xe của công ty hiện
  kèm chip trạng thái, xe chọn được đứng trước, xe không chọn được **mờ kèm lý do ngay tại dòng** (xe đang dùng, đang phục vụ chuyến nào, bảo
  dưỡng, từng lỗi `vehicleFit` — nối vào ô chọn bằng `aria-describedby`); hộp thoại nói trước việc phương án sẽ lỗi thời. Chuyến **Nháp** vẫn
  đổi xe ở form sửa chuyến ("Đổi xe" của mục Phương tiện là liên kết tới form) — `updateTrip({ vehicleId })` chưa kiểm `vehicleFit`.
- Chi tiết chuyến chỉ cho sửa khi `can('trips.edit') && phase === 'planning'` (LM-088); form sửa chuyến cũng chỉ mở ở `planning` và `updateTrip`
  từ chối `TRIP_LOCKED` ở mọi pha khác — như máy chủ chỉ sửa chuyến Nháp và Đã lập kế hoạch (D-45). Lý do khoá hiện bằng `TripLockBanner` (chi tiết chuyến, Thiết lập tối ưu). Hộp thoại mở từ mục `DropdownMenu`
  dùng `modal={false}` cho menu để focus về đúng hộp thoại.
- **Chi tiết chuyến tự đọc lại** khi chuyến Đang xếp hàng hoặc Đang vận chuyển (`live-trip-refresh.ts`): truy vấn chi tiết — kho mẫu
  `useTripDetailQuery`, máy chủ `useBackendTripDetailQuery` (`['trips', tripId, 'backend-detail']`) — có `refetchInterval` 30 giây theo trạng thái đọc
  được và `refetchOnWindowFocus`; thẻ "Xác nhận tay chờ duyệt" và "Kiện kho báo thiếu" nhận `live` để đọc lại cùng nhịp. Trạng thái khác: không
  nhịp nào (mặc định của app vẫn không đọc lại khi focus).
