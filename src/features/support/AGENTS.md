# Luật: yêu cầu hỗ trợ (`src/features/support/`)

Đọc khi sửa code trong `src/features/support/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 9 · Dữ liệu dùng chung và tối ưu

- **Yêu cầu hỗ trợ** (FE-8-07, D-67; `features/support`; backend chưa có entity — Q-18). Kiểu `SupportTicket` (`support-model.ts`, mã `TKT-NNN`): công ty,
  người gửi (tên chụp lúc gửi), loại `TECHNICAL | BILLING`, tiêu đề (≤ 120 ký tự), mô tả (≤ 2.000), trạng thái `OPEN | IN_PROGRESS | CLOSED`, các lần
  trả lời (người, vai trò, nội dung, giờ — tên và vai trò cũng chụp lúc trả lời vì người của công ty không đọc được tài khoản nền tảng). Kho
  (`db-support.ts`, `ctx.scope.supportTickets` theo công ty rồi lọc tiếp theo người gửi): **người của công ty chỉ thấy và trả lời yêu cầu do chính
  mình gửi** — của đồng nghiệp hay của công ty khác đọc là `NOT_FOUND`, ghi vào yêu cầu của công ty khác `FORBIDDEN_COMPANY`; **hỗ trợ khách hàng
  thấy mọi yêu cầu** và là người duy nhất đổi trạng thái (`setSupportTicketStatus`, kể cả mở lại); kho còn `getSupportCompanyPanel` (gói,
  `planStatus` tính theo đồng hồ, số dư, 20 giao dịch credit gần nhất, qua `ctx.scope.platform*`) nhưng không màn nào đọc; vai trò nền tảng khác `ROLE_NOT_ALLOWED`; gửi và
  trả lời cần phiên (`NOT_SIGNED_IN`). Hỗ trợ khách hàng trả lời yêu cầu Mở thì yêu cầu sang Đang xử lý; yêu cầu Đóng không nhận trả lời
  (`TICKET_CLOSED`, mở lại bằng đổi trạng thái); sai dữ liệu `TICKET_INVALID`. Nhật ký nhóm `ticket` (`created` mang `ticketKind`, `replied` mang
  người gửi ở `requestedBy`, `statusChanged` mang `ticketStatus`) — **thuộc công ty của yêu cầu** (tham số `companyId` của `ctx.log`) dù người làm
  là tài khoản nền tảng, nên chuông của người gửi nhận được. Seed (`seed-support.ts`): `TKT-001` (Long Bình, Mở, `US-0001`), `TKT-002` (Phương Nam, Đã đóng, `US-PN-03`). **Người dùng công ty**: hộp thoại
  `SupportTicketDialog` mở từ mục "Yêu cầu hỗ trợ" của menu tài khoản (`NavRail`, và `AccountMenu` 56 px của kho, tài xế — cỡ cảm ứng ở nút, ô nhập,
  chữ) — danh sách yêu cầu của mình, gửi yêu cầu mới, đọc và trả lời. **`/ho-tro`** (`support.handle`, màn chính của hỗ trợ khách hàng): bảng mọi
  yêu cầu (hoạt động gần nhất trước; lọc `cong-ty`, `loai`, `trang-thai`, tìm theo tiêu đề / mã / người gửi — trên URL), `?ticket=<mã>` mở cuộc trao
  đổi ở cột phải (bong bóng `ChatBubble`, trả lời, ô "Trạng thái yêu cầu"); chưa chọn thì cột phải là hàng khách đang chờ (`SupportIdlePanel`: đếm
  cả danh sách, không theo bộ lọc; ba yêu cầu chờ lâu nhất, `longestWaiting`). Ô đầu dòng `TicketTurnMark` nói lượt của ai (`ticketTurn`,
  `ticket-view.ts`, thuần); danh sách của máy chủ không kèm trao đổi nên yêu cầu đang giữ đọc là "Đang xử lý", không đoán ai nhắn cuối. Màn
  không có khung thông tin công ty, gói hay giao dịch credit của khách; màn không có nút chính
  ngoài "Gửi trả lời". Khoá Query `['support', 'tickets']`, `['support', 'thread', mã yêu cầu]`, `staleTime: 0`; mọi lần ghi làm mới `['support']`, `['audit']`, `['notifications']`.
