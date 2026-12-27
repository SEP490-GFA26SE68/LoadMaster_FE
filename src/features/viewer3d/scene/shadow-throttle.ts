/** Nhiều nhất 12 lần một giây: mỗi lượt bóng vẽ lại cả nghìn kiện, còn bóng chậm tới 83 ms lúc hàng đang chạy là đánh đổi có chủ ý. */
const MIN_GAP_MS = 1000 / 12

/**
 * Nhịp vẽ lại bản đồ bóng (thuần, không biết đồng hồ hay hẹn giờ). `request` là "bóng đang cần vẽ lại": trả `'now'` khi được vẽ ngay,
 * không thì ghi nợ một lần vẽ và trả số ms phải chờ — nơi gọi hỏi lại lúc đó, nên lần đổi cuối cùng luôn có bóng đúng. Khoá thì giữ
 * bản đồ đang có và chỉ ghi nợ (`afterMs` vô hạn), trừ khi chưa có bản đồ nào. `unlock` trả `true` khi còn nợ.
 */
export type ShadowThrottle = {
  request(nowMs: number): 'now' | { afterMs: number }
  lock(): void
  unlock(): boolean
}

export function createShadowThrottle(minGapMs = MIN_GAP_MS): ShadowThrottle {
  let lastMs: number | null = null
  let owed = false
  let locked = false
  return {
    request(nowMs) {
      const waitMs = lastMs === null ? 0 : locked ? Infinity : minGapMs - (nowMs - lastMs)
      owed = waitMs > 0
      if (owed) return { afterMs: waitMs }
      lastMs = nowMs
      return 'now'
    },
    lock() { locked = true },
    unlock() {
      locked = false
      return owed
    },
  }
}
