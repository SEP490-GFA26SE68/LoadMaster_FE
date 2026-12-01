import type { Formatter } from '@/lib/format'

/** `2026-12-01/2027-01-01`: kỳ dịch vụ backend ghi trên hoá đơn (`InvoiceServiceImpl.billingPeriod`, khoảng ngày ISO-8601). */
const DATE_RANGE = /^(\d{4})-(\d{2})-(\d{2})\/(\d{4})-(\d{2})-(\d{2})$/

/** Ngày lịch, giữa trưa giờ máy: múi giờ nào cũng ra đúng ngày (chuỗi `YYYY-MM-DD` đọc thẳng là nửa đêm UTC). */
function calendarDay(parts: RegExpExecArray, first: number): Date {
  return new Date(Number(parts[first]), Number(parts[first + 1]) - 1, Number(parts[first + 2]), 12)
}

/**
 * Nhãn cột Kỳ của bảng hoá đơn. Backend ghi khoảng ngày → "01/12/2026 – 01/01/2027" theo ngôn ngữ; kho mẫu và hoá đơn cũ ghi tháng
 * (`2026-10`) → "10/2026"; nạp credit không có kỳ → trống; chuỗi khác trả nguyên văn.
 */
export function invoicePeriodLabel(period: string, format: Formatter): string {
  const value = period.trim()
  const range = DATE_RANGE.exec(value)
  if (range) return `${format.date(calendarDay(range, 1))} – ${format.date(calendarDay(range, 4))}`
  return format.monthYear(value)
}
