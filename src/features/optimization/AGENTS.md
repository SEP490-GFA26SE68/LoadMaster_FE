# Luật: thiết lập và chạy tối ưu (`src/features/optimization/`)

Đọc khi sửa code trong `src/features/optimization/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 6 · Không bịa số (LM-052, D-20)

- **Hộp chạy và So sánh của máy chủ** chỉ hiện số máy chủ trả, của chuyến hoặc của đồng hồ: đồng hồ neo theo `elapsedMs` của job (không có
  thì đếm từ lúc hộp thoại thấy job chạy, không đếm lúc còn chờ), không bao giờ lùi; ảnh cách xếp và thanh tải trục chỉ khi có xe và chỗ xếp
  đủ số — thiếu thì không vẽ gì, không khung rỗng. Thời gian tính từ 1.000 ms viết bằng giây một chữ số lẻ ("60,0 giây" · "60.0 s"), dưới đó
  bằng ms (`computation-time.ts`).

## Mục 9 · Nối backend

  Chưa có đề xuất nào thì Chi tiết chuyến không vẽ thẻ "Phương án tuyến"; ở trang So sánh tuyến, câu chỉ tới nút "Tối ưu tuyến" chỉ dành cho người còn duyệt được tuyến của chuyến; người khác, hay chuyến đã sang kho, thấy
  câu ngắn `trips.routePlans.emptyView`. Thiết lập tối ưu chặn chuyến còn Nháp ("Chưa chốt thứ tự điểm giao", lối về Chi tiết chuyến). **Phương án xếp hàng** (`load-plans-backend-api.ts`, DTO ở `load-plan-dto.ts`): Thiết lập tối ưu gửi
  `POST …/optimize-loading` (một lần chạy, trừ credit một lần theo giá máy chủ, một tới ba phương án khác cách xếp, nhãn A · B · C theo thứ tự trong lần chạy) rồi đọc lại `GET /api/trips/optimization-jobs/{jobId}` bằng
  `refetchInterval` tới khi xong — `NO_SOLUTION` / `FAILED` nói không trừ credit khi máy chủ báo đã hoàn; nút "Kiểm tra lại trạng thái" chỉ có khi job chưa kết thúc. Máy
  chủ từ chối trước khi chạy vì kiện sai Hướng đặt (400 `PACKAGE_ORIENTATION_INVALID`, `errors`: `packageCodes` ≤ 50, `invalidCount`; không job, không
  credit) là lời từ chối dứt khoát như 402 (`isDefinitiveRejection`: bỏ khoá, lần bấm sau là khoá mới); màn nói số kiện, tối đa năm mã — mỗi mã là liên
  kết `/kien-hang?q=<mã>` khi có `packages.view` — rồi "và n kiện khác" (`OptimizationRejection`, tham số sai dạng thì câu chung); job kết thúc với
  `PACKING_PROFILE_ORIENTATION_INVALID` thì banner bảo kiểm ô "Hướng đặt" ở Kho kiện; job dừng vì thứ tự điểm giao vừa đổi (`failureCode` `STOP_ORDER_CHANGED`)
  hoặc vì hàng hay xe của chuyến vừa đổi (`TRIP_INPUT_CHANGED`; cả hai được hoàn credit) có câu riêng nói không trừ credit và bảo chạy lại (`getBackendJobStatusKey(status, failureCode)`) —. **Sức chở** (`capacity-check.ts` thuần, `capacity-check-api.ts`
  → `useCapacityCheckQuery`, khoá `['trips', tripId, 'capacity-check']`): thẻ "Sức chở" của Thiết lập tối ưu đọc `GET /api/trips/{tripId}/capacity-check`
  (máy chủ cũ 404: không thẻ) — mỗi số một thước đo (`CapacityMeasure`): tổng hàng (thể tích, khối lượng "75,7 / 25,7 m³" kèm chữ "Vượt") và sàn của kiện không
  chồng được so với xe, đúng số máy chủ trả, không MOCK RESULT; app chỉ biết `CARGO_VOLUME_EXCEEDS`, `CARGO_WEIGHT_EXCEEDS`, `NON_STACKABLE_FLOOR_EXCEEDS` (`CAPACITY_ISSUE_CODES`), mã
  khác bị bỏ. **Không issue nào chặn chạy**, dù máy chủ gửi mức nào: banner nói vẫn chạy được nhưng phương án sẽ thiếu kiện và chưa duyệt được, kèm
  cách sửa (chia chuyến, xe lớn hơn); issue mà máy chủ không trả đủ số để vẽ thước đo thì banner nói bằng câu. Lời từ chối 400 `MUST_LOAD_EXCEEDS_VEHICLE` (`errors` cùng dạng kiểm sức chở; không job, không credit) là lời từ chối dứt
  khoát như hướng đặt, cả ở thẻ của Lumo; màn nói các số của `errors`, đọc không được thì câu `apiErrors`. Job `NO_SOLUTION` (hộp chạy, bảng hành
  động của Thiết lập tối ưu, màn So sánh `?lan-chay=`) có `NoSolutionReasons`: issue của kiểm sức chở **hiện tại** là "lý do có thể (theo dữ
  liệu hiện tại của chuyến)", không issue nào thì một câu chung. Xong thì mở So
  sánh `?lan-chay=<jobId>` (`…/plans`). **Hộp chạy** (`BackendRunDialog` → `BackendRunProgress`): job trả thêm `elapsedMs` và `progress`
  (`stage` `BUILDING | IMPROVING | SELECTING | SAVING`, `algorithm`, `layoutsTried`, `totalPackages`, `bestPlacedCount`, `bestVolumePercent`; máy chủ
  mới thêm `layoutsPlanned`, `bestUsedLengthCm`, `activity`, `search` — số lượt, giây đã tìm, giây được tìm, cách tốt nhất —, `trace`, `layoutSeq`;
  đọc ở `job-progress-dto.ts`, giá trị lạ bị bỏ từng trường, máy chủ không trả thì **bỏ dòng**, không 0 hay "—"). Trái là sân khấu và đường kết quả
  (mục 6 "Hình của hộp thoại chạy tối ưu"), phải là các bước, thanh giây tìm và đầu vào của lần chạy (số kiện, số điểm giao, xe, credit — truy vấn
  đọc ở **màn** rồi truyền qua prop: hộp không tự gọi `useQuery`); dưới 1.024 px một cột, dưới 768 px là tờ trượt từ đáy và các bước gộp thành
  "Bước n / m" bấm mở. Hộp không cuộn ở 1.366 × 768, cao tối đa 680 px, và từ 1.024 px giữ **một chiều cao** từ lúc mở tới cảnh kết
  (`RUN_BODY_HEIGHT` của `run-layout.ts`; hình trong thẻ kết quả lấy phần còn lại, chân hộp không xuống hàng). `e2e/optimization-run-dialog.spec.ts`
  đo ở 1.366, 1.440, 768, 390 px, cả với tên xe và mã lần chạy dài như máy chủ thật (`LONG_NAMES`). Đồng hồ `mm:ss` so `timeLimitSec` kèm thanh dừng ở đầy, quá giới hạn thì "đang hoàn tất"
  (`run-clock.ts`, `RunClock` — mỗi nhịp chỉ vẽ lại đồng hồ, thanh nhích thẳng theo giây); các bước suy từ trạng thái + `progress.stage` (`server-run-steps.ts`:
  chờ → xếp thử → tìm cách tốt hơn — chỉ khi máy chủ báo `IMPROVING` — → chọn phương án → kiểm và lưu; `activity` `SMALLER_VEHICLE` thêm bước thử xe
  nhỏ hơn; không có `progress` thì chỉ "chờ" → "tính các phương án"), bước đang chạy có một câu; vừa xong mà phương án còn đang đọc thì hình và số
  đứng yên ở lần đọc cuối (`liveProgress`), mọi bước đã xong — không quay về hình "không xác định"; số sống đếm lên tới đúng số máy chủ trả
  (`useCountUp` ghi thẳng DOM, chỉ ở khung con số đổi; giảm chuyển động thì đặt thẳng). Vùng `role="status"` duy nhất là câu trạng thái, thêm tên bước — chỉ đổi theo bước,
  không theo đồng hồ hay số sống. **Nhịp đọc job** (`run-poll.ts`): 1 giây cho 15 lần đầu rồi 2 giây; mất mạng thì nói đang thử lại, năm lần liên tiếp
  thì dừng kèm nút kiểm tra lại. Trình duyệt tự biết mất mạng thì TanStack Query tạm dừng lần đọc chứ không hỏng: `isPaused` cũng là "đang thử lại";
  bấm chạy lúc đó thì báo ngay (`networkMode: 'always'`), không giữ lại để tự gửi khi có mạng. Đóng hộp không dừng lần chạy: màn có dải "Đang chạy" kèm đồng hồ và nút mở lại (`RunBackgroundBar`), con trỏ về nút đó — không
  có dải thì về nút chạy (`run-focus.ts`; hộp không có `Dialog.Trigger` nên Radix không tự trả con trỏ); mở lại màn khi
  lần chạy trước **đã xong** thì chỉ có dòng "Lần chạy gần nhất đã xong" (nói thêm khi còn kiện chưa xếp được) kèm lối sang So sánh, không tự mở hộp
  hay tự chuyển màn. Thẻ hành động phía trên dải (`summarized`) không liệt kê phương án — thẻ "Phương án xếp hàng" ngay dưới đã có, và lần chạy không
  có lời giải thì máy chủ vẫn lưu một phương án rỗng —; dải có gì để nói (`runSummary`) thì thẻ cũng không in lại trạng thái. Câu của
  dải là vùng `role="status"`, đồng hồ đứng ngoài vùng đó. Trạng thái của lần
  chạy ở `BackendSetupRun`, không ở màn: một lần đọc job không vẽ lại các thẻ đứng sau hộp, vẽ hộp ở lượt nền (`startTransition`; nút Chạy lại dùng
  `useDeferredValue`) để không khung hình nào chờ cả hộp vẽ xong, và đọc lại chuyến lỗi không gỡ hộp hay cảnh kết đang mở. **Cảnh kết**
  (`RunFinale`, `useRunCompletion`): lần chạy xong trước mắt người xem thì các thẻ phương án nền tối hiện lần lượt, hình dựng từ chỗ xếp thật
  (`finaleWaves`: **mọi kiện của phương án**, không trần số kiện; kiện rơi thành tối đa 12 lượt, mỗi lượt một phần tử chuyển động; trong một lượt
  các mặt cùng màu gộp thành ít `<path>` mà không mặt nào đè sai mặt khác — `facePaths`, có test so từng điểm hình với cách vẽ từng mặt; thùng, tên và số có ngay, kiện của từng thẻ chỉ dựng khi tới lượt thẻ đó, mỗi lượt rơi là một component tự tính hình — `wavePaths` — để không khung nào phải dựng cả một thẻ); nút chính "Xem các phương án" có ngay và nhận focus, hết cảnh thì mở So sánh `?lan-chay=`; giảm chuyển động hay tab ẩn thì mở thẳng; đóng hộp lúc đó thì ở lại màn.
  **Không ra phương án** (`runFailed`: `NO_SOLUTION`, `FAILED`, `TIMEOUT`, `CANCELLED`): hộp ở lại nói lý do, không cảnh kết, không tự sang So sánh —
  dù máy chủ có lưu một phương án rỗng cho `NO_SOLUTION`. Hình thu còn một dải 96 px với số cuối cùng đọc được, riêng `NO_SOLUTION` nhường chỗ cho
  lý do. `FAILED` nói vì sao theo `failureCode` của máy chủ (`runFailureKey`: dừng giữa chừng, không nhận kịp, lỗi khi tính, sai Hướng đặt), cả ở
  thẻ hành động khi mở lại màn; mã lạ thì chỉ "Thất bại", không in mã thô. Dòng "Lần chạy này không trừ credit." chỉ khi `creditStatus` là
  `REFUNDED`; `REFUND_PENDING` thì nói đang hoàn (`runRefund`).
  **Chạy lại tối ưu** (`BackendRerunAction`, trên thẻ lần chạy của So sánh `?lan-chay=`): nút **phụ** "Chạy lại tối ưu · n credit" (n =
  `rerunOptimizationCost` của bảng giá; gói không giới hạn chỉ "Chạy lại tối ưu") gửi `POST …/optimize-loading` thân `{ rerun: true }` — hạt
  giống mới ở máy chủ, các phương án mới, lần chạy đang xem giữ nguyên. Chỉ có nút khi người xem có `optimization.run`, chuyến Đã lập kế hoạch,
  phương án của lần chạy đang xem không `stale` và bảng giá có `rerunOptimizationCost`; hết credit / chưa có gói thì nút mờ kèm lý do của thẻ
  Credit (nút "Chạy tối ưu" của Thiết lập tối ưu máy chủ cũng vậy: hết credit hay chưa có gói thì mờ kèm lý do dưới nút, "Thử lại" không bị khoá, máy chủ vẫn quyết bằng 402); job khác của chuyến chưa xong thì mờ kèm `serverRun.rerun.busy`. Bấm mở hộp xác nhận (tốn n credit · số dư, kết quả có thể giống lần
  trước), rồi hộp chạy `BackendRunDialog` (đầu vào từ `runInputsOf`), xong mở So sánh của job mới; đóng hộp giữa chừng thì ở lại
  màn với cùng dải `RunBackgroundBar` (mở lại hộp, xong thì liên kết sang job mới). Hành động là cùng hành động của chuyến với
  Thiết lập tối ưu (`useBackendOptimizationAction`, mục "INITIAL optimization request identity": khoá lưu trước lời gọi, `request.rerun`
  nằm trong bản chụp nên thử lại từ màn nào cũng gửi đúng thân đó). 409 `OPTIMIZATION_RERUN_NOT_AVAILABLE` (chuyến chưa có lần chạy thành
  công còn hiệu lực / không còn Đã lập kế hoạch) có câu ở `apiErrors`; 402 là `PAYMENT_REQUIRED`. Job trả `rerun: true` thì "Chi tiết lần chạy" có
  dòng "Chạy lại với hạt giống mới"; lịch sử của Thiết lập tối ưu không đọc job nên không có dòng đó. Kho mẫu không có nút.

  **Cảnh báo dữ liệu** của lần chạy: job trả `dataWarnings` (`{ code, packageIds }` — `PACKAGE_TYPE_MISSING`
  kiện chưa gắn loại kiện nên không xoay); `data-warnings.ts` chỉ giữ mã có câu (`DATA_WARNING_CODES`), mã lạ bị bỏ, không hiện mã
  thô. `DataWarningsBanner` (cảnh báo, không chặn) ở hộp chạy của Thiết lập tối ưu (chỉ số kiện) và đầu So sánh `?lan-chay=` (đọc job;
  mã số kiện đổi sang mã in trên nhãn từ chỗ xếp và kiện chưa xếp của các phương án — `packageCodeIndex` —, tối đa năm mã rồi "và n kiện
  khác"; job đọc lỗi thì không có banner); lối sửa theo quyền người xem: Kho kiện (`packages.view`), Loại kiện (`packages.manage`). Mã ràng
  buộc của dịch vụ tối ưu (`unplaced.violatedConstraints`) dịch qua `solverConstraintMessage` (`SOLVER_CONSTRAINT_CODES`, nhánh
  `serverPlans.constraints`), gồm mã của luật vật lý (`FLOOR_LOAD_EXCEEDED`, `LIFO_BLOCKED`…) và mã chỉ còn trong phương án đã lưu từ trước
  (`MUST_LOAD_UNPLACED`, `STACK_PRESSURE_EXCEEDED`…); `backend-plan-scene.ts` đưa mã xếp chồng / thứ tự dỡ về lý do chưa xếp tương ứng.
  **Bảng chỉ số và lý do đặt**: phương án mang `planType` (`GON_NHAT | GOM_DIEM_GIAO | VUNG_NHAT`; `null` là phương án cũ, chỉ có chữ cái),
  `complete`, `planMetrics` (DTO `plan-metrics-dto.ts`, đổi sang `PlanMetrics` của `@/domain/plan-metrics`) và `unfit`. Bảng ở màn So sánh; Planner
  hiện `StopMetricsPanel` và `RestraintPanel` từ cùng số (mục 7), không có `planMetrics` thì nói vì sao thay cho số. Chỗ xếp mang `reasonCodes`
  và số đo (DTO `placement-why-dto.ts`: tỷ lệ đỡ, cách cửa):
  thẻ kiện đang chọn có "Vì sao đặt ở đây" (`PlacementWhySection`, nhánh `serverPlans.why`), dịch **theo mã**, mã lạ bị bỏ, bỏ khi kiện đã dời /
  xoay trong bản chỉnh tay (`resolveEffectiveScene`); máy chủ đo tỷ lệ đỡ thì ô "Tỷ lệ đỡ đáy" nhường chỗ. Máy chủ không trả trường nào thì không vẽ
  phần đó — không 0, không "—". Số của máy chủ, không MOCK RESULT.

### INITIAL optimization request identity (step 2A)

- Numeric backend trips use one `crypto.randomUUID()` per explicit INITIAL action. Persist the action before POST and keep its key/request snapshot for uncertain responses, network errors and 409; never rotate a key on failure.
- `Idempotency-Key` is sent by `createBackendOptimizationJob`. Once `job_id` is known, retry only reads that job. A new action needs a confirmed terminal status and a deliberate user click.
- Session action metadata and backend query keys are scoped by user/company/trip; never store access tokens. Invalid/unavailable session storage blocks new POSTs rather than forgetting an unresolved action.
- One action slot per trip, shared by Setup ("Chạy tối ưu", `keepPinsFromPlanId`) and the Comparison rerun (`rerun: true`, never with pins); both screens use `useBackendOptimizationAction`. The request snapshot carries `rerun`, so a retry from either screen re-sends the same body and key.
- A definitive server refusal that creates no job and reserves nothing — 402, or 409 `OPTIMIZATION_RERUN_NOT_AVAILABLE` / `PLAN_TRIP_NOT_PLANNED` (the trip is still a draft; the server checks it before creating a job) (`isDefinitiveRejection`) — drops the stored action (`clearOptimizationAction`) and shows the app sentence; the next click is a new action with a new key. Every other failure keeps the key.
