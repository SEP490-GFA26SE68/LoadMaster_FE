# Luật: xe chạy trong khung 3D (`src/features/viewer3d/drive/`)

Đọc khi sửa code trong `src/features/viewer3d/drive/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 7 · Operations và scene dùng chung

- **Chạy giả định** (đợt 8; `viewer3d/drive/`) — chỉ ở Planner (kho mẫu, máy chủ), không ở kho, tài xế, bản nhúng, trang giới thiệu. Nút "Chạy
  giả định" ở hàng góc dưới phải khung 3D (chế độ Xem, phương án có kiện) cho xe đã chất hàng chạy thử cả chuyến: đóng cửa, rời kho, vào cua,
  phanh, mở cửa dỡ từng điểm. Đang chạy thì hàng góc, hộp Chi tiết, thanh công cụ và lệnh giao diện của Lumo nghỉ, thanh chạy (`DriveBar`) thay
  thanh phát; tab ẩn hay có hộp thoại thì xe đứng lại. Cảnh và thanh chạy là một gói tải lười (`drive-module.ts`), tải khi rê hay focus vào nút;
  bảng tổng kết là gói riêng nữa (`summary-chunk.ts`), tải khi xe đã lăn bánh.
- Kịch bản chạy là hàm thuần (`drive-timeline.ts`, `drive-controller.ts`, có test); mỗi khung hình `DriveScene` ghi thẳng một ma trận thân xe
  và vài uniform của mặt đường (thế giới chạy ngược, xe đứng giữa cảnh), React chỉ nghe mốc đổi pha, đổi điểm, nhịp dỡ (tối đa 24 nhịp mỗi
  điểm). Số: thứ tự dỡ, kiện phải dời từ `unloadSequence` / `unloadingPass`; kiện dễ đổ, dễ trượt của chặng đầu là số đã lưu của phương án (có
  bản chỉnh chưa duyệt thì tính lại), chặng sau `restraintOf` trên hàng còn lại; tải trục, trọng tâm từ `axleLoadsOf`, `cargoCenterOfMass`.
  Hàm thuần `legFacts` tính trong Web Worker (`useDriveFacts` → `computeLegs`; không có Worker thì ở luồng gọi, mọi đường kết thúc đều
  `terminate`): chặng đầu về trước để xe lăn bánh, các chặng sau về một lượt, chặng chưa về ghi "Đang tính"; chạy lại cùng phương án thì dùng
  lại số đã đủ, dời kiện là tính lại — MOCK RESULT ở kho mẫu, "Ước tính" ở máy chủ và bản chỉnh chưa duyệt. Hình không theo tỉ lệ thời gian,
  quãng đường (màn nói vậy), không hiện vận tốc. Viền `--restraint-mark` chỉ lúc vào cua, phanh, luôn kèm câu "Nếu …" và số kiện; không câu nào nói kiện sẽ
  đổ. Kiện giao sau chắn lối được đưa ra rồi đặt lại; kiện bị che kín mờ tại chỗ. Khói ống xả (`drive-smoke.ts`, chỉ bậc high) phả ra mỗi lần xe
  rời chỗ, ở lại trên đường và tan hết trước khi xe vào cua; mesh dùng chung với trang giới thiệu (`scene/SmokePuffs`: một lượt vẽ, ẩn khi không
  còn bụm nào).
- **Bảng số của lượt chạy.** `DrivePanel`: số của **hàng chở trên chặng đang chạy** (dòng "Khi chở n kiện tới điểm m" nói vậy) — tải trục, trọng
  tâm, kiện dễ đổ hay trượt khi vào cua / phanh, quãng đường, giờ đến, mức hạn, kiện phải dời —, bên trái khung từ 1.024 px, hẹp hơn là một dòng
  ngay trên thanh, bấm mới mở. Hết chuyến thì `DriveSummary` thay nó: mỗi điểm một dòng và dòng cả chuyến (từ 1.024 px là bảng có dòng cuối dính
  đáy, hẹp hơn là danh sách dọc). Quãng đường, thời gian đọc từ tuyến (`drive-route.ts`, thuần: tuyến mẫu của chuyến; máy chủ thì
  `getActiveRoutePlan`, **chỉ gọi sau khi bấm nút** — `useDriveRouteQuery`); chưa tối ưu tuyến, tuyến khác thứ tự điểm hay đọc lỗi thì bỏ số của
  **cả chuyến** kèm một câu lý do. Xe chưa khai đủ trục, phương án chưa kiểm ổn định: câu "chưa có" sẵn có, không số 0. Phương án thiếu
  `unloadingOrder` thì ghi "Thứ tự dỡ gợi ý"; phương án lỗi thời thì dòng báo ở lại suốt lượt chạy và có trong bảng tổng kết. Nút đang giữ con trỏ
  mà bị khoá hay ẩn thì con trỏ về nút chính của thanh.
- Ngân sách lúc chạy với 1.000 kiện: 55 / 45 / 29 lượt vẽ (high / balanced / low), thêm tối đa 5 shader, dịch **một lần** lúc "đang chuẩn bị" —
  sau khi mọi effect của lần dựng cảnh đã chạy (`DrivePreparation`) —, xe lăn rồi thì không shader nào dựng thêm (`e2e/drive-budget.spec.ts` đếm;
  `e2e/planner-drive.spec.ts` đi hết chuyến và so chữ trên bảng với hàm thuần qua `src/test/drive-expected.ts`). Máy chậm
  (hai mẫu chậm liền nhau) lùi dần: hạ độ phân giải → bỏ cảnh ven đường và khói → ngừng vẽ lại bóng → hạ bậc, chỉ hạ bậc lúc xe đứng. Rê chuột
  không dò tia vào kiện (`CargoInstances pickable={false}`). Giảm chuyển động: chuỗi cảnh đứng yên, bấm "Điểm kế" để đi tiếp (`driveStills`).
