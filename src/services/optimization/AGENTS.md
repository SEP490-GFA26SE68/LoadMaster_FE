# Luật: bộ tối ưu mẫu (`src/services/optimization/`)

Đọc khi sửa code trong `src/services/optimization/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 3 · Cấu trúc thư mục

```
  services/
    optimization/       interface OptimizationService, MockOptimizationService, worker; mock xếp kệ (`shelf-packer.ts`,
                        `shelf-walls.ts`); một tới ba phương án mỗi job (`mock-candidates.ts`, `candidate-layouts.ts`, `mock-plan.ts`)
```

## Mục 9 · Dữ liệu dùng chung và tối ưu

- Tối ưu đi qua interface `OptimizationService` (`src/services/optimization`). Có mock chạy trên luồng gọi (`MockOptimizationService`), trong
  Web Worker (`WorkerOptimizationService`) và bản giả lập sự cố (`UnavailableOptimizationService`); API thật sau này thay tại `-api.ts`, UI không
  đổi. Kết quả mock luôn `isMockResult: true`. Mock thuần là `runMockOptimization` (tất định theo request + `randomSeed`, `runtimeMs` qua `clock`
  tiêm vào); `FAILED` chỉ khi request sai schema hoặc có lỗi toàn cục — contract không có `warnings`, nên UI chạy `validateRequest` trước khi
  gọi. `message` của kiện chưa xếp là `reasonCode`, UI dịch mã. Trạng thái demo lỗi service bật bằng `?mo-phong=loi`, đọc ở `-api.ts`, không
  đưa công tắc kỹ thuật lên UI vận hành; `-api.ts` lấy service qua `createOptimizationService({ simulateFailure })` — Web Worker trong trình
  duyệt, luồng gọi khi không có Worker (jsdom), mọi đường kết thúc đều `terminate`.
- **Một tới ba phương án mỗi lần chạy** (D-77). `OptimizationService.optimizeCandidates(request)` (ngoài Spec; `optimize(request)` của Spec giữ nguyên,
  một kết quả) chạy **một job** theo ba mục tiêu `PLAN_OBJECTIVES` của domain, đúng tên `planType` của máy chủ: `GON_NHAT` (chiều dài dùng ngắn nhất, rồi
  hàng của điểm giao trước gần cửa hơn), `GOM_DIEM_GIAO` (chồng lấn giữa các điểm giao ít nhất), `VUNG_NHAT` (chiều cao trọng lượng nhỏ nhất); hoà thì so
  độ gọn. Nhãn A · B · C là **thứ tự trong lần chạy** (`planLabelAt`), không gắn với mục tiêu. Mock thuần `runMockCandidates` (tất định theo request +
  seed; `jobId` của từng kết quả là mã job kèm nhãn, `MOCK-…-A`) dựng vài **cách xếp** trên cùng request (`candidate-layouts.ts`): một dải liền
  (`packWholeLane`), mỗi điểm giao một dải (`packByStop`), xếp thấp dưới một trần chiều cao; mỗi mục tiêu lấy cách tốt nhất theo chỉ số của chính nó
  trong mọi cách **xếp đủ kiện**. Mục tiêu chọn trúng cách xếp đã thuộc phương án trước thì không có phương án riêng — **mock không sửa số cho khác đi**.
  Không cách nào đủ kiện thì chỉ còn một phương án `GON_NHAT`: cách xếp được nhiều kiện nhất, còn lại nằm ở `unplacedPackages`. `runtimeMs` của từng
  phương án là thời gian kiểm request, dựng các cách xếp và phần domain tính cho nó. Cả lần chạy ở **một worker** (`start-candidates`): tiến trình báo
  theo từng mục tiêu (`CandidateProgress`), huỷ hay hết giờ là bỏ tất cả, kho không lưu gì; cổng bench 1.000 instance ≤ 1 s áp cho cả job.
- **Kiện ghim và chạy lại giữ ghim** (FE-BL-02). `PackagePlacement.pinned?: true` (ngoài type Spec, khai ở `spec-contract.test.ts`) là ghim
  **lưu cùng phương án**: sống qua Duyệt và mở lại. `OptimizationRequest.pinnedPlacements?` (ngoài type Spec) mang các placement phải giữ nguyên
  vị trí và hướng; **vắng — không phải mảng rỗng — khi không giữ kiện nào** (`mockJobId` coi rỗng như vắng, nên request cũ giữ nguyên mã job và
  kết quả). Bộ ghim phải đứng vững một mình (`pinnedIssues` ở `@/domain/constraints`): kiện không thuộc chuyến (`PINNED_INSTANCE_UNKNOWN`), trùng
  mã, ra ngoài thùng (`EXCEEDS_BOUNDARY`), chồng lấn (`OVERLAP`), đè vật cản, lơ lửng (`SUPPORT_BELOW_MIN`, cảnh báo ở phương án nhưng là lỗi ở
  đây vì chỗ đỡ không được xếp lại), vượt tải trọng (`PAYLOAD_EXCEEDED`) — trả issue mã + tham số, không sửa ngầm; `preflight`
  thấy lỗi thì kết quả `FAILED`. Mock coi kiện ghim là **hộp cố định** (`FixedCargo` của `shelf-walls.ts`): vật cản cho việc tìm chỗ, nhưng
  khối lượng, LIFO và mọi chỉ số tính như mọi kiện; placement của chúng đứng đầu kết quả với `pinned:
  true`; kiện không vừa quanh chúng ở lại với lý do như thường. **Kho**: ghim lưu qua Duyệt — `approveRevision(id, patches, { force, pinned })`,
  `pinned` là mã các kiện ghim của bản duyệt, **thay hẳn** tập ghim của revision nguồn (vắng thì giữ; mã lạ là `PATCH_UNKNOWN_INSTANCE`); ghim
  không phải chỉnh tay (`manuallyEdited`) và không đổi vị trí kiện nào. `saveOptimizationRun` tự kiểm bộ ghim của request (`PINNED_SET_INVALID`,
  trước khi giữ credit, không lưu gì) và ghi `OptimizationRun.pinnedCount`; lần chạy giữ ghim vẫn là một lần chạy đầy đủ, credit của một lần, một
  sự kiện `optimization.saved`. **Kiện hỏng lúc xếp** làm chuyến về Đã lập kế hoạch (`db-replan.ts`) thì `Trip.replan.keep` giữ chỗ của các kiện
  kho đã xếp lên xe (`keptLoaded`, mã theo dòng kiện hiện tại: dòng của kiện hỏng bớt một nên mã đánh số lại, kiện cùng dòng giống hệt nhau nên
  kiện đã xếp thứ i nhận mã thứ i); có kiện đã xếp tựa lên kiện hỏng thì không giữ được — `replan.blocked` là các kiện đó, `keep` vắng. Kho
  chưa dùng `keep` để bỏ bước quét lại của kho: phiên xếp mới vẫn quét từng kiện.
