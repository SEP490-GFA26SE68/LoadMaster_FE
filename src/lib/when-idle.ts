/** Chờ màn hiện xong và trình duyệt rảnh rồi mới làm, để không tranh mạng với dữ liệu của chính màn đang mở. */
const SETTLE_MS = 1_500

/** Hẹn một việc nền (tải sẵn gói); trả về hàm huỷ. */
export function whenIdle(task: () => void): () => void {
  let idle: number | undefined
  const timer = window.setTimeout(() => {
    if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(task)
    else task()
  }, SETTLE_MS)
  return () => {
    window.clearTimeout(timer)
    if (idle !== undefined) window.cancelIdleCallback(idle)
  }
}
