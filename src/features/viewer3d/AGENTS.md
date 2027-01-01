# Luật: khung 3D và Planner (`src/features/viewer3d/`)

Đọc khi sửa code trong `src/features/viewer3d/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.
Xem thêm — Planner bản máy chủ (dựng scene, chỉnh tay, đổi xe): `src/features/trips/`.

## Mục 2 · Tech stack

Riêng cho 3D viewer (chỉ trong `src/features/viewer3d`):

```
three  ·  @react-three/fiber  ·  @react-three/drei
@react-spring/three
camera-controls (qua drei)
```

## Mục 5 · Thanh tiêu đề màn

**Planner** (LM-094, LM-107): từ 1.366 px thanh trên 56 px là hàng điều khiển duy nhất (mã chuyến, MOCK RESULT, chỉ số, Xếp/Dỡ, góc nhìn,
trạng thái duyệt, Chỉnh sửa, So sánh, Duyệt); hẹp hơn thì điều khiển mô phỏng và Chỉnh sửa xuống thanh công cụ riêng (tablet hai hàng 56
px). Thêm gì vào hàng này phải đo lại ở 1.366 px (`e2e/planner-compact.spec.ts`). Ô góc nhìn đủ rộng cho nhãn dài nhất của cả hai ngôn ngữ (160
px từ 1.280 px). **Mỗi bề rộng đúng một chỗ chọn điểm giao đang tập trung**: từ 1.280 px là các dòng của danh sách điểm ở góc trái khung 3D (nút
`aria-pressed`; lượt xếp bấm lại dòng đang chọn là về mọi điểm), 768–1.279 px là ô chọn ở thanh công cụ, hẹp hơn là ô chọn ở hộp Chi tiết; chế độ
Chỉnh sửa vẽ trọn phương án nên không có. Thanh công cụ Planner dùng `PlannerSelect` (Select Radix); ô
chọn kiện (tới 1.000 dòng) giữ `<select>` gốc. Trang Planner nền tối `--canvas-1`; thanh trên là kính tối (`.glass-dark`) nổi cách mép 14 px từ
1.280 px, vẫn cao 56 px. Tiêu đề là tên tuyến **chỉ từ 1.680 px**; hẹp hơn là mã chuyến; dòng dưới chỉ ghi mã mà tiêu đề chưa nói (`headerLines`),
không còn mã nào thì không có dòng đó — không cắt chữ bằng dấu ba chấm (`layout-1366`). Nhãn "Duyệt bởi <tên> lúc" mang họ tên người duyệt (FE-0-07): rộng tới 208 px (điện thoại 160 px; tên dài hơn cắt bằng
dấu ba chấm, tên đầy đủ ở `title`), và từ 1.536 tới dưới 1.760 px — nơi nút So sánh phương án có chữ (chỉ icon dưới 1.536 px) — nhãn chỉ hiện
"Đã duyệt lúc", tên người duyệt ở `title`; không làm vậy thì nhãn "Đã chỉnh tay" (1.536 px) và tên tuyến (1.680 px) đè lên chỉ số. `planner-compact` đo
thêm bản đã duyệt ở 1.680 px và bản đã duyệt có chỉnh tay ở 1.536 px. Revision là phương án ứng viên (hoặc bản duyệt dựng từ nó) của một lần
chạy nhiều phương án thì khối tiêu đề có nhãn **một chữ cái** A · B · C cạnh MOCK RESULT (tên đầy đủ "Phương án C" ở `title` và cho trình đọc màn
hình — nhãn có chữ không vừa 1.366 px; FE-5b-06), và nút So sánh mở `/chuyen/:id/so-sanh?lan-chay=<mã lần chạy>`; revision khác vẫn mở ma trận mọi
revision (`fetchPlanApproval` trả `candidate`). Bản đã chỉnh tay không kèm chữ cái — nhãn "Đã chỉnh tay" nói thay, hai nhãn cùng lúc không vừa 1.536
px — nhưng nút So sánh vẫn mở lần chạy đó. Xe của chuyến và nút "Đổi xe" **không** nằm trên hàng này mà ở thẻ xe góc dưới phải khung 3D (mục 7 "Operations", FE-5b-08).
Thanh thông báo (lỗi thời, khoá theo pha, bản chưa duyệt, chỉ xem) nằm trong luồng trang giữa thanh trên và khung 3D (`PlannerNotices`), không
nổi đè lên cảnh. Panel trong khung 3D dùng kính tối; bề mặt đọc lâu (hộp Chi tiết / Hiển thị, thẻ kiện đang chọn) nền tối đặc. Nhãn neo trên
kiện là thẻ tối hai dòng (vai trò · điểm giao / mã kiện) dựng bằng DOM/SVG, nền đặc 85 % thay `backdrop-filter` vì chúng di chuyển mỗi khung hình.
Nút nhấn giữ (Xếp/Dỡ, Theo bước) là nền cyan mờ + viền trong, không gradient. Số đo và mã giữ JetBrains Mono; đơn vị có khoảng trắng thật sau số
("120 × 100 × 100 cm", "200,0 kg").

## Mục 7 · Quy tắc riêng cho 3D

### Three.js

- Target chức năng/performance là 1.000 placements với draw calls dưới 100, số mesh/nhãn không tăng tuyến tính theo cargo. Mục tiêu thiết bị thật: desktop hướng tới 60 FPS, tablet 45–60 FPS, phone khoảng ≥30 FPS bằng quality adaptation. Số đo SwiftShader không phải cam kết FPS trên thiết bị thật. **Ngân sách của Planner** với 1.000 kiện, tám điểm giao (`SCENE_BUDGET` ở `e2e/frame-cost.ts`; high · balanced · low): 45 · 35 · 24 draw call, 160.000 · 110.000 · 45.000 tam giác, 22 · 18 · 11 shader khi đứng yên, xoay, phát lại và dỡ hàng; đứng yên không vẽ khung nào, mở xong không dựng thêm shader nào — `e2e/viewer-budget.spec.ts` canh, chỉ thứ đếm được, không mili giây; lúc xe chạy giả định có trần riêng (`e2e/drive-budget.spec.ts`). Thêm `?debug` để đo trước khi thêm hiệu ứng.
- Mọi hiệu ứng nâng cao (post-processing, shadow, AO) phải có cờ tắt được trong `usePerformanceFlags`. Ba tier `high / balanced / low` điều khiển DPR, bóng, viền chung, trang trí, bề mặt cargo và animation; viền kiện đang chọn luôn được giữ. Ngoại lệ của Planner: xe luôn bản đủ và kiện vào thùng từ cửa sau ở mọi tier (mục "Operations"). Runtime bỏ qua idle và mẫu rơi vào 2 giây đầu sau khi cảnh đổi — mở khung, đổi phương án / xe, đổi tier (`SETTLE_MS` của `PerfProbe`: dựng lại hình và biên dịch shader không phải tốc độ thường) —, hạ tier sau 3 mẫu chậm, nâng thử sau 8 mẫu nhanh, cooldown 12 giây. Mẫu (500 ms) **chậm** khi p95 của khoảng giữa hai khung trên 28 ms — trung bình giấu các khung chậm nằm lẫn giữa khung nhanh; mẫu dưới `P95_MIN_FRAMES` (20) khung thì chưa có p95 nên xét trung bình — hoặc khi có từ ba khung giật (trên `LONG_FRAME_MS` 50 ms); **nhanh** khi trung bình dưới 18 ms và không chậm (`scene/frame-stats.ts`, thuần, có test). `high` và `balanced` vẽ kiện bằng cùng một vật liệu và cùng ảnh mặt, chỉ `low` đổi sang Lambert, cả kiện lẫn xe. Ngưỡng là thời gian khung tuyệt đối nên màn 60, 144 hay 165 Hz giữ được tần số quét đều là nhanh (tần số quét không đổi ngưỡng; bậc DPR giữ nguyên — đo 27/11/2026 trên RTX 3060 144 Hz, mọi thao tác chạy đúng tần số quét). Tab ẩn thì `PerfProbe` không gửi mẫu nào, bỏ mẫu đang tích và không tính khoảng hở tới khung trước; tab hiện lại là một quãng `SETTLE_MS` mới. Mẫu nhanh chỉ có khi cảnh chuyển động nên tier dễ kẹt ở low: cảnh **nghỉ liên tục** `QUALITY_REST_RETRY_MS` (4 giây; `PerfProbe` gửi nhịp nghỉ `onRest` mỗi 500 ms khi không có gì mới) và đã qua cooldown thì `quality-policy` **nâng thử** một bậc. Lên bậc lúc chuyển động (8 mẫu nhanh) cũng là một lần thử như vậy — không thì máy nhanh ở bậc dưới mà chậm ở bậc trên (vsync 60 Hz: 16,7 ↔ 33,3 ms) đứng chậm cả cooldown ở bậc trên rồi lại lên, lặp mãi suốt một lần phát lại dài (mô phỏng 180 giây: 87 giây ở 30 FPS). Lần thử nào gặp 3 mẫu chậm thì hạ lại ngay (không chờ cooldown) và tính một lần thử hỏng, mỗi bậc tối đa `QUALITY_MAX_FAILED_TRIALS` (2) lần hỏng mỗi phiên rồi thôi lên bậc đó, theo lối nào cũng vậy; qua 8 mẫu không chậm thì lần thử coi như đứng được, và chỉ khi đó quãng nghỉ dài kế tiếp mới thử bậc trên nữa (nghỉ lâu không leo liền hai bậc). Đổi tier không canh lại camera. Debug quality override khóa tier để đo lặp lại, không thử nâng.
- **Tải khung 3D sớm** (`load-plan-viewer-chunk.ts`, `viewer-page-chunk.ts`): khung 3D dùng chung cho hai loại phiên Planner; lõi Three.js là gói riêng `three-core` (`vite.config.ts`: đổi mã của mình thì trình duyệt không tải lại Three.js, và Web Worker không bao giờ mang nó); `ViewerPage` gọi tải ngay lúc module của nó chạy (song song với phương án, không chờ đọc xong), Chi tiết chuyến, hai màn So sánh và Thiết lập tối ưu tải sẵn lúc rảnh (`usePreloadPlanner`: cả gói của màn lẫn khung 3D, 1,5 giây sau khi màn mở rồi `requestIdleCallback`). Hẹn việc nền chỉ qua `lib/when-idle.ts`: `whenSettled` cho việc của màn vừa mở (1,5 giây rồi rảnh), `whenIdle` là rảnh thì làm ngay. Màn Thiết lập tối ưu còn tải sẵn gói của **hộp chạy** (`run-dialog-chunk.ts`, `useRunDialog`: gói chưa về hay tải hỏng thì dải "Đang chạy" nói thay, không màn lỗi) rồi gói của màn So sánh, trước Planner (`PreloadNextScreens`, `comparison-page-chunk.ts`); So sánh chỉ tải gói hộp chạy khi người dùng bấm "Chạy lại tối ưu". Hộp chạy đang mở thì **không** tải gói So sánh và Planner: nạp gói So sánh giữ luồng chính khoảng 20 ms, gói 3D 40–110 ms, giữa lúc hình đang chuyển động. Bật tiết kiệm dữ liệu (`lib/saves-data.ts`) thì không nơi nào tải trước; không có WebGL thì không tải. Màn Planner và khung 3D nạp bằng **state** (`useChunk` ở `lib/useChunk.ts`), không `lazy` + `Suspense`: React giữ lần lộ nội dung của `Suspense` tới đủ 300 ms sau khi hiện phần chờ, nên gói đã về mà màn vẫn đứng ở vòng quay.
- **Giao diện quanh khung 3D hiện sau cảnh** (`PlannerShell`; chỉ lần mở Planner đầu tiên từ lúc tải trang): khung xương hiện ngay; đầu trang, nút và thanh phát chờ tới lúc cảnh đã giao shader cho trình duyệt dịch (`onShadersSent` của `SceneCanvas`), không quá `CHROME_HOLD_LIMIT_MS` (400 ms). Trình duyệt vẽ giao diện và chạy lệnh WebGL trong cùng một tiến trình: vẽ giao diện trước thì lệnh mở ngữ cảnh và lệnh dịch shader đứng chờ sau nó, khung đầu chậm khoảng 200 ms (đo 23/12/2026). Trình duyệt không có WebGL và những lần mở sau thì hiện ngay. **Số tham chiếu lần mở đầu** (bấm mở → khung hình đầu; 1.000 kiện, RTX 3060 Laptop, 1.600 × 900 @ 1,5, sáu lần mỗi tier, đo 26/12/2026; high · balanced · low): 745 · 720 · 641 ms, luồng chính bận 205 · 192 · 165 ms, tác vụ dài nhất khoảng 105 ms. Lần đầu vào Chỉnh sửa còn một khung 85–133 ms, những lần sau 48–61 ms; xoay, phát, kéo kiện, bấm nút dời / xoay và hoàn tác không khung nào quá 50 ms. Đây là số đo để so lần sau, không phải ngưỡng test hay cam kết trên máy khác.
- **Máy vẽ bằng phần mềm** (`software-renderer.ts`: SwiftShader, llvmpipe, Microsoft Basic Render…) bắt đầu ở tier low thay vì đợi ba mẫu chậm mới hạ; **card tích hợp** (`usesIntegratedGpu`: Intel HD / UHD / Iris, Radeon Graphics, Vega số nhỏ, Mali, Adreno — tên đọc từ đúng loại ngữ cảnh khung 3D xin) không bắt đầu ở high mà ở balanced, đủ nhanh thì `quality-policy` nâng thử như thường, tên lạ giữ luật số nhân và bộ nhớ; CI cũng rơi vào ca này nên spec cần tier khác phải ghi `quality=`.
- Panel điều khiển nổi trên Canvas là React thường đặt đè bằng CSS, không dùng `<Html>` của drei trừ khi cần neo theo vật thể 3D. Lớp phủ phải `pointer-events-none`, chỉ bật lại trên đúng nhóm nút, nếu không nó nuốt thao tác kéo xoay. Nội dung `<Html>` của drei chạy ở **một React root riêng, không có context của app**: gọi `useT` / `useFormat` (hay component dùng chúng, như `StopMark`) bên trong là lỗi "useT phải nằm trong `<I18nProvider>`" lúc chạy — test DOM không thấy vì jsdom không dựng Canvas. Tính chữ và số ở component ngoài rồi truyền vào (`RearDoorCue`). Vật liệu trong suốt `DoubleSide` của three vẽ **hai lượt** (hai draw call): mặt phẳng phủ sàn đặt `forceSinglePass`.

### Foundation engine

- Planner đọc revision của chuyến (LM-030) qua `viewer-api.ts` → `usePlanSourceQuery` → `adaptResult → ViewerSceneModel` (cm, snapshot bất biến):
  revision đã duyệt mới nhất, hoặc `?revision=<jobId>`. `ScenePlacement` ghép `PackagePlacement` với kiện gốc (`packageId`, tên, điểm giao,
  `fragilityLevel`); `step = loadingOrder`. Kết hợp `ViewerDraft` theo ID để sinh effective placements; chỉ commit `{ position?, orientation?,
  pinned? }`, vị trí draft là cm. Header hiện **MOCK RESULT** khi `isMockResult`. Chế độ màu thứ hai là **theo kiện gốc** (`packageId`) vì contract
  không có đơn hàng. **Loại hàng, dễ vỡ, giữ thẳng đứng, bao bì** của kiện (`handlingClass`, `fragile`, `keepUpright`, `packaging`) vào cảnh qua
  một chỗ duy nhất `sceneTraitsOf` (`scene-traits.ts`) ở cả ba bộ nối — kho mẫu, phương án máy chủ (Planner, kho, tài xế), kiện lẻ —: nguồn không
  nói thì trường vắng, không ghi cứng, không đoán. Chỉ để vẽ và để đọc, không vào ràng buộc nào.
- Kích thước placement **đã áp orientation**. Xoay luôn áp mã đích lên kích thước danh nghĩa `baseDimensionsById` (lấy từ `CargoPackage`), không đảo ngược kích thước đã xoay (`orientedSize` trong `scene-input.ts`). Xoay giữ nguyên góc vị trí của kiện.
- Cả ba vai trò dùng chung `SceneCanvas` với `frameloop="demand"`. CameraControls tự invalidate khi chuyển động; mọi thay đổi buffer imperative phải gọi invalidate. Spring chỉ ghi ma trận/proxy kiện đang chạy, không đưa state từng frame qua React.
- **Ranh giới vẽ lại của Planner** (độ mượt): bước phát lại và chọn kiện chỉ vẽ lại cảnh, thanh tiến trình và phần đọc bước hiện tại.
  Phần tử `<Canvas>` của `SceneCanvas` giữ nguyên (`useMemo` theo thiết lập khung: `canvasKey`, chất lượng, DPR, bóng, camera); cây cảnh
  đi vào root R3F qua `scene/SceneChannel.tsx` (`createSceneChannel` + `SceneChannelContent`, state thường — không
  `useSyncExternalStore` — để cập nhật theo độ ưu tiên sự kiện của R3F), vì R3F v9 cấu hình lại root và gọi `setSize` mỗi lần `<Canvas>`
  vẽ lại: store đổi, mọi `useThree` vẽ lại và cảnh vẽ thêm một khung. Phần tĩnh của cảnh (thùng, nền, cabin, vật cản, dấu cửa,
  camera) dựng một lần bằng `useMemo` (`useSceneParts`; thiết lập khung ở `scene/canvas-options.ts`). Chrome của Planner (`ViewerHeader`, `PlannerNotices`, `WorkspaceToolbar`, `PlannerActions`,
  `VehicleCard`, `SelectedPackagePanel`, `Timeline`…) bọc `memo` và nhận props hẹp, callback ổn định (`usePlannerSessionControls`,
  phần tử dựng sẵn bằng `useMemo`); `CargoFeedback` giữ khoá theo vai trò, spring chạy lại theo `placement.id`. Repo không có React
  Compiler: thêm prop cho các component này thì giữ tham chiếu ổn định. Phím tắt phát lại (Space, ←, →, Home) và bấm chọn kiện trên khung ở
  chế độ Xem chạy trong `startTransition`: lượt xử lý sự kiện chỉ ghi state, phần vẽ sang tác vụ sau — test đọc kiện vừa chọn bằng
  `expect.poll`. Chế độ Chỉnh sửa chọn ngay (tay kéo phải có trước cú kéo kế tiếp); bộ hẹn giờ phát lại không dùng transition.
  `e2e/viewer-editor-renders.spec.ts` canh: một bước phát lại không vẽ lại chrome hay `CanvasImpl`, cỡ khung trong store R3F giữ nguyên; đoạn đường
  thẳng của chạy giả định không vẽ lại component nào.
- Dữ liệu đo riêng trong `features/viewer3d/benchmark.mock.ts` (`createBenchmarkInput`: request + result đúng contract Spec, cm; tài xế dùng `createBenchmarkInput`; ở Planner fixture là gói riêng `BenchmarkSession.tsx`, chỉ tải khi URL có `packages`, đọc URL ở `benchmark-url.ts`): `?debug&packages=132|300|500|1000`, có thể thêm `&quality=high|balanced|low`. Thêm `&stops=1|4|8` thì fixture có chừng đó điểm giao, để đo rằng draw call không tăng theo số điểm giao (`e2e/viewer-stops.spec.ts`); không có `stops` thì 4 điểm. Không đổi mock nghiệp vụ và không kích hoạt benchmark khi thiếu `debug`. Đây là fixture renderer có khe hở, không phải phương án đã xác nhận ổn định chất xếp.

## Mục 7 · Operations và scene dùng chung

- **Thẻ kiện đang chọn** (`panels/SelectedPackagePanel`, số ở `SelectedPackageFacts`): kích thước, khối lượng, thứ tự xếp, thứ tự dỡ, vị trí
  đứng đầu; lỗi ràng buộc, cảnh báo dễ đổ / dễ trượt và "Vì sao đặt ở đây" luôn thấy khi có; kiện gốc, tỷ lệ đỡ đáy, hướng xoay, xếp chồng
  nằm sau nút "Xem thêm" (`aria-expanded`, giữ mở khi chọn kiện khác). Tập trung · Chỉnh sửa · Ghim là **một hàng** đứng ngoài vùng cuộn, chữ
  ngắn kèm tên truy cập đầy đủ; thêm nút vào hàng này phải đo lại ở thẻ 332 px.
- Bản đã duyệt chưa có dời/xoay/ghim (LM-094): không có nút Duyệt, hiện "Đã duyệt lúc HH:mm dd/MM"; có thì "Duyệt bản chỉnh".
  Lý do chặn Duyệt ở tooltip + `aria-describedby` của nút, không in ở thanh. Pha chuyến khác `planning` hoặc thiếu `plans.approve`: không
  Chỉnh sửa, không Duyệt, một dòng lý do (`viewer.lock`). Hộp thông tin chỉ mở từ nút "Chi tiết / Hiển thị" ở góc khung 3D và thẻ kiện
  (`panels/InspectorShell`): từ 1.280 px là hộp **không modal** ở mép phải vùng khung 3D — thanh trên, khung 3D, thanh bước và hàng góc bấm
  được ngay từ lần đầu, bấm ra ngoài không đóng; đóng bằng "Đóng", Esc hoặc bấm lại nút, con trỏ về nút đã mở; vào Chỉnh sửa là đóng. Hẹp hơn
  là tờ modal từ đáy. Hộp là gói tải lười (`inspector-chunk.ts`, tải sẵn lúc rảnh): tab chỉ mở qua `useInspectorTab`, gói chưa về thì chờ rồi
  mới mở, tải hỏng thì toast; panel chỉ có trong hộp thì import từ `InspectorDialog`, không từ phần luôn hiện. Hộp mở thì hàng góc dưới phải lùi sang trái hết bề rộng hộp (`--dur-md`, giảm chuyển động thì nhảy thẳng); chữ trên hàng
  theo bề rộng của chính hàng (container `corner`): hết chỗ thì ẩn chữ của nút phụ trước, rồi chữ của nhóm kiện ghim, rồi tên xe.
  Chỉ **điều phối viên** có `plans.approve` (FE-0-07, D-80): chỉnh tay và Duyệt trong Planner
  (`plannerAccess({ canApprove })`). Đã dời / xoay kiện thì nút chính là "Duyệt bản chỉnh": `approveRevision` của kho áp patch của draft và tạo
  revision **đã duyệt** mới — không có bước lưu bản chưa duyệt. Thiếu quyền (quản lý công ty) là khoá `readOnly`, kể cả ở bản chưa duyệt. Kho ghi
  người bấm Duyệt vào revision (`approvedBy`, seed là điều phối viên) nên nhãn là "Duyệt bởi <tên> lúc …". Liên kết "Tới Thiết lập tối ưu" của
  banner lỗi thời theo `optimization.run` và pha `planning`. E2E của Planner (chỉnh sửa, Duyệt) đăng nhập `dispatcher` — mặc định của `login`.
  Dòng phụ `awaitingApproval` của **chuyến** ("Chờ duyệt", mục 9) là thứ khác với khoá của Planner.
- **Trợ lý AI ở Planner** (chỉ Planner bản máy chủ, nhóm `assistant` nối máy chủ — mục 1 "Trợ lý"). Nút kính "Trợ lý AI" ở cùng hàng góc
  dưới phải khung 3D, ngay trước "Chi tiết / Hiển thị" (slot `assistant` của `SceneHud`; từ 768 px, dưới 1.280 px và khi hàng hết chỗ chỉ ảnh Lumo), không trên
  thanh trên 56 px; chế độ Chỉnh sửa ẩn hàng đó nên không có nút. Khung chat đứng trên hàng nút, từ 1.280 px bên trái cột nổi hoặc hộp thông tin đang mở (thẻ kiện
  đang chọn không bị che). `usePlannerAssistant` đăng ký Planner sau mỗi lần vẽ: chọn kiện theo mã in trên nhãn (tên của placement, chỉ khi
  phương án có đúng một kiện mang mã đó), góc nhìn, bước xếp (đưa mô phỏng về Xếp hàng), chế độ màu; `openTab` mở tab Danh sách của hộp
  thông tin và cuộn tới khối chưa xếp / đã ghim / đã xếp (`leftTab` → `section` của `PackageListPanel`). Planner còn bản chỉnh chưa Duyệt (`editApproval.hasEdits` → `ViewerHandle.hasEdits`, kể cả sau khi bấm "Xem": chế độ về Xem nhưng bản chỉnh vẫn giữ) thì Lumo không tự rời màn để mở màn khác (`viewerEditing` ở mục 1 "Trợ lý"); lệnh giao diện vẫn chỉ phụ thuộc chế độ nên chạy bình thường ở chế độ Xem.
- **Kiện ghim ở Planner** (FE-BL-02). Phương án có kiện ghim thì hàng dưới phải khung 3D có `PinnedRerun` — nhãn "N kiện đã ghim" (biểu tượng
  ghim + chữ) và nút phụ "Chạy lại giữ ghim", bên trái thẻ xe / "Chi tiết" (từ 768 px, dưới 1.280 px và khi hàng hết chỗ chỉ biểu tượng; chọn chỗ này vì thanh trên không còn chỗ và
  cột nổi bên phải che mọi thứ đặt chồng lên trên nó). Cần quyền `optimization.run` và chuyến Đã lập kế hoạch.
  Ghim mới chưa Duyệt thì nút mờ kèm câu "Duyệt bản chỉnh để lưu ghim trước khi chạy lại" trong khung nhỏ ngay trên nhóm: lần chạy lại đọc ghim từ phương án đã lưu. Bấm nút mở
  `/chuyen/:id/toi-uu?giu-ghim=<mã revision>`. Kiện ghim nhận biết bằng biểu tượng ghim **và** chữ "Đã ghim": chip ở dòng của danh sách kiện đã xếp, dòng thứ
  ba của nhãn neo kiện đang chọn, mục "Kiện đã ghim" của danh sách. **Thiết lập tối ưu** có thẻ "Giữ kiện đã ghim" (`SetupPinsCard`, trên ba mục đánh số) khi có gì để giữ —
  kiện ghim của phương án `?giu-ghim=` hoặc `Trip.replan.keep` sau kiện hỏng (phương án thắng): công tắc bật sẵn kèm câu nói nó làm gì (vẫn ba phương án, vẫn một lần chạy);
  bộ ghim không đứng vững thì liệt kê từng lý do bằng `formatIssue` và nút Tối ưu mờ tới khi tắt công tắc; kiện đã xếp không giữ được (`replan.blocked`) thì chỉ có
  câu nói những kiện nào và lần chạy là bình thường. `runOptimization` từ chối bộ ghim hỏng (`PINNED_SET_INVALID`) trước khi giữ credit. Lần chạy giữ ghim ghi "Giữ N kiện đã
  ghim" ở phần gập cuối lịch sử của Thiết lập tối ưu và "Chi tiết lần chạy" của màn So sánh (`OptimizationRun.pinnedCount`). Endpoint BE: ghim `POST /api/load-plans/{id}/pin`, `DELETE …/pin/{placementId}`, chạy lại `POST …/rerun`.
- Planner mặc định ưu tiên scene với HUD gọn; thông tin kiện, tải trục, màu/slice và lớp phân tích nằm trong inspector mở theo nhu cầu. Double-click focus giữ góc nhìn; Esc hoặc “Xem toàn xe” thoát focus. Theo bước là tùy chọn, tạm dừng khi người dùng tự điều khiển camera. Chọn blocker không đổi target dỡ; có đường quay lại target.
- Three của kho và driver được lazy-load từ `viewer3d`. Driver chỉ tải khi mở “Xem vị trí hàng”; mô phỏng không đánh dấu giao hàng và không có editor. Phone dùng panel dưới/drawer, nút thao tác 56px, không phụ thuộc hover/gizmo nhỏ.
- Khung 3D trang giới thiệu (`LandingStageViewer`, chế độ `landing` của `usePerformanceFlags`) dùng cùng `SceneCanvas` với hai tuỳ chọn chỉ nó
  bật: `interactive={false}` (phần tử bọc canvas `pointer-events: none`, `touch-action: pan-y` — cuộn trang đi xuyên qua, camera chỉ đổi theo
  `preset`) và `frameZoom` (camera đứng gần hơn khung vừa khít, chuyển cho `CameraRig` qua `zoom`). Mặc định của cả hai giữ nguyên Planner, kho,
  tài xế và form xe. Số kiện hiện ra theo thời gian thật do hàm thuần `landing-fill.ts` tính.

## Mục 8 · Chuyển động

Ở Planner, **khoảng chờ giữa hai bước** đi theo thời gian thật ước tính ÷ hệ số (mục 7 "Operations"), không theo bảng này. Khi đang phát,
kiện vào thùng từ cửa sau (mọi tier) kéo dài ~0,9 khoảng chờ đó (kẹp 400–4.000 ms) để cảnh không đứng im giữa hai bước; hình rơi ngắn (500 ms) của màn khác, kiện
rời thùng (700 ms; màn tài xế và phương án mẫu 520 ms) và bước người dùng tự bấm (600 ms) vẫn trong 400–700 ms và không đổi theo hệ số.

## Mục 9 · Nối backend

  Ghim, bỏ ghim, chạy lại cũng chỉ khi chuyến Đã lập kế hoạch
  (máy chủ từ chối 409 `TRIP_LOCKED`, câu ở `apiErrors`): chuyến còn Nháp thì nút "Ghim" và "Chạy lại giữ ghim" mờ kèm lý do
  (`serverPlans.planner.pinDraftReason`), pha vận hành khoá cả Planner. Thẻ kiện đang chọn có nút "Ghim" / "Bỏ
  ghim" (`POST /api/load-plans/{id}/pin` với mã số chỗ xếp của máy chủ — `backendPlacementIds` —, `DELETE …/pin/{placementId}`): máy chủ lưu
  ngay, không qua "Duyệt bản chỉnh". "Chạy lại giữ ghim" (`PinnedRerun`, thêm `optimization.run`) là **một lần chạy tối ưu đầy đủ**, như kho mẫu: mở
  `/chuyen/:mã chuyến/toi-uu?giu-ghim=<mã phương án>`; Thiết lập tối ưu có thẻ "Giữ kiện đã ghim" (`BackendPinsCard`, công tắc bật sẵn, số kiện
  ghim đọc từ phương án đó) và gửi `POST …/optimize-loading` với `{ keepPinsFromPlanId }` — một lần chạy, trừ credit một lần, mọi phương án
  giữ đúng chỗ các kiện ghim; máy chủ trả `pinnedCount` (hộp chạy ghi "Giữ N kiện đã ghim"), bộ ghim không đứng vững là 400
  `PINNED_SET_INVALID` trước khi chạy, không trừ credit. Không dùng `POST /api/load-plans/{id}/rerun` (một phương án, chạy đồng bộ).
