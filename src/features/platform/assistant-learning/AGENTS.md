# Luật: Lumo học (`src/features/platform/assistant-learning/`)

Đọc khi sửa code trong `src/features/platform/assistant-learning/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 9 · Nối backend

- **Lumo học** (`/nen-tang/lumo-hoc`, `assistantLearning.manage`: quản trị hệ thống, hỗ trợ khách hàng; chỉ khi nhóm `assistant` nối máy chủ — kho mẫu
  không có bảng học nên không có mục điều hướng, mở thẳng đường dẫn là về màn chính; `platform/assistant-learning/`, DTO ở
  `assistant-learning-dto.ts`, luật thuần ở `assistant-learning.ts`, lớp mạng `assistant-learning-api.ts` trên `/api/assistant/learning`): nhân viên
  xem số liệu và câu Lumo trả lời yếu của 14 ngày gần nhất (`GET /signals`; câu yếu kèm loại, lý do, kênh), cho Lumo soạn nháp từ các câu đó
  (`POST /drafts`: chờ tới 95 giây — `ASSISTANT_TIMEOUT_MS` —, nút khoá khi đang chạy, không tự thử lại, bấm đôi không gửi lần hai), thêm / sửa
  mục kiến thức (tiêu đề ≤ 120, nội dung ≤ 600, câu hỏi và đáp án kiểm ≤ 500 chữ), hỏi thử (`POST /knowledge/{id}/try`, chỉ nháp và đã duyệt),
  duyệt, từ chối, gỡ, và chép ca kiểm (nút "Chép ca eval", `GET /eval-cases` vào clipboard; clipboard lỗi thì hiện JSON trong ô chỉ-đọc; chữ
  trên màn gọi là "câu hỏi kiểm tra", "eval" chỉ còn ở tên nút; hai nút đầu màn có hai khoá riêng). Danh sách đọc **bốn lần** `GET /knowledge?status=`
  (DRAFT, APPROVED, REJECTED, RETIRED): một lần đọc chung bị cắt ở 200 mục mới nhất của mọi trạng thái, làm rơi mục đã duyệt cũ khỏi danh sách và
  không còn gỡ được. Ba tab Nháp · Đã duyệt · Đã gỡ (đã bỏ và đã gỡ gộp, mới nhất trước); danh sách nào trả đủ 200 mục thì tab của nó nói chỉ liệt
  kê 200 mục mới nhất (tab gộp giữ đúng 200 mục mới nhất của cả hai). **Duyệt** luôn qua hộp xác nhận hiện đối tượng,
  tiêu đề và nội dung đầy đủ (thân cuộn là vùng có tên, focus được bằng bàn phím) rồi gửi `{ updatedAt }` y nguyên của bản đang hiện; **sửa** cũng gửi `updatedAt` của bản người sửa đã mở. Gỡ cũng
  xác nhận; từ chối và sửa thì không. 409 `ASSISTANT_KNOWLEDGE_STATE` khi duyệt: đóng hộp, tải lại danh sách, báo "Nội dung vừa đổi, hãy đọc
  lại rồi duyệt"; khi sửa: form vẫn mở với chữ đã gõ, tải lại danh sách, nút Lưu khoá (bản đã mở là bản cũ) — không mất chữ nào. Câu yếu của
  kênh `APP` không bao giờ mang `reply` (chữ của công ty khách không lên màn nền tảng) nên chỉ hiện câu hỏi. Mọi chữ từ máy chủ vẽ thành text,
  không HTML hay Markdown có liên kết; câu trả lời của Hỏi thử nằm trong vùng `role="status"` có mặt từ đầu. Xong thao tác với mục kiến thức, focus đi tới
  thông báo kết quả (nút vừa bấm thường đã sang tab khác), không rơi về body. 503 `ASSISTANT_LEARNING_UNAVAILABLE` (chưa chạy V63) là một trạng thái rỗng "Chưa bật phần học (chưa chạy
  V63)" và ẩn các nút thao tác. Đầu màn có một câu nói câu hỏi đã che email, số điện thoại và câu trả lời của công ty khách không hiện ở đây.
