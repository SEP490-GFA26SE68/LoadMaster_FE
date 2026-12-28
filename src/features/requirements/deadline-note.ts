/** Dòng phụ dưới hạn giao (hàm thuần): `soon` còn dưới 24 giờ, `late` đã qua hạn. */
export type DeadlineNote = { readonly tone: 'soon' | 'late'; readonly unit: 'minutes' | 'hours' | 'days'; readonly count: number }

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
/** Quá hạn từ hai ngày thì nói bằng ngày: "quá hạn 73 giờ" không ai đọc nhanh được. */
const DAYS_FROM_MS = 2 * DAY_MS

/**
 * Yêu cầu chưa giao xong mà hạn còn dưới 24 giờ hoặc đã qua thì nói còn / quá bao lâu; còn lại `null` — ngày giờ trong ô đã đủ. Số làm
 * tròn xuống, dưới một giờ thì đếm phút (ít nhất 1).
 */
export function deadlineNote(deadline: string, { delivered, nowMs }: { delivered: boolean; nowMs: number }): DeadlineNote | null {
  const left = Date.parse(deadline) - nowMs
  if (delivered || Number.isNaN(left) || left >= DAY_MS) return null
  const tone = left > 0 ? 'soon' : 'late'
  const span = Math.abs(left)
  if (span >= DAYS_FROM_MS) return { tone, unit: 'days', count: Math.floor(span / DAY_MS) }
  if (span >= HOUR_MS) return { tone, unit: 'hours', count: Math.floor(span / HOUR_MS) }
  return { tone, unit: 'minutes', count: Math.max(1, Math.floor(span / MINUTE_MS)) }
}
