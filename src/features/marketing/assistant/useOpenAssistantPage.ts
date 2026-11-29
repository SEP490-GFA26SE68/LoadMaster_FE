import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { canOpenRoute, isPublicRoute } from '@/app/route-access'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import type { AssistantLink } from './assistant-api'
import { pageToOpen } from './assistant-navigate'
import { ASSISTANT_PANEL_ID, assistantSession } from './assistant-session'
import { useAssistantSurface } from './assistant-surface'
import { viewerEditing } from './viewer-bridge'

/**
 * Khung chat đang bị một hộp thoại modal khác che — ví dụ "Rời trang khi chưa lưu?" sau khi người dùng bấm một liên kết của thanh điều hướng.
 * Dấu hiệu đáng tin là `pointer-events: none` của chính khung: khi một lớp Radix modal mở phía trên, mọi lớp bên dưới (kể cả khung chat không modal
 * từ 768 px) bị `DismissableLayer` đặt `pointer-events: none` — không bấm được gì trong khung. Không dùng `aria-hidden`: Radix (`aria-hidden` của nó)
 * bỏ qua phần tử chứa vùng `aria-live`, mà khung chat có hai vùng như vậy nên không bao giờ bị ẩn. Tờ phủ cả màn dưới 768 px cũng là modal nhưng là lớp
 * trên cùng (`pointer-events: auto`): không tính là bị che.
 */
function panelCovered(): boolean {
  const panel = document.getElementById(ASSISTANT_PANEL_ID)
  return panel !== null && getComputedStyle(panel).pointerEvents === 'none'
}

/**
 * **Lumo tự mở màn** — chỗ chung của hai việc Lumo làm sau khi người dùng đã nhờ hay đã bấm Xác nhận: câu trả lời mang `navigate` (`useAssistantChat`)
 * và thẻ đề xuất đã gửi xong mọi yêu cầu (`useConfirmProposal`). Trả hàm `open(link, askedAt, isThere?)` (`isThere`: nơi gọi biết màn bây giờ đã là đích dù đường dẫn viết khác); `pageToOpen` quyết định có mở không — màn lúc hỏi /
 * lúc bấm (`askedAt`) so với màn bây giờ (`here`, `null` khi thành phần dùng hook đã bị gỡ; đường dẫn cộng query), khung chat còn mở và không bị
 * hộp thoại modal khác che (`panelCovered`), Planner không đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt, vai trò mở được màn đó, đích không rời
 * khung ứng dụng sang trang công khai (`isPublicRoute`), chưa ở đó. Mở thì `navigate(to)` — trang đang có dữ liệu chưa lưu vẫn hiện hộp "Rời trang"
 * của nó — và `onLeave` chạy trước (khung chat dưới 768 px, tờ phủ cả màn, đóng trước; từ 768 px không truyền `onLeave`, khung vẫn mở). Không mở
 * thì không làm gì: liên kết hay nút "Mở chuyến" là đường mở bằng tay.
 *
 * Trạng thái sống (màn, quyền, Planner, khung chat) đọc lúc gọi `open`, không phải lúc dựng hook: vòng gửi của thẻ có thể kéo dài vài giây.
 */
export function useOpenAssistantPage(onLeave?: () => void): (link: AssistantLink, askedAt: string, isThere?: (here: string) => boolean) => void {
  const role = useAuthSafe()?.user?.role
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const surface = useAssistantSurface()
  // Màn bây giờ (đường dẫn và query), đặt trước khi vẽ; về `null` khi gỡ thành phần (lúc đổi màn, effect chạy lại ngay trong cùng lượt commit)
  const here = useRef<{ pathname: string; search: string } | null>(null)
  useLayoutEffect(() => {
    here.current = { pathname, search }
    return () => {
      here.current = null
    }
  }, [pathname, search])

  return (link, askedAt, isThere) => {
    const to = pageToOpen({
      navigate: link,
      canOpen: (path) => canOpenRoute(path, (permission) => can(role, permission)),
      leavesApp: (path) => surface === 'app' && isPublicRoute(path),
      askedAt,
      here: here.current?.pathname ?? null,
      hereSearch: here.current?.search ?? '',
      panelOpen: assistantSession.get().open && !panelCovered(),
      editing: viewerEditing(),
      isThere,
    })
    if (to === null) return
    onLeave?.()
    void navigate(to)
  }
}
