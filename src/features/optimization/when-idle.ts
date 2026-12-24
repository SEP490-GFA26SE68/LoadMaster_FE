/** Trình duyệt không có `requestIdleCallback` (Safari): chờ màn hiện xong rồi mới làm. */
const SETTLE_MS = 500

/** Làm một việc lúc trình duyệt rảnh, không chen vào giữa hai khung hình đang chuyển động. Trả hàm huỷ, dùng thẳng làm dọn dẹp của effect. */
export function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback !== 'function') {
    const timer = window.setTimeout(task, SETTLE_MS)
    return () => window.clearTimeout(timer)
  }
  const idle = window.requestIdleCallback(task)
  return () => window.cancelIdleCallback(idle)
}
