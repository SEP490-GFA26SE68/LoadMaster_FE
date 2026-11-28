import type { AssistantLink } from './assistant-api'
import { openableLinks } from './assistant-links'

/**
 * Lumo tự mở màn người dùng vừa bảo mở (thuần). Máy chủ đã dựng đường dẫn theo danh sách cho phép; màn kiểm lại và chỉ mở khi mọi chốt cùng qua:
 * có lệnh mở; đường dẫn trong app mà vai trò mở được (`openableLinks`, `canOpen`); người dùng vẫn đang ở màn lúc hỏi (`askedAt` — đi
 * sang màn khác trong lúc chờ thì không kéo họ về); khung chat còn dựng (`here` là `null` khi đã gỡ), còn mở và Planner không đang
 * Chỉnh sửa; và chưa ở đúng màn đó. Trả đường dẫn cần mở, hoặc `null` là không mở gì — liên kết dưới câu trả lời vẫn còn đó.
 */
export function pageToOpen({ navigate, canOpen, askedAt, here, panelOpen, editing }: {
  navigate: AssistantLink | null
  canOpen: (to: string) => boolean
  /** Đường dẫn của màn lúc gửi câu hỏi. */
  askedAt: string
  /** Đường dẫn của màn bây giờ; `null` khi khung chat đã bị gỡ. */
  here: string | null
  panelOpen: boolean
  /** Planner đang Chỉnh sửa. */
  editing: boolean
}): string | null {
  if (navigate === null || here === null || here !== askedAt || !panelOpen || editing) return null
  const [link] = openableLinks([navigate], canOpen)
  return link === undefined || link.to === here ? null : link.to
}
