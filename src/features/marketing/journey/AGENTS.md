# Luật: "Một chuyến hàng trên LoadMaster" (`src/features/marketing/journey/`)

Đọc khi sửa code trong `src/features/marketing/journey/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 1 · Sản phẩm

- **"Một chuyến hàng trên LoadMaster"** (`marketing/journey/`, `LandingJourney`): năm chặng theo thứ tự (`CHAPTERS` ở `journey-model.ts`) —
  Lập chuyến và chọn phương án (điều phối viên) · Soạn và xếp ở kho (nhân viên kho) · Trên đường (điều phối viên) · Tại điểm giao (tài xế) ·
  Giao xong, báo cáo và tính lương (quản lý công ty) —, mỗi chặng một `RoleBadge`, một đoạn chữ và một hình dựng từ chính ứng dụng: bảng so các
  phương án của lần chạy mẫu (`JourneyPlans`, bốn chỉ số của bộ chọn phương án, "Tốt nhất" trung tính như màn So sánh) kèm hai số cố định của một lần chạy, ba cách đối chiếu,
  sơ đồ tuyến kèm mức hạn, số của điểm 1 (`JourneyStop`), phiếu lương chỉ có tên dòng (`payroll.statement.*`, không số). Cạnh danh sách là
  thùng xe SVG dính theo cuộn (`JourneyTruck`, `aria-hidden`; từ 1.024 px là cột phải, hẹp hơn là dải dính dưới đầu trang): 35 kiện của
  bốn điểm giao, lên xe ở chặng kho (điểm cuối trước, từ sàn lên), xuống xe ở chặng điểm giao (điểm 1 trước, từ trên xuống) — hình học
  thuần `truckBoxes`, có test. Từ 1.024 px mỗi chặng cao ít nhất 40 % khung nhìn (chặng cuối không) để thùng xe có quãng cuộn mà không để
  khoảng trống lớn giữa các chặng; dưới 640 px chặng cao theo nội dung, không vạch nối và ô icon (còn `RoleBadge`, chữ 16 px trên máy cảm
  ứng), sơ đồ tuyến chỉ còn chip mức hạn, bảng so tràn hết bề ngang, chặng cuối không có phiếu lương — cả phần không quá 2.200 px ở 390 px. `useJourneyProgress` (IntersectionObserver, một khung hình mỗi lần cuộn, mốc 55 % chiều cao khung nhìn) ghi
  thẳng vào DOM `--p`, `data-chapter`, `data-reached` — không state React theo cuộn. Không IntersectionObserver thì không ghi gì, CSS giữ thùng
  đầy (`--p` mặc định 0,5); giảm chuyển động thì hình đổi theo chặng, không theo từng điểm cuộn; chữ không bao giờ ẩn chờ cuộn. Bảng và số của
  điểm 1 đọc **cùng truy vấn** lần chạy mẫu với khung 3D (`useJourneySample`, khoá `['landing', 'sample-candidates']`); không Web Worker hay
  bật tiết kiệm dữ liệu thì không chạy — vạch giữ chỗ và một câu nói vì sao.
