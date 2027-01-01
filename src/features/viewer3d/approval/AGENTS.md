# Luật: duyệt phương án ở Planner (`src/features/viewer3d/approval/`)

Đọc khi sửa code trong `src/features/viewer3d/approval/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 7 · Operations và scene dùng chung

- **Luật duyệt** (FE-5b-08, D-80). Chặn Duyệt: phương án lỗi thời, **còn kiện chưa xếp** (phương án
  vẫn mở xem được, `PlanUnfitNotice` nói vì sao thiếu), lỗi ràng buộc. Tải trục, trọng tâm, kiện dễ đổ / dễ trượt là cảnh báo, không chặn. Tooltip + `aria-describedby` của nút nói **đúng loại lý
  do** — "Chưa duyệt được: còn 2 kiện chưa xếp và 1 lỗi ràng buộc." — ghép từ `blockerSummary` của domain bằng
  `format.list` (`useViewerApproval`); hộp thoại liệt kê từng lý do. **Mức hạn** lấy từ tuyến đã tối ưu của chuyến (`SceneStop.eta`,
  `deadline`, `deadlineStatus` → `deadlineReview`): điểm **sát hạn** chỉ hiện trong hộp duyệt kèm giờ đến dự kiến và hạn, không hỏi thêm;
  có điểm **trễ hạn dự kiến** thì bấm Duyệt mở **bước xác nhận** ngay trong hộp thoại (`LateStopsConfirm`: "Duyệt dù có điểm trễ hạn?",
  liệt kê điểm, giờ đến dự kiến, hạn, kèm MOCK RESULT vì giờ đến là của mock tối ưu tuyến) — "Vẫn duyệt" mới gửi Duyệt kèm `force`,
  "Quay lại" về bước xem xét; mỗi lần mở hộp thoại bắt đầu lại từ bước xem xét. Chuyến không có tuyến thì hộp duyệt không nói gì về
  hạn. Kho kiểm lại tất cả (mục 9): giao diện bị bỏ qua thì Duyệt vẫn bị từ chối; kho từ chối thì toast kèm câu của kho.
