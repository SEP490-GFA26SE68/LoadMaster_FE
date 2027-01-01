# Luật: hình của hộp chạy tối ưu (`src/features/optimization/run-stage/`)

Đọc khi sửa code trong `src/features/optimization/run-stage/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 6 · Không bịa số (LM-052, D-20)

- **Hình của hộp thoại chạy tối ưu** (`optimization/run-stage`, `RunStage` → `RunTruck`; SVG, không Three.js): thùng xe đúng tỷ lệ lòng thùng của
  chuyến trên nền `--canvas-1`, nhìn nghiêng dọc xe (vách trước bên trái, cửa sau bên phải; `run-truck-shape.ts`). Hộp chạy của máy chủ có **ba
  mức hình**, mức nào có số thì có đúng một câu dưới hình (`serverRun.figure`):
  (0) **chưa có số kiện** (chờ, máy chủ cũ không trả `progress`): thùng rỗng và một dải khối chạy vòng, không dừng ở mức đầy nào;
  (1) **có số kiện**: khối mẫu (`sampleLoad`, thuần) theo `bestPlacedCount / totalPackages`, làm tròn xuống nên không đi trước tiến trình; có
  chiều dài đã dùng thì khối nằm đúng tới vạch đó — luôn kèm câu "Hình minh hoạ theo số kiện đã xếp được", khối không phải kiện thật, tô thang
  azure ("đang chạy"), không dùng màu điểm giao; một lượt không quá 24 phần tử cùng rơi (`drawColumns`: từng khối, nhiều thì từng hàng ngang,
  nhiều nữa thì từng cột);
  (2) **máy chủ gửi cách xếp thật** (`progress.layoutSeq` có số → `GET …/optimization-jobs/{jobId}/best-layout`; máy chủ gửi khi bật công tắc của nó,
  mặc định tắt):
  từng kiện thật màu điểm giao kèm chú giải có số (`real-layout.ts`, `RunRealCargo`), câu "Cách xếp tốt nhất tới lúc này", hay "… trước đó" khi các
  số trên màn đã thuộc cách mới hơn. Vẽ tối đa `REAL_MAX_BOXES` (260) kiện, quá thì nói "Vẽ n / m kiện". Gói có một hàng sai dạng, hay một kiện
  nằm ngoài lòng thùng, là bỏ **cả gói** và về mức 1 — không vẽ thiếu mà không nói. Kiện mới vào trang theo từng nhóm 90 ms đúng lúc nhóm đó
  rơi (`useDropWave`): cả trăm kiện trong một khung hình thì máy chậm đứng hình.
  Hàng rơi — khối mẫu, kiện thật, thẻ cảnh kết — nằm trong nhóm `run-one-layer` (`will-change: contents`): không có nó thì trình duyệt tách
  mỗi kiện đang rơi thành một lớp đồ hoạ. Chấm số của chú giải là SVG (`LegendDot`), không phải `StopDot`: chấm HTML bo tròn bắt trình duyệt dịch
  thêm một shader ngay khung hình hiện kiện thật. **Máy không có card đồ hoạ** (`useRunLight`: vẽ bằng phần mềm hay không dựng được WebGL — hỏi
  lúc màn rảnh, trước khi bấm chạy) thì hộp mang `data-run-light`: mọi chuyển động của hộp đi từng nấc, mười lăm nấc mỗi giây, và số đang đếm,
  kiện rơi, khung trượt cùng đổi ở một nhịp chung của trang (`run-beat.ts`, `run-stage.css`) — ở máy đó mỗi khung hình là một lần bộ xử lý tô lại
  mọi vùng đang đổi. Ở máy đó nhóm `run-one-layer` không gộp lớp (gộp thì mỗi nấc tô lại cả nhóm) và kính của màn nằm dưới hộp tắt trong lúc hộp
  mở; luật tắt kính chọn đúng tên class, không `[class*=…]` — chọn theo thuộc tính class sau `body:has(…)` thì mỗi lần hộp đổi cả trang phải tính
  lại kiểu, ở mọi máy. Từ 768 px hộp chạy không cắt theo góc bo (`md:overflow-visible`, chân hộp tự bo góc) ở mọi máy: cắt thì mỗi khung vẽ lại cả
  hộp qua một mặt riêng. Hình và số giữ nguyên; máy có card không đổi gì khác.
  Thêm chuyển động vào hộp thì thêm bản từng nấc của nó.
  `e2e/optimization-run-smooth.spec.ts` đếm số lớp, số phần tử phải tính lại kiểu và đọc nhịp ở hai loại máy.
  **Thân hộp chạy** (`RunBody`) dựng sau vỏ hộp một nhịp ở lượt vẽ nền: dựng cả hộp trong lượt mở là một tác vụ dài. Chỗ giữ cao đúng bằng
  thân sắp vào — đổi chiều cao thân (`BackendRunProgress`, `MockRunProgress`) thì đo lại chỗ giữ, không thì hộp nhảy. Cảnh kết đi cùng lối
  (`RunBody key="finale"`, `FINALE_HEIGHT`): lượt vẽ đầu chỉ gỡ thân cũ, ba thẻ vào ở lượt nền kế tiếp; nút "Xem các phương án" nhận con trỏ kèm
  `preventScroll` để trình duyệt khỏi tính lại bố cục giữa lượt vẽ.
  Số kiện, phần trăm và chiều dài trên màn luôn của **cùng một cách xếp** (`bestSample`: điểm cuối của `trace`, rồi số của vòng tìm; hai trường
  `best…` rời của máy chủ là hai số lớn nhất độc lập, chỉ dùng khi không có hai nguồn kia) — cách nhiều kiện hơn có thể lấp đầy ít hơn, nên nhãn là
  "Lấp đầy thùng", không "cao nhất". Dưới hình là **đường kết quả** (`RunTrace`): một đại
  lượng — số kiện, đã xếp đủ thì chiều dài — từ `trace` của máy chủ, không có thì từ các lần đọc của phiên; hình `aria-hidden` kèm một câu.
  Kho mẫu (`MockRunProgress`) dùng cùng sân khấu nhưng theo phần việc **đã xét** `checked / workload`: không số lớn, không chiều dài, câu riêng
  (`optimization.running.figure`). Giảm chuyển động thì hình đứng ở mức hiện tại. Cạnh hình là đúng các bước nguồn báo; nguồn nào không có bước
  đó thì không vẽ bước đó.
