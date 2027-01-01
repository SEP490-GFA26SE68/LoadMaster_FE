# Luật: số đếm của trợ lý Lumo (`src/features/platform/assistant-stats/`)

Đọc khi sửa code trong `src/features/platform/assistant-stats/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 9 · Nối backend

- **Số đếm xu hướng của trợ lý Lumo** (`/nen-tang/tro-ly-lumo`, `assistantStats.view`; chỉ khi nhóm `assistant` nối máy chủ — kho mẫu không đếm
  gì nên không có mục điều hướng, mở thẳng đường dẫn là về màn chính; `platform/assistant-stats/`, DTO ở `assistant-stats-dto.ts`): đọc
  `GET /api/assistant/route-stats?from&to` (ngày `YYYY-MM-DD` giờ Việt Nam, tính cả hai đầu, tối đa 90 ngày — dài hơn là 400 `INVALID_INPUT`).
  Khoảng ngày trên URL (`tu`, `den`; mặc định 30 ngày tới hôm nay), ba nút chọn nhanh 7 · 30 · 90 ngày; form không gửi khoảng sai thứ tự,
  thiếu ngày hay quá 90 ngày và nói lý do dưới ô. Bốn ô số: tổng lượt, tỉ lệ trả ngay không gọi mô hình (`SMALL_TALK` + `PREPARED` +
  `CACHED` trên tổng), lượt gọi mô hình, tỉ lệ hỏi chi tiết (`ESCALATED` / `PREPARED`) — mẫu số 0 là "—" kèm lý do; bảng năm đường trả lời
  (số + phần của tổng), tỉ lệ ngôn ngữ, bảng chủ đề sắp xếp được (tên là câu hỏi trên nút gợi ý `assistant.topics.<id>.chip`, không rõ chủ đề
  là một dòng). Chủ đề từ 30 % hỏi chi tiết với ít nhất 5 lượt soạn sẵn mang nhãn "Nên xem lại câu soạn sẵn" (`needsReview`, luật thuần
  `assistant-stats.ts`). `partial` (máy chủ không đọc được nơi lưu bền) là banner cảnh báo; tổng 0 là trạng thái rỗng. Không chuỗi theo
  ngày nên không biểu đồ; số không chứa chữ khách gõ hay mã khách, màn nói điều đó.
