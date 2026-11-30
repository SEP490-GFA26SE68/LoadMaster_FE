/**
 * Khoá để trợ lý biết "cùng một người": mã người dùng **và** email (viết thường, cắt khoảng trắng).
 *
 * Mã một mình không đủ. Ở chế độ Keycloak `User.id` là mã của tài khoản mẫu cùng vai trò (`userFromBackend`: danh tính — tên, email — từ backend,
 * còn mã người dùng và công ty là của `standIn`), nên hai người thật cùng vai trò, kể cả ở hai công ty khác nhau, có **cùng** `User.id`. Email thì
 * khác nhau (Keycloak giữ email duy nhất). `User` hiện không có mã backend (`id` số, `keycloakId` của hồ sơ `GET /api/users/me`) — đó mới là
 * khoá chắc nhất nhưng thêm vào `User` là việc của lớp đăng nhập, không phải của trợ lý; khi `User` mang mã đó thì chỉ sửa ở đây.
 *
 * Cập nhật hồ sơ mà không đổi email (tên, số điện thoại, cờ khoá) giữ nguyên khoá. Không có email (rỗng, thiếu) thì chỉ còn mã. `null` là chưa ai
 * đăng nhập. Dùng ở **hai** chỗ để chúng không bao giờ lệch nhau: chủ của cuộc trò chuyện (`useAssistantLauncher` → `assistantSession.bind`) và
 * người đang đăng nhập (`AssistantSignedIn` → `assistantSession.setSignedIn`, cái dừng việc chạy dở của thẻ đề xuất).
 */
export function signedInKey(user: { readonly id: string; readonly email?: string | null } | null | undefined): string | null {
  if (user === null || user === undefined) return null
  // JSON để mã và email không thể ghép lại thành cùng một chuỗi từ hai người khác nhau
  return JSON.stringify([user.id, (user.email ?? '').trim().toLowerCase()])
}
