# Luật: phương án mẫu (`src/features/marketing/sample-plan/`)

Đọc khi sửa code trong `src/features/marketing/sample-plan/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **Phương án mẫu** `/phuong-an-mau` (`marketing/sample-plan/`, `SamplePlanPage`; phần 3D `viewer3d/SamplePlanViewer` tải lười): chuyến mẫu
  366 kiện, bốn điểm giao, **cùng truy vấn** lần chạy mẫu với khung 3D mở đầu (`useLandingSample`) trong khung 3D xoay được, bấm vào kiện
  được (cùng `SceneCanvas`, InstancedMesh). Chọn phương án (`StagePlans`), "Xếp hàng" theo `loadingOrder` hoặc "Dỡ hàng" ở điểm 1–4
  theo `unloadingOrder` (`viewer3d/sample/useSamplePlayback`, `useUnloadPlayback`: kiện điểm sau chắn lối có viền cảnh báo, che kín thì dừng
  kèm nút bỏ qua); `Timeline` phát / dừng / từng bước, phím Space · ← · → · Home trên cả trang; bốn góc nhìn; số của chuyến và của điểm kèm
  "Tính thế nào?". Trạng thái trên URL, slug không dấu (`sample-plan-url.ts`): `phuong-an=a|b|c`, `che-do=xep|do`, `diem=1–4`, `goc=…`
  (không ghi thì là B · xếp · góc chéo; liên kết app dựng luôn ghi `phuong-an` và `che-do`), giữ tham số khác (`lang`, `debug`). "Sao chép liên kết" (`ShareLink`): có `navigator.share` thì
  "Chia sẻ liên kết", không thì bộ nhớ tạm, phản hồi ở `role="status"`; không có cả hai thì không có nút. Không MOCK RESULT: một câu nguồn.
  Lối ra là logo kèm mũi tên về `/gioi-thieu`; một nút chính như khối mở đầu (`SampleCta`). Không WebGL / tiết kiệm dữ liệu / lỗi: `CargoArtwork`
  kèm câu, số vẫn đủ. Giảm chuyển động: không tự phát, thùng đầy. Từ 1.024 px khung 3D trái, cột số phải tự cuộn (trang cao đúng khung nhìn);
  hẹp hơn khung ở trên, cột ở dưới, nút 56 px trên máy cảm ứng. Lối vào: nút "Toàn màn hình" của khung 3D mở đầu (giữ phương án đang chọn) và
  liên kết của bản thử. `e2e/sample-plan.spec.ts`.
