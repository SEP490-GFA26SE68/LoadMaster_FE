import { useEffect, useState } from 'react'
import { canCreateWebGL, usesSoftwareRenderer } from '@/features/viewer3d/software-renderer'

/** Trình duyệt không có `requestIdleCallback` (Safari): chờ màn hiện xong rồi mới hỏi. */
const SETTLE_MS = 500

/**
 * Máy không có card đồ hoạ (hay trình duyệt không dựng được WebGL): hộp chạy tối ưu cho chuyển động đi từng nấc (`data-run-light`,
 * `run-stage.css`), vì ở máy đó mỗi khung hình của một chuyển động liền là một lần bộ xử lý tô lại gần cả hộp.
 *
 * Gọi ở màn chứa hộp và hỏi lúc màn rảnh, trước khi người dùng bấm chạy: lần hỏi đầu của trang dựng một ngữ cảnh WebGL, chặn luồng
 * chính vài chục ms.
 */
export function useRunLight(): boolean {
  const [light, setLight] = useState(false)
  useEffect(() => {
    const ask = () => setLight(usesSoftwareRenderer() || !canCreateWebGL())
    if (typeof window.requestIdleCallback !== 'function') {
      const timer = window.setTimeout(ask, SETTLE_MS)
      return () => window.clearTimeout(timer)
    }
    const idle = window.requestIdleCallback(ask)
    return () => window.cancelIdleCallback(idle)
  }, [])
  return light
}
