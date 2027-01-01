/**
 * Đồng hồ của một chuyện chạy trong khung 3D — trang giới thiệu, "Chạy giả định" của Planner —: thời gian tính từ lúc chuyện bắt đầu,
 * chỉ tiến khi có người gọi `tick`. Thuần — không Three.js, không React, không hẹn giờ: nơi chạy chuyện tự gọi `tick` theo khung hình và
 * tự giữ lại khi khung bị che, khi tab ẩn, hoặc khi người xem bấm tạm dừng. Khung 3D chỉ đọc thời gian qua `StorySource`.
 */

/** Một nhịp tiến tối đa chừng này ms: tab vừa hiện lại hay máy giật một khung thì chuyện không nhảy cóc qua cả một pha. */
export const STORY_TICK_CAP_MS = 250

/** Lý do giữ chuyện lại: người xem bấm tạm dừng · khung lộ quá ít · tab đang ẩn · một hộp thoại đang mở. */
export type StoryHold = 'user' | 'offscreen' | 'hidden' | 'dialog'

/**
 * `idle` chưa bắt đầu · `playing` đang chạy · `held` dừng vì lý do khác (tự chạy tiếp khi hết lý do) · `paused` người xem bấm tạm
 * dừng · `ended` đã tới cuối (hoặc được đặt thẳng về cuối).
 */
export type StoryStatus = 'idle' | 'playing' | 'held' | 'paused' | 'ended'

/** Thứ khung 3D đọc: thời gian lúc này và một kênh báo mỗi khi thời gian đổi. */
export type StorySource = {
  time(): number
  subscribe(listener: () => void): () => void
}

export type StoryClock = {
  readonly durationMs: number
  /** ms tính từ lúc chuyện bắt đầu, trong 0…`durationMs` */
  time(): number
  status(): StoryStatus
  /** `idle` → chạy; trạng thái khác thì không làm gì */
  start(): void
  /** Tiến `min(trần một nhịp, max(0, deltaMs))` khi đang chạy; trả `true` khi thời gian đổi. */
  tick(deltaMs: number): boolean
  /** Các lý do giữ là một tập hợp, thêm hay bỏ ở trạng thái nào cũng được. */
  hold(reason: StoryHold): void
  release(reason: StoryHold): void
  /** Về 0 và chạy lại (kể cả khi đã hết), giữ nguyên các lý do đang giữ. */
  restart(): void
  /**
   * Kết thúc ngay: thời gian đặt ở `atMs` (mặc định cuối chuyện, kẹp trong 0…`durationMs`) và trạng thái là `ended`. Giảm chuyển động
   * kết thúc ở lúc xếp xong, trước pha xuất phát.
   */
  finish(atMs?: number): void
  /**
   * Nhảy tới `atMs` (kẹp trong 0…`durationMs`) và chạy tiếp từ đó — kể cả khi chưa bắt đầu hay đã hết —, giữ nguyên các lý do đang giữ.
   * Trang giới thiệu dùng khi người xem chọn phương án khác: chuyện quay lại pha xếp với phương án đó.
   */
  seek(atMs: number): void
}

/** `tickCapMs`: trần một nhịp, ms của chuyện — chuyện chạy nhanh gấp đôi, gấp bốn thì nơi gọi đưa trần theo hệ số đó. */
export function createStoryClock(durationMs: number, tickCapMs: number = STORY_TICK_CAP_MS): StoryClock {
  const duration = Math.max(0, durationMs)
  const holds = new Set<StoryHold>()
  let started = false
  let finished = false
  let elapsed = 0

  const status = (): StoryStatus => {
    if (!started) return 'idle'
    if (finished || elapsed >= duration) return 'ended'
    if (holds.has('user')) return 'paused'
    return holds.size > 0 ? 'held' : 'playing'
  }

  return {
    durationMs: duration,
    time: () => elapsed,
    status,
    start() {
      started = true
    },
    tick(deltaMs) {
      if (status() !== 'playing' || !(deltaMs > 0)) return false
      const next = Math.min(duration, elapsed + Math.min(tickCapMs, deltaMs))
      if (next === elapsed) return false
      elapsed = next
      return true
    },
    hold(reason) {
      holds.add(reason)
    },
    release(reason) {
      holds.delete(reason)
    },
    restart() {
      started = true
      finished = false
      elapsed = 0
    },
    finish(atMs = duration) {
      started = true
      finished = true
      elapsed = Math.min(duration, Math.max(0, atMs))
    },
    seek(atMs) {
      started = true
      finished = false
      elapsed = Math.min(duration, Math.max(0, Number.isFinite(atMs) ? atMs : 0))
    },
  }
}
