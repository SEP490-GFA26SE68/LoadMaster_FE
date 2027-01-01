/** Dòng phụ dưới hạn giao (hàm thuần): `ahead` còn dưới một tuần, `soon` còn dưới 24 giờ, `late` đã qua hạn. */
export type DeadlineNote = { readonly tone: 'ahead' | 'soon' | 'late'; readonly unit: 'minutes' | 'hours' | 'days'; readonly count: number }

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
/** Quá hạn từ hai ngày thì nói bằng ngày: "quá hạn 73 giờ" không ai đọc nhanh được. */
const DAYS_FROM_MS = 2 * DAY_MS
/** Số vạch nhắc hạn, cũng là số ngày trước hạn bắt đầu đếm. */
export const DEADLINE_TICKS = 7

/**
 * Yêu cầu chưa giao xong mà hạn còn dưới một tuần hoặc đã qua thì nói còn / quá bao lâu; còn lại `null` — ngày giờ trong ô đã đủ. Số làm
 * tròn xuống; từ 24 giờ trở lên nói bằng ngày, dưới một giờ thì đếm phút (ít nhất 1).
 */
export function deadlineNote(deadline: string, { delivered, nowMs }: { delivered: boolean; nowMs: number }): DeadlineNote | null {
  const left = Date.parse(deadline) - nowMs
  if (delivered || Number.isNaN(left) || left >= DEADLINE_TICKS * DAY_MS) return null
  if (left >= DAY_MS) return { tone: 'ahead', unit: 'days', count: Math.floor(left / DAY_MS) }
  const tone = left > 0 ? 'soon' : 'late'
  const span = Math.abs(left)
  if (span >= DAYS_FROM_MS) return { tone, unit: 'days', count: Math.floor(span / DAY_MS) }
  if (span >= HOUR_MS) return { tone, unit: 'hours', count: Math.floor(span / HOUR_MS) }
  return { tone, unit: 'minutes', count: Math.max(1, Math.floor(span / MINUTE_MS)) }
}

/** Số vạch đậm trên `DEADLINE_TICKS`: còn sáu ngày là một vạch, dưới 24 giờ hay đã quá hạn là đủ. */
export function deadlineCloseness(deadline: string, nowMs: number): number {
  const days = Math.floor((Date.parse(deadline) - nowMs) / DAY_MS)
  return Math.min(DEADLINE_TICKS, Math.max(0, DEADLINE_TICKS - days))
}
