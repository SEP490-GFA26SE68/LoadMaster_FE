/** Số tháng công ty đã trả cho kỳ đang chạy, đếm từ ngày bắt đầu tới ngày hết hạn (ít nhất 1). */
export function purchasedMonthsOf(startedAt: string, expiresAt: string): number {
  const start = new Date(startedAt)
  const end = new Date(expiresAt)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1
  const months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth())
  if (months > 0) return months
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / (30 * 86_400_000)))
}

/** Số tháng còn lại của gói tính từ lúc này; đã hết hạn là 0. */
export function remainingMonthsOf(startedAt: string, expiresAt: string): number {
  const end = new Date(expiresAt)
  const nowMs = Date.now()
  if (Number.isNaN(end.getTime()) || end.getTime() <= nowMs) return 0
  const now = new Date(nowMs)
  const monthsFromNow = (end.getUTCFullYear() - now.getUTCFullYear()) * 12 + (end.getUTCMonth() - now.getUTCMonth())
  if (monthsFromNow > 0) return monthsFromNow
  const start = new Date(startedAt)
  if (!Number.isNaN(start.getTime())) {
    const totalMonths = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth())
    if (totalMonths > 0) return totalMonths
  }
  return Math.max(1, Math.ceil((end.getTime() - nowMs) / (30 * 86_400_000)))
}
