/** Trình duyệt không có `requestIdleCallback` (Safari): chờ một nhịp rồi mới làm. */
const FALLBACK_MS = 500
/** Quãng để màn vừa mở tải xong dữ liệu của chính nó. */
const SETTLE_MS = 1_500

/** Làm một việc ngay khi trình duyệt rảnh, không chen vào giữa hai khung hình đang chuyển động. Trả hàm huỷ, dùng thẳng làm dọn dẹp của effect. */
export function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback !== 'function') {
    const timer = window.setTimeout(task, FALLBACK_MS)
    return () => window.clearTimeout(timer)
  }
  const idle = window.requestIdleCallback(task)
  return () => window.cancelIdleCallback(idle)
}

/** Việc nền của màn vừa mở (tải sẵn gói): chờ màn hiện xong rồi mới chờ trình duyệt rảnh, để không tranh mạng với dữ liệu của màn. */
export function whenSettled(task: () => void): () => void {
  let cancel: (() => void) | undefined
  const timer = window.setTimeout(() => { cancel = whenIdle(task) }, SETTLE_MS)
  return () => {
    window.clearTimeout(timer)
    cancel?.()
  }
}
