import type { DeadlineStatus } from '@/domain/routing'
import { isActiveException, type LocationPoint, type TripException } from '@/lib/mock-db'
import type { LiveMonitoring, LiveStop, MonitoringBoard, MonitoringStop, MonitoringTrip } from './monitoring-api'

/**
 * Phần thuần của màn Giám sát (FE-6-10, FE-6-12): ghép phần ít đổi của chuyến (`MonitoringBoard`) với lần đọc giám sát mới nhất, lọc
 * danh sách, và dựng dòng của tab "Sự cố cần xử lý". Tham số URL là slug tiếng Việt không dấu (D-52).
 */
export const TAB_PARAM = 'tab'
export const ESCALATION_TAB = 'su-co-can-xu-ly'
export const TRIP_PARAM = 'chuyen'
export const LATE_PARAM = 'nguy-co-tre'
export const INCIDENT_PARAM = 'co-su-co'

/** Mức hạn như màn đọc: `UNKNOWN` là điểm **có hạn** mà chưa biết có kịp hay không (chưa có giờ đến) — không phải "không có hạn", cũng không phải kịp hạn. */
export type DeadlineLevel = DeadlineStatus | 'UNKNOWN'

const RANK: Readonly<Record<DeadlineLevel, number>> = { OK: 0, UNKNOWN: 1, AT_RISK: 2, MISSED: 3 }

/** Mức hạn của một điểm; `null` khi điểm không có hạn. */
export function deadlineLevel({ deadline, deadlineStatus }: Pick<LiveStop, 'deadline' | 'deadlineStatus'>): DeadlineLevel | null {
  return deadlineStatus ?? (deadline === undefined ? null : 'UNKNOWN')
}

/**
 * Số điểm đầu danh sách đứng nguyên chỗ khi đổi thứ tự điểm lúc xe đang chạy (FE-BL-03): tới điểm cuối cùng đã hoàn tất hoặc đã được xe tới.
 * Cùng luật với kho (`reorderRunningStops`), để hộp thoại không mời đổi chỗ điểm kho sẽ từ chối.
 */
export function fixedStopCount(stops: readonly Pick<MonitoringTrip['stops'][number], 'completedAt' | 'arrivedAt'>[]): number {
  return stops.findLastIndex((stop) => stop.completedAt !== undefined || stop.arrivedAt !== undefined) + 1
}

/**
 * Điểm đã giao xong mà nguồn dữ liệu không ghi giờ — chỉ xảy ra với backend: máy chủ không ghi giờ hoàn tất điểm, còn danh sách giờ đến liệt
 * kê **mọi** điểm chưa giao, kể cả điểm chưa có toạ độ. Nên khi đã có vị trí xe, điểm vắng khỏi danh sách đó là điểm đã giao. Kho mẫu luôn ghi
 * giờ hoàn tất.
 */
export function doneWithoutTime(stop: MonitoringStop, live: LiveMonitoring | undefined): boolean {
  if (stop.completedAt !== undefined || !live?.location || live.isMockResult) return false
  return !live.stops.some((item) => item.stopId === stop.id)
}

/** Mức hạn xấu nhất trong các điểm chưa hoàn tất có hạn; `null` khi không điểm nào có hạn. Một điểm chưa rõ thì cả chuyến không gọi là kịp hạn. */
export function worstDeadline(stops: readonly Pick<LiveStop, 'deadline' | 'deadlineStatus'>[]): DeadlineLevel | null {
  return stops.reduce<DeadlineLevel | null>((worst, stop) => {
    const level = deadlineLevel(stop)
    if (level === null) return worst
    return worst === null || RANK[level] > RANK[worst] ? level : worst
  }, null)
}

/** Một điểm chưa hoàn tất kèm tên của nó. */
export type NamedLiveStop = LiveStop & { readonly name: string }

const named = (trip: MonitoringTrip, stop: LiveStop): NamedLiveStop => ({ ...stop, name: trip.stops.find((item) => item.id === stop.stopId)?.name ?? '' })

/** Những gì một dòng của danh sách cần biết về chuyến, suy từ lần đọc giám sát mới nhất (`undefined`: chưa đọc xong). */
export type TripSummary = {
  /** Điểm xe đang tới hoặc đang đứng — có thể chưa có giờ đến; `null` khi chưa đọc được điểm nào (xe chưa có vị trí). */
  readonly next: NamedLiveStop | null
  readonly worst: DeadlineLevel | null
  /** Số sự cố chưa xử lý xong (còn mở hoặc đã chuyển quản lý). */
  readonly activeExceptions: number
  /** Có điểm sát hạn hoặc trễ hạn dự kiến. */
  readonly lateRisk: boolean
}

export function tripSummary(trip: MonitoringTrip, live: LiveMonitoring | undefined): TripSummary {
  const [first] = live?.stops ?? []
  const worst = worstDeadline(live?.stops ?? [])
  return {
    next: first ? named(trip, first) : null,
    worst,
    activeExceptions: (live?.exceptions ?? []).filter(isActiveException).length,
    lateRisk: worst === 'AT_RISK' || worst === 'MISSED',
  }
}

export type MonitoringFilter = { readonly late: boolean; readonly incidents: boolean }

/** Chuyến qua bộ lọc: bật cả hai thì chuyến phải vừa có nguy cơ trễ vừa có sự cố. */
export function matchesFilter(summary: TripSummary, filter: MonitoringFilter): boolean {
  return (!filter.late || summary.lateRisk) && (!filter.incidents || summary.activeExceptions > 0)
}

/** Chuyến đang chọn: mã trên URL nếu chuyến đó đang hiện, không thì chuyến đầu danh sách; `null` khi danh sách rỗng. */
export function selectedTripId(visible: readonly MonitoringTrip[], requested: string | null): string | null {
  return visible.find((trip) => trip.tripId === requested)?.tripId ?? visible[0]?.tripId ?? null
}

/** Một dòng của tab "Sự cố cần xử lý": sự cố đã chuyển lên, chuyến của nó, và các điểm chưa giao đáng xem. */
export type EscalationRow = {
  readonly exception: TripException
  readonly trip: MonitoringTrip
  /** Các điểm chưa hoàn tất **có hạn**, theo thứ tự đi; chuyến không có hạn nào thì là điểm kế tiếp. */
  readonly stops: readonly NamedLiveStop[]
}

/** Sự cố đã chuyển quản lý của các chuyến Đang vận chuyển, cũ trước. */
export function escalationRows(board: MonitoringBoard, fleet: readonly LiveMonitoring[]): EscalationRow[] {
  const trips = new Map(board.trips.map((trip) => [trip.tripId, trip]))
  return fleet
    .flatMap((live) => {
      const trip = trips.get(live.tripId)
      if (!trip) return []
      const withDeadline = live.stops.filter((stop) => stop.deadline !== undefined)
      const stops = (withDeadline.length > 0 ? withDeadline : live.stops.slice(0, 1)).map((stop) => named(trip, stop))
      return live.exceptions.filter((exception) => exception.status === 'ESCALATED').map((exception) => ({ exception, trip, stops }))
    })
    .toSorted((a, b) => Date.parse(a.exception.reportedAt) - Date.parse(b.exception.reportedAt))
}

/**
 * Số chuyến mỗi trang của khung danh sách cạnh bản đồ: vừa chiều cao card bản đồ (`h-112` + đầu card) khi hiện hai dòng.
 */
export const MONITORING_TRIP_PAGE_SIZE = 2
/** Một sự cố mỗi trang: card sự cố cao tương đương sáu dòng lịch sử vị trí. */
export const MONITORING_EXCEPTION_PAGE_SIZE = 1
/** Một dòng của lịch sử vị trí: một điểm xe đang chạy, hoặc cả quãng xe đứng yên một chỗ (`since` là điểm đầu của quãng). */
export type HistoryRow = { readonly point: LocationPoint; readonly since: string }

/** Lệch toạ độ còn coi là cùng một chỗ (độ, khoảng 50 m): GPS của xe đứng yên vẫn dao động. */
const SAME_PLACE_DEGREES = 0.0005

const samePlace = (a: LocationPoint, b: LocationPoint) =>
  Math.abs(a.lat - b.lat) < SAME_PLACE_DEGREES && Math.abs(a.lng - b.lng) < SAME_PLACE_DEGREES

/** Lịch sử vị trí (cũ trước) thành các dòng mới nhất trước; điểm đứng yên liền nhau cùng chỗ, cùng nguồn gộp thành một dòng. */
export function historyRows(points: readonly LocationPoint[]): HistoryRow[] {
  const rows: HistoryRow[] = []
  for (const point of points) {
    const last = rows.at(-1)
    const still = last !== undefined && last.point.speedKmh === 0 && point.speedKmh === 0
      && last.point.source === point.source && samePlace(last.point, point)
    if (still) rows[rows.length - 1] = { point, since: last.since }
    else rows.push({ point, since: point.recordedAt })
  }
  return rows.toReversed()
}

/** Sáu dòng vị trí mỗi trang — cùng mật độ bảng lịch sử trước khi phân trang. */
export const MONITORING_HISTORY_PAGE_SIZE = 6

/** Trang đã kẹp và các chuyến của trang đó. */
export function pagedTrips<T>(items: readonly T[], pageIndex: number, pageSize = MONITORING_TRIP_PAGE_SIZE): {
  pageIndex: number
  pageCount: number
  items: readonly T[]
} {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize))
  const page = Math.min(Math.max(0, pageIndex), pageCount - 1)
  return { pageIndex: page, pageCount, items: items.slice(page * pageSize, (page + 1) * pageSize) }
}

/** Trang chứa chuyến đang chọn; `null` khi chuyến không còn trong danh sách đã lọc. */
export function pageIndexOfTrip(
  items: readonly { readonly tripId: string }[],
  tripId: string | null,
  pageSize = MONITORING_TRIP_PAGE_SIZE,
): number | null {
  if (tripId === null) return null
  const index = items.findIndex((item) => item.tripId === tripId)
  return index < 0 ? null : Math.floor(index / pageSize)
}
