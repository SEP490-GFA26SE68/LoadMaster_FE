# Luật: liên hệ của khách (`src/features/contacts/`)

Đọc khi sửa code trong `src/features/contacts/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.
Xem thêm — form liên hệ và màn `/lien-he-khach` còn ở khối "Liên hệ" cuối `src/features/marketing/`.

## Mục 9 · Nối backend

- **Liên hệ của khách, yêu cầu hỗ trợ** (`contacts`, `support`): form công khai gửi `POST /api/contact-guests` không token (mã gói chỉ gửi khi
  là số của backend); `/lien-he-khach` đọc `GET /api/contact-guests`, lưu `PATCH …/{id}` — bỏ người nhận việc là cờ `unassign: true` (máy chủ
  bỏ qua `assignedToId: null`), người nhận ngoài hai vai trò xử lý là 400 `CONTACT_ASSIGNEE_INVALID`; người nhận việc được đọc ở
  `GET /api/contact-guests/handlers` (quản trị hệ thống, hỗ trợ khách hàng đang hoạt động). Yêu cầu hỗ trợ:
  `GET`, `POST` (Kỹ thuật → `SYSTEM_BUG`, Thanh toán → `BILLING`; `ALGORITHM_ERROR` đọc là Kỹ thuật), `PATCH …/{id}` chỉ gửi `status`;
  trao đổi ở bảng của máy chủ: `GET` / `POST /api/support-tickets/{id}/replies` (`{ message }`, trả cả yêu cầu lẫn trao đổi; trả lời yêu cầu Đã
  giải quyết thì mở lại, đội hỗ trợ trả lời yêu cầu Mở thì sang Đang xử lý; yêu cầu Đã đóng là 409 `SUPPORT_TICKET_CLOSED`). Danh sách không
  mang trao đổi nên màn đọc trao đổi riêng cho đúng các yêu cầu đang vẽ (`useTicketThreadsQuery`, `SUPPORT_SOURCE.threads`: yêu cầu của mình ở
  hộp thoại, yêu cầu của công ty đang chọn ở `/ho-tro`); trao đổi cũ trong `resolutionNote` chỉ còn là giá trị tạm của danh sách. Giờ hoạt động
  gần nhất là `updatedAt` của máy chủ. `SUPPORT_SOURCE` thêm trạng thái `RESOLVED`, bỏ danh bạ công ty. `ticketsToDisplay` chỉ
  chọn yêu cầu để vẽ (hỗ trợ khách hàng thấy hết, người khác chỉ yêu cầu của mình) — **bộ lọc hiển thị, không phải kiểm quyền**: quyền xem
  do backend quyết.

## Mục 9 · Dữ liệu dùng chung và tối ưu

- **Liên hệ của khách** (entity `ContactOfGuest` của backend; `contact-model.ts`, `db-contacts.ts`, `DbState.guestContacts`, seed `seed-contacts.ts`).
  `GuestContact` (`LH-NNN`): họ tên, email, số điện thoại / tên công ty / gói quan tâm / nội dung tuỳ chọn, loại `INQUIRY | DEMO_REQUEST | PRICING |
  CONTRACT | OTHER`, trạng thái `NEW | IN_PROGRESS | RESOLVED | CLOSED`, người nhận việc (mã + tên chụp lúc giao), ghi chú nội bộ, `resolvedAt` (lần
  đầu thành Đã giải quyết / Đã đóng, giữ khi mở lại). **Gửi không cần phiên** và không qua phạm vi công ty (`createGuestContact`): kho kiểm độ dài theo
  cột của backend (`CONTACT_LIMITS`), email, loại, gói có trong danh mục — sai là `CONTACT_INVALID { field }`; yêu cầu mới luôn `NEW`. Đọc và sửa đi
  qua `ctx.scope.guestContacts` (phiên của một công ty: `ROLE_NOT_ALLOWED`) rồi chỉ hai vai trò `CONTACT_HANDLER_ROLES` (quản trị hệ thống, hỗ trợ khách hàng). `updateGuestContact(id, {
  status?, assignedToId?, note? })`: trạng thái đổi mọi chiều, người nhận việc là người đang hoạt động của hai vai trò đó (`null` bỏ người nhận),
  `note: ''` xoá ghi chú; không đổi gì thì không ghi. Nhật ký nhóm `contact` (`received` — người làm "Chưa đăng nhập" —, `updated` mang `fields`)
  **không thuộc công ty nào** nên chỉ quản trị hệ thống đọc; đối tượng là liên kết `/lien-he-khach?lien-he=<mã>` cho người có `contacts.handle`.
