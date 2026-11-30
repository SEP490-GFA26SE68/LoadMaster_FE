import { useLayoutEffect } from 'react'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { assistantSession } from './assistant-session'
import { signedInKey } from './signed-in-key'

/**
 * Báo cho phiên trợ lý (`assistantSession.setSignedIn`) ai đang đăng nhập, bằng `signedInKey` (mã **và** email: ở chế độ Keycloak hai người thật
 * cùng vai trò có cùng `User.id`) — cùng khoá với chủ cuộc trò chuyện ở `useAssistantLauncher`, nên hai chỗ không lệch nhau. Không vẽ gì. Đặt **một lần** trong `Providers` (`app/providers.tsx`), bên
 * trong `AuthProvider`: luôn có mặt — ở khung ứng dụng, màn toàn màn hình lẫn trang công khai, và không phụ thuộc vào cây route.
 *
 * **Vì sao không dựa vào các nút mở trợ lý.** Khung ứng dụng và màn toàn màn hình (kho, tài xế, Planner) là hai nhánh con của cùng nhóm
 * route, mỗi nhánh có nút trợ lý riêng — và nút của Planner chỉ dựng sau khi chunk của màn và dữ liệu phương án tải xong. Người dùng bấm "Xác
 * nhận" của thẻ đề xuất rồi mở một màn như thế thì có lúc không có nút nào trên màn, dù vẫn đang đăng nhập. Thành phần này đứng yên suốt lúc đó;
 * đăng xuất ở trang công khai (không có nút trợ lý của ứng dụng) cũng được báo.
 *
 * Báo trong **layout effect**, không phải effect thường: việc báo nằm trong chính lượt commit đã đổi `user` của `AuthProvider`, không trễ thêm
 * một lượt effect nào (khoảng hở còn lại chỉ là từ lúc `setUser` được gọi tới lúc React commit — một tác vụ của scheduler).
 */
export function AssistantSignedIn() {
  const person = signedInKey(useAuthSafe()?.user)
  useLayoutEffect(() => {
    assistantSession.setSignedIn(person)
  }, [person])
  return null
}
