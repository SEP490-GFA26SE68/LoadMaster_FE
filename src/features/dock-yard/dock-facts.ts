import type { LiveMonitoring, MonitoringStop, MonitoringTrip } from '@/features/monitoring/monitoring-api'
import { deadlineLevel, doneWithoutTime, tripSummary } from '@/features/monitoring/monitoring-view'
import type { TripRow } from '@/features/trips/trip-list'
import type { ServerWarehouseTrip } from '@/features/warehouse/warehouse-server-api'
import type { WarehouseTripRow } from '@/features/warehouse/warehouse-trips'
import type { DockTrip, PlanFact, RoadFact, RoadStop, WarehouseFact } from './dock-types'

/** Đổi dữ liệu của ba màn có sẵn (Chuyến hàng, Kho, Giám sát) sang kiểu của Sân kho. Thuần; số nguồn không trả giữ `null`. */

/** Chỉ kho mẫu có phương án trên danh sách chuyến, và chỉ ở dòng phụ của chuyến còn lập kế hoạch. */
function planFromSub({ status, sub }: TripRow): PlanFact | null {
  if (status !== 'DRAFT' && status !== 'PLANNED') return null
  switch (sub?.kind) {
    case 'awaitingApproval':
      return 'ready'
    case 'approved':
    case 'stale':
      return sub.kind
    default:
      return 'none'
  }
}

export function dockTripOf(row: TripRow, onBackend: boolean): DockTrip {
  return {
    code: row.tripCode ?? row.id,
    serverId: onBackend ? row.id : null,
    name: row.name,
    day: row.scheduledDate,
    departureAt: row.departureAt ?? null,
    vehicleName: row.vehicleName,
    driverName: row.driverName,
    stopCount: row.stopCount,
    packageCount: row.packageCount,
    status: row.status,
    sub: row.sub,
    extraSub: row.extraSub,
    plan: onBackend ? null : planFromSub(row),
  }
}

/** Kho mẫu và máy chủ viết lý do kho dừng xếp bằng hai bộ mã khác nhau; Sân kho giữ cách viết của máy chủ. */
const REPLAN_REASONS = { SHORTAGE: 'shortage', DAMAGED: 'damaged' } as const

/** Kho mẫu đếm theo bước đang làm: soạn đủ rồi mới xếp, nên ở bước xếp mọi kiện đã soạn. */
export function warehouseFact({ id, stage, step, total, recorded, shortages, replan }: WarehouseTripRow): WarehouseFact {
  const fact = { code: id, total, shortages, staged: null, loaded: null, replanReason: null }
  switch (stage) {
    case 'loading':
      return { ...fact, stage: 'working', ...(step === 'staging' ? { staged: recorded, loaded: 0 } : { staged: total, loaded: recorded }) }
    case 'loaded':
      return { ...fact, stage, staged: total, loaded: total }
    case 'waiting':
      return { ...fact, stage }
    case 'stale':
      return { ...fact, stage: 'replan', replanReason: replan ? REPLAN_REASONS[replan.reason] : null }
  }
}

const SERVER_STAGES = { loading: 'working', loaded: 'loaded', waiting: 'waiting', stale: 'replan' } as const

/** Máy chủ không đếm kiện báo thiếu trong danh sách của kho: 0 nghĩa là không có gì để nói ở đây. */
export function serverWarehouseFact({ code, stage, staged, loaded, packageCount, replanReason }: ServerWarehouseTrip): WarehouseFact {
  return { code, stage: SERVER_STAGES[stage], staged, loaded, total: packageCount, shortages: 0, replanReason }
}

function roadStop(stop: MonitoringStop, live: LiveMonitoring | undefined): RoadStop {
  const reading = live?.stops.find(({ stopId }) => stopId === stop.id)
  return {
    number: stop.number,
    name: stop.name,
    done: stop.completedAt !== undefined || doneWithoutTime(stop, live),
    arrived: stop.arrivedAt !== undefined,
    arrivedAt: stop.arrivedAt ?? null,
    point: stop.lat === undefined || stop.lng === undefined ? null : { lat: stop.lat, lng: stop.lng },
    eta: reading?.eta ?? null,
    level: reading ? deadlineLevel(reading) : null,
  }
}

/** Ghép phần ít đổi của giám sát với lần đọc vị trí mới nhất. */
export function roadFactsOf(trips: readonly MonitoringTrip[], readings: readonly LiveMonitoring[]): RoadFact[] {
  return trips.map((trip) => {
    const live = readings.find(({ tripId }) => tripId === trip.tripId)
    return {
      code: trip.tripId,
      depot: trip.depot ? { lat: trip.depot.lat, lng: trip.depot.lng } : null,
      vehicle: live?.location ? { lat: live.location.lat, lng: live.location.lng } : null,
      stops: trip.stops.map((stop) => roadStop(stop, live)),
      incidents: tripSummary(trip, live).activeExceptions,
      isMockResult: live?.isMockResult ?? false,
    }
  })
}
