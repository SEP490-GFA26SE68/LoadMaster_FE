import type { AssistantLink } from './assistant-api'
import { openableLinks } from './assistant-links'

/**
 * Lumo tự mở màn người dùng vừa bảo mở (thuần). Máy chủ đã dựng đường dẫn theo danh sách cho phép; màn kiểm lại và chỉ mở khi mọi chốt cùng qua:
 * có lệnh mở; đường dẫn trong app mà vai trò mở được (`openableLinks`, `canOpen`); người dùng vẫn đang ở màn lúc hỏi (`askedAt` — đi
 * sang màn khác trong lúc chờ thì không kéo họ về); khung chat còn dựng (`here` là `null` khi đã gỡ), còn mở và Planner không đang
 * Chỉnh sửa; và chưa ở đúng màn đó. Trả đường dẫn cần mở, hoặc `null` là không mở gì — liên kết dưới câu trả lời vẫn còn đó.
 *
 * Đích rời khung ứng dụng (`leavesApp`: trang công khai như Bảng giá, nơi nút trợ lý là của khách — bề mặt khác) thì không tự mở: đi sang đó là
 * `assistantSession.bind` đóng cuộc trò chuyện vừa có câu trả lời. Người dùng vẫn bấm liên kết được nếu muốn.
 *
 * "Đúng màn đó" so cả query: `/kho?chuyen=42` (phiên đang tải một chuyến) không phải `/kho` (danh sách chuyến), nên đích `/kho` vẫn mở khi
 * màn bây giờ có query. Còn "người dùng vẫn ở màn lúc hỏi" chỉ so đường dẫn — query đổi trong lúc chờ không tính là đi sang màn khác.
 */
export function pageToOpen({ navigate, canOpen, leavesApp, askedAt, here, hereSearch, panelOpen, editing, isThere }: {
  navigate: AssistantLink | null
  canOpen: (to: string) => boolean
  /** Đích rời khung ứng dụng sang bề mặt khác của trợ lý (trang công khai, khi đang ở trong ứng dụng). */
  leavesApp: (to: string) => boolean
  /** Đường dẫn của màn lúc gửi câu hỏi. */
  askedAt: string
  /** Đường dẫn của màn bây giờ; `null` khi khung chat đã bị gỡ. */
  here: string | null
  /** Query của màn bây giờ, kể cả dấu `?` (`''` khi không có) — chỉ dùng để biết đích có chính là màn đang đứng không. */
  hereSearch: string
  panelOpen: boolean
  /** Planner đang Chỉnh sửa. */
  editing: boolean
  /** Nơi gọi biết thêm một cách gọi khác của đúng màn đó (`/chuyen/14` cũng là chuyến `TRIP-1`): hỏi với đường dẫn của màn bây giờ. */
  isThere?: (here: string) => boolean
}): string | null {
  if (navigate === null || here === null || here !== askedAt || !panelOpen || editing) return null
  const [link] = openableLinks([navigate], canOpen)
  return link === undefined || link.to === `${here}${hereSearch}` || isThere?.(here) === true || leavesApp(link.to) ? null : link.to
}
