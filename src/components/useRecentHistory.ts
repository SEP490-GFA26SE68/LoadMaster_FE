import { useState } from 'react'

/** Số lần mới nhất một thẻ lịch sử hiện sẵn (THIET-KE luật 4). */
export const RECENT_HISTORY = 3

/**
 * Lịch sử thu gọn: `items` xếp mới nhất trước; hiện `RECENT_HISTORY` lần đầu cùng những lần `keep` giữ lại (lần có bản đã duyệt), phần
 * còn lại chờ người dùng mở bằng `HistoryToggle`.
 */
export function useRecentHistory<T>(items: readonly T[], keep: (item: T) => boolean) {
  const [expanded, setExpanded] = useState(false)
  const recent = items.filter((item, index) => index < RECENT_HISTORY || keep(item))
  return {
    shown: expanded ? items : recent,
    hiddenCount: items.length - recent.length,
    expanded,
    toggle: () => setExpanded((value) => !value),
  }
}
