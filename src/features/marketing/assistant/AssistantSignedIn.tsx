import { useLayoutEffect } from 'react'
import { Outlet } from 'react-router'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { assistantSession } from './assistant-session'

/**
 * Layout route đứng trên mọi màn đã đăng nhập (`App.tsx`, trên `RequireAuth`): báo cho phiên trợ lý (`assistantSession.setSignedIn`) ai đang đăng nhập.
 *
 * **Vì sao không dựa vào các nút mở trợ lý.** Khung ứng dụng và màn toàn màn hình (kho, tài xế, Planner) là hai nhánh con của cùng nhóm
 * route, mỗi nhánh có nút trợ lý riêng — và nút của Planner chỉ dựng sau khi chunk của màn và dữ liệu phương án tải xong. Người dùng bấm "Xác
 * nhận" của thẻ đề xuất rồi mở một màn như thế thì có lúc không có nút nào trên màn, dù vẫn đang đăng nhập. Layout này đứng yên suốt lúc đó, và
 * cả khi `RequireAuth` thay Outlet bằng Navigate lúc đăng xuất (`user` về `null`): nó vẽ lại với `null` trước khi route đổi.
 *
 * Báo trong **layout effect**, không phải effect thường: việc báo nằm trong chính lượt commit đã đổi `user` của `AuthProvider`, không trễ thêm
 * một lượt effect nào (khoảng hở còn lại chỉ là từ lúc `setUser` được gọi tới lúc React commit — một tác vụ của scheduler). Không báo `null`
 * khi layout bị gỡ (người dùng sang một trang công khai mà vẫn đăng nhập): mã cuối cùng đã báo vẫn đúng cho tới khi có người khác báo.
 */
export function AssistantSignedIn() {
  const id = useAuthSafe()?.user?.id ?? null
  useLayoutEffect(() => {
    assistantSession.setSignedIn(id)
  }, [id])
  return <Outlet />
}
