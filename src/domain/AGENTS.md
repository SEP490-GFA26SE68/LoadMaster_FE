# Luật: phép tính nghiệp vụ thuần (`src/domain/`)

Đọc khi sửa code trong `src/domain/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 3 · Cấu trúc thư mục

```
  domain/               logic nghiệp vụ THUẦN theo Spec — không React, không Three.js
    geometry/           số (roundCm, EPSILON), hộp, chồng lấn, biên thùng, 6 hướng đặt, lưới không gian
    models/             type contract Spec + zod schema; ba mục tiêu của phương án ứng viên `plan-objective.ts`
    constraints/        validation và ràng buộc, trả mã lỗi; phân tách hàng `segregation.ts`; luật duyệt `approval.ts`; xe có chở được hàng của
                        chuyến không `vehicle-fit.ts`; kiện còn trên xe có dỡ được theo thứ tự điểm mới không `stop-reorder.ts` (`checkStopReorder`)
    metrics/            tỷ lệ sử dụng, trọng tâm; tải trục trước / sau theo mô hình đòn bẩy `axle-load.ts`; độ lệch tải giữa hai nhóm trục
                        `axle-balance.ts`
    plan-metrics/       chỉ số của một phương án `planMetricsOf` (chiều dài dùng, chồng lấn điểm giao, chiều cao trọng lượng, tỷ lệ đỡ nhỏ
                        nhất), từng điểm giao `stopMetricsOf`, kiện dễ đổ / trượt khi phanh và vào cua `restraint.ts`
    fixtures/           dữ liệu mẫu Spec mục 12
    cargo/              mở rộng quantity thành instance, trùng ID, mã kiện mới, luật "Hàng dễ vỡ" / tải trên của một kiện `stacking-rule.ts`
    routing/            mock tối ưu tuyến: haversine, thứ tự điểm, ETA, mức hạn; hằng số ở `ROUTING_CONSTANTS`; xe mô phỏng dọc tuyến
                        `simulate.ts` (`simulateVehicle`, nhịp 30 giây ở `SIMULATION_CONSTANTS`) và ETA từ vị trí xe `liveEta`; mock tuyến thay
                        thế `reroute.ts` (`REROUTE_CONSTANTS`); luật thứ tự khi đổi điểm lúc xe đang chạy `reorder.ts` (`checkProposedOrder`)
    handling/           thời gian bốc tay ước tính: rơi tự do, hình thang vận tốc, lượt xếp / dỡ kèm kiện phải dời (`MANUAL_HANDLING`)
```

## Mục 6 · Đơn vị nghiệp vụ

  Ngoại lệ duy nhất là vòng trong của lưới (`geometry/spatial-grid.ts`): mép câu hỏi được cộng / trừ `EPSILON` một lần rồi so thẳng
  với từng hộp; test so nó với quét mọi hộp theo `lt` / `gt`.
- Mọi ví dụ số thực đưa vào test phải được chạy thử bằng máy trước; ba giả định viết tay trong
  issue gốc đã sai (`45.1 + 45.1 + 45.1` thực ra bằng đúng `135.3`).

## Mục 6 · i18n vi/en (D-07, D-08)

- `src/domain` **không chứa câu chữ hiển thị**: validation và constraint trả **mã lỗi + tham số**
  (`{ code, severity, params }`, D-28); zod schema dùng mã làm message. UI dịch mã và format số
  theo locale. Test so mã, không so câu.

## Mục 6 · Không bịa số (LM-052, D-20)

- **Tải trục** (FE-5b-03, D-78) là số tính được: mô hình đòn bẩy thuần
  `axleLoadsOf` (`domain/metrics/axle-load.ts`) trên dữ liệu trục **người dùng khai ở trang xe** (`axles[]`: vị trí, tải rỗng, tải tối
  đa) và trọng tâm hàng — mọi số truy được về đó, và luôn mang **MOCK RESULT** vì là ước lượng của mock. Xe không đủ dữ liệu trục
  (chưa khai, chỉ một trục, các trục trùng vị trí) thì **không có số nào**: ô Tải trục nói vì sao chưa tính, metrics của kết quả không
  có `frontAxleLoadKg` / `rearAxleLoadKg`, và không có kiểm `AXLE_OVERLOAD` (cảnh báo, không chặn Duyệt). Trục minh hoạ mà khung gầm 3D vẽ khi xe không khai trục
  **không** được đưa vào phép tính. Xe mẫu của seed khai hai trục bằng **số theo cỡ xe đã được nhóm xác nhận** (mục 9, `twoAxles` ở `seed-vehicles.ts`); số tải trục trên màn vẫn truy được về các trục đó và vẫn mang MOCK RESULT.

## Mục 9 · Kho kiện, yêu cầu giao, loại hàng

**Loại hàng** `HandlingClass` (`STANDARD | FRAGILE | REFRIGERATED | HAZARDOUS | HIGH_VALUE`, FE-3b-04) khai ở `domain/models/package.ts`;
`CargoPackage` có thêm `handlingClass?` — trường ngoài type Spec, khai tường minh trong `spec-contract.test.ts`. `cargoFromPackage(pkg,
packageType?)` dựng dòng kiện Spec từ kiện kho kiện: có loại kiện thì lấy hướng đặt, xếp chồng, tải trên của loại; không có thì mặc định theo
loại hàng (`FRAGILE` không cho đè lên, loại khác chịu ba lần khối lượng của nó). Nhãn loại hàng, trạng thái và cờ kiện khai một lần ở nhánh
`common` (`handlingClasses`, `packageStatuses`, `packageFlags`); chip loại hàng là `components/HandlingClassChip` — chỉ hai loại đổi cách
xếp cả chuyến có màu: Nguy hiểm đỏ, Hàng lạnh xanh lam (azure); Thường, Dễ vỡ, Giá trị cao xám (slate) — nhận ra bằng icon và chữ.

**Ngưỡng ràng buộc** (FE-5b-04, D-79). Trọng tâm hàng (`checkCenterOfGravity`): lệch ngang `COG_LATERAL` và lệch dọc `COG_LONGITUDINAL` (kèm
phía bị dồn về) khi vượt `maxCogOffsetRatio` × chiều rộng / chiều dài lòng thùng; `COG_HIGH` giữ ngưỡng nửa chiều cao (`COG_HEIGHT_RATIO`);
cả ba là cảnh báo, không chặn Duyệt. Diện tích tựa tối thiểu mặc định **0,7** ở một chỗ (`DEFAULT_MIN_SUPPORT_RATIO` của
`domain/constraints`): dòng kiện dựng từ loại kiện / kiện kho kiện, kiện mới của form và file nhập thiếu cột; kiện seed giữ số đã khai. Lý do
chưa xếp thêm `CONSTRAINT_VIOLATED` kèm `violatedConstraints` (issue đủ mã + tham số, dịch bằng `formatIssue` ở danh sách "Kiện chưa xếp");
mock không dùng lý do này: tải trục chỉ là cảnh báo, không loại kiện nào. Thêm mã
ràng buộc: `CONSTRAINT_CODES`, `issues` vi / en, một mẫu trong `issue-message.test.ts`.

## Mục 9 · Dữ liệu dùng chung và tối ưu

- **Chỉ số của phương án** (`@/domain/plan-metrics`, thuần, có test). `planMetricsOf({ vehicle, placements, instances })` đo từ chỗ xếp thật: chiều dài dùng,
  lấp đầy thể tích và tải trọng, kiện xếp được, chồng lấn giữa hai điểm giao liền nhau (`stopOverlapCm`), tỷ lệ đỡ nhỏ nhất, chiều cao trọng lượng
  (tổng khối lượng × độ cao đáy, kg·cm), từng điểm giao (`stopMetricsOf`: khoảng chiều dài hàng chiếm, mép xa cửa nhất, thứ tự dỡ), kiện dễ đổ / dễ
  trượt khi phanh và vào cua (`restraintOf`; phanh 0,8 g, vào cua 0,5 g, ma sát giả định 0,3 — `RESTRAINT_ASSUMPTIONS`, theo EN 12195-1) và số tham khảo
  (trọng tâm, tải trục). Cùng kiểu `PlanMetrics` với bảng máy chủ trả. Kho không lưu bảng này: màn tính lại từ revision, nên đi theo cả bản đang chỉnh
  tay. Không chia thùng thành vùng theo điểm giao. Khi `enforceLifo`, kết quả của mock **không bao giờ có `LIFO_BLOCKED`** (test thuộc tính kiểm).
- **Giờ nghỉ bắt buộc trong ETA** (FE-BL-04). `ROUTING_CONSTANTS` có `MAX_CONTINUOUS_DRIVING_MINUTES` (240) và `REST_MINUTES` (15) — **đã chốt với nghiệp
  vụ**: lái liên tục tối đa 4 giờ thì nghỉ 15 phút; giới hạn lái theo ngày, theo tuần **chưa mô hình hoá**. Một chỗ tính duy nhất: `legWithRests(thời gian
  chạy, bộ đếm lái liên tục)` chia chặng thành các đoạn lái xen nghỉ (đủ giờ lái ngay tại đích thì không nghỉ); dừng ở một điểm từ `REST_MINUTES`
  trở lên đặt lại bộ đếm (`drivenAfterStop`). `routeEta` (và `routePlan`) cộng giờ nghỉ vào ETA và `totalMinutes`, thêm `restCount` /
  `restMinutes` **chỉ khi có nghỉ** (`TripRoutePlan` cũng vậy) — `RoutePlanBar` nói "đã gồm n lần nghỉ bắt buộc (x)" cạnh dòng km · thời gian. Xe
  mô phỏng đứng nghỉ đúng giờ ETA đã cộng (không phải sự cố, không cộng vào `delays`, không cảnh báo) và trả `drivenMs` + `restEndsAt`; `liveEta`
  nhận hai giá trị đó nên ETA từ vị trí khớp ETA kế hoạch (GPS thật không có: coi như vừa nghỉ). Thứ tự điểm của `sequenceStops` vẫn tính theo
  thời gian chạy thuần (heuristic). Có BE thì ETA lấy từ Goong theo giao thông và thay công thức mock.

## Mục 9 · Kiểm thử

- Benchmark domain: `pnpm test:bench` (file `*.bench.ts`). Vitest 5 lấy `bench` từ context của
  `test` (`test(name, async ({ bench }) => …)`), không còn `import { bench } from 'vitest'`.
- **Cổng ngân sách constraint engine** (D-29, LM-023): `constraint-engine.bench.ts` **fail** khi p95 của dựng + `evaluateAll`
  1.000 kiện vượt 50 ms hoặc `evaluateMove`/`commitMove` vượt 8 ms (75/12 ms khi có biến `CI`). p95 tính từ mẫu
  (`retainSamples`), không lấy p99 thay. Ghi số đo: `BENCH_RECORD=docs/benchmarks/<tên>-<ngày>.json pnpm test:bench`.
  Đổi engine hoặc lưới không gian thì chạy lại cổng này, và `engine-equivalence.test.ts` phải xanh mà **không** ghi lại snapshot: 62 phương
  án có hạt giống (`src/test/random-plans.ts`) giữ mã băm kết quả của engine; chỉ `-u` khi cố ý đổi một luật kiểm. Đo lúc máy nghỉ: cùng một
  mã từng cho p95 32–37 ms lúc nghỉ và 45–50 ms lúc máy bận.
- File `*.bench.ts` được kiểm kiểu bằng `tsconfig.bench.json` (có kiểu Node để ghi file); `tsconfig.app.json` loại chúng
  ra để code app không thấy kiểu Node.
