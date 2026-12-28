import { vnDate, type AuditEvent } from '@/lib/mock-db'

/** Ngày gần nhất có ghi nhận, `YYYY-MM-DD` theo giờ Việt Nam — cùng cách bộ lọc khoảng ngày của kho tính ngày — và số sự kiện ngày đó. */
export type LatestAuditDay = { readonly date: string; readonly count: number }

/** Không dựa vào thứ tự kho trả (mới nhất trước) để hàm đúng cả khi backend thật đổi thứ tự; nhật ký rỗng là `null`. */
export function latestAuditDay(events: readonly AuditEvent[]): LatestAuditDay | null {
  let latest: AuditEvent | undefined
  for (const event of events) {
    if (latest === undefined || Date.parse(event.at) > Date.parse(latest.at)) latest = event
  }
  if (latest === undefined) return null
  const date = vnDate(new Date(latest.at))
  return { date, count: events.filter((event) => vnDate(new Date(event.at)) === date).length }
}
