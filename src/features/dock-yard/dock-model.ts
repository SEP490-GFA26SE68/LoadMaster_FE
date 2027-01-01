import { haversineKm } from '@/domain/routing'
import type { TripStatus, TripSubStatus } from '@/types/trip'
import type { BayAttention, BayLamp, BayRoad, BayState, BayWork, DockBay, DockTrip, PlanFact, RoadFact, RoadPosition, WarehouseFact } from './dock-types'

/** Luật thuần của Sân kho: chuyến nào có cửa, cửa đang ở trạng thái nào, thùng đầy tới đâu, xe ở đâu trên đường. */

export type * from './dock-types'

/** Việc xảy ra ngay lúc này, nên xem "hôm nay" thì thấy dù chuyến của ngày nào. */
const HAPPENING_NOW: ReadonlySet<TripStatus> = new Set<TripStatus>(['LOADING', 'IN_TRANSIT'])

const isStaging = ({ staged, total }: WarehouseFact) => staged !== null && total !== null && staged < total

/** Trạng thái của cửa; chuyến đã huỷ không có cửa. */
export function bayState(status: TripStatus, warehouse: WarehouseFact | undefined): BayState | null {
  switch (status) {
    case 'DRAFT':
      return 'draft'
    case 'PLANNED':
      return 'planned'
    case 'LOADING':
      if (warehouse?.stage === 'loaded') return 'loaded'
      return warehouse?.stage === 'working' && isStaging(warehouse) ? 'staging' : 'loading'
    case 'IN_TRANSIT':
      return 'inTransit'
    case 'DELIVERED':
      return 'delivered'
    case 'CANCELLED':
      return null
  }
}

/** Mức hàng trong thùng = số đã xếp / tổng. */
export function cargoLevel(state: BayState, warehouse: WarehouseFact | undefined): number | null {
  if (state === 'loaded') return 1
  if (state === 'planned' || state === 'staging') return 0
  if (state !== 'loading' || warehouse?.loaded == null || !warehouse.total) return null
  return Math.min(1, warehouse.loaded / warehouse.total)
}

function bayWork(state: BayState, warehouse: WarehouseFact | undefined): BayWork | null {
  if (!warehouse?.total || (state !== 'staging' && state !== 'loading')) return null
  const done = state === 'staging' ? warehouse.staged : warehouse.loaded
  return done === null ? null : { step: state, done, total: warehouse.total }
}

/** Dòng phụ của chuyến cũng nói tiến độ kho (kho mẫu): dùng khi không đọc được danh sách của kho. */
function warehouseFromSub(code: string, sub: TripSubStatus | null): WarehouseFact | undefined {
  const fact = { code, stage: 'working', staged: null, loaded: null, total: null, shortages: 0, replanReason: null } as const
  switch (sub?.kind) {
    case 'staging':
      return { ...fact, staged: sub.recorded, loaded: 0, total: sub.total }
    case 'loading':
      return { ...fact, staged: sub.total, loaded: sub.recorded, total: sub.total }
    case 'loaded':
      return { ...fact, stage: 'loaded' }
    case 'shortage':
      return { ...fact, shortages: sub.count }
    default:
      return undefined
  }
}

function planOf(trip: DockTrip, warehouse: WarehouseFact | undefined): PlanFact | null {
  if (trip.plan !== null) return trip.plan
  if (warehouse?.stage === 'waiting') return 'approved'
  return warehouse?.stage === 'replan' ? 'stale' : null
}

const PLAN_SUBS = { approved: 'approved', stale: 'stale', ready: 'awaitingApproval' } as const

function baySubs(trip: DockTrip, state: BayState, plan: PlanFact | null, work: BayWork | null): TripSubStatus[] {
  const own = [trip.sub, trip.extraSub].filter((sub) => sub !== null)
  if (trip.sub !== null) return own
  if (state === 'loaded') return [{ kind: 'loaded' }, ...own]
  if (work) return [{ kind: work.step, recorded: work.done, total: work.total }, ...own]
  if (state === 'planned' && plan !== null && plan !== 'none') return [{ kind: PLAN_SUBS[plan] }, ...own]
  return own
}

/** Việc đáng chú ý nhất của cửa; mỗi cửa tối đa một. */
export function bayAttention(state: BayState, plan: PlanFact | null, warehouse: WarehouseFact | undefined, road: RoadFact | undefined): BayAttention | null {
  if (state === 'draft' || state === 'planned') {
    if (warehouse?.stage === 'replan' && warehouse.replanReason) return { kind: 'replan', reason: warehouse.replanReason }
    return plan === 'stale' ? { kind: 'stale' } : null
  }
  if (state === 'inTransit') {
    if (!road) return null
    if (road.incidents > 0) return { kind: 'incident', count: road.incidents }
    const levels = road.stops.filter((stop) => !stop.done).map((stop) => stop.level)
    if (levels.includes('MISSED')) return { kind: 'late', level: 'MISSED' }
    return levels.includes('AT_RISK') ? { kind: 'late', level: 'AT_RISK' } : null
  }
  return state !== 'delivered' && warehouse && warehouse.shortages > 0 ? { kind: 'shortage', count: warehouse.shortages } : null
}

const LAMPS: Readonly<Record<BayState, BayLamp>> = {
  draft: 'off',
  planned: 'ready',
  staging: 'running',
  loading: 'running',
  loaded: 'running',
  inTransit: 'off',
  delivered: 'done',
}

/**
 * Xe ở đâu trên đường, chỉ từ dữ liệu có thật: số điểm đã giao, cộng phần quãng đường đã đi tới điểm kế tiếp khi biết vị trí xe và toạ độ
 * hai đầu chặng. Không có điểm giao nào thì `null`.
 */
export function roadPosition(fact: RoadFact | undefined): RoadPosition | null {
  const total = fact?.stops.length ?? 0
  if (!fact || total === 0) return null
  const done = fact.stops.filter((stop) => stop.done).length
  const index = fact.stops.findIndex((stop) => !stop.done)
  const next = fact.stops[index]
  if (!next) return { progress: 1, located: true }
  if (next.arrived) return { progress: (done + 1) / total, located: true }
  const from = index === 0 ? fact.depot : (fact.stops[index - 1]?.point ?? null)
  if (!fact.vehicle || !next.point || !from) return { progress: done / total, located: false }
  const travelled = haversineKm(from, fact.vehicle)
  const left = haversineKm(fact.vehicle, next.point)
  const leg = travelled + left
  return { progress: (done + (leg === 0 ? 0 : travelled / leg)) / total, located: true }
}

function bayRoad(fact: RoadFact): BayRoad {
  return {
    done: fact.stops.filter((stop) => stop.done).length,
    total: fact.stops.length,
    next: fact.stops.find((stop) => !stop.done) ?? null,
    stops: fact.stops,
    position: roadPosition(fact),
    incidents: fact.incidents,
    isMockResult: fact.isMockResult,
  }
}

/** Ghép một chuyến với phần kho và phần trên đường của nó; `null` khi chuyến không có cửa. */
export function dockBay(trip: DockTrip, known: { warehouse?: WarehouseFact; road?: RoadFact; otherDay?: boolean }): DockBay | null {
  const warehouse = known.warehouse ?? warehouseFromSub(trip.code, trip.sub)
  const state = bayState(trip.status, warehouse)
  if (state === null) return null
  const { sub: _sub, extraSub: _extraSub, ...facts } = trip
  const plan = planOf(trip, warehouse)
  const work = bayWork(state, warehouse)
  const attention = bayAttention(state, plan, warehouse, known.road)
  return {
    ...facts,
    plan,
    state,
    attention,
    lamp: attention ? 'attention' : LAMPS[state],
    subs: baySubs(trip, state, plan, work),
    work,
    cargo: cargoLevel(state, warehouse),
    road: state === 'inTransit' && known.road ? bayRoad(known.road) : null,
    otherDay: known.otherDay ?? false,
  }
}

export type DockYardFacts = {
  readonly trips: readonly DockTrip[]
  readonly warehouse: readonly WarehouseFact[]
  readonly road: readonly RoadFact[]
}

/** Giờ xuất phát sớm trước, chuyến chưa có giờ đứng cuối. */
const departureOrder = (bay: DockBay) => (bay.departureAt === null ? Infinity : Date.parse(bay.departureAt))

/** Các cửa của một ngày. Xem hôm nay thì chuyến đang xếp, đang chạy của ngày khác vẫn có cửa: việc đó đang diễn ra. */
export function baysOfDay({ day, today, trips, warehouse, road }: DockYardFacts & { readonly day: string; readonly today: string }): DockBay[] {
  const warehouseOf = new Map(warehouse.map((fact) => [fact.code, fact]))
  const roadOf = new Map(road.map((fact) => [fact.code, fact]))
  return trips
    .filter((trip) => trip.day === day || (day === today && HAPPENING_NOW.has(trip.status)))
    .flatMap((trip) => dockBay(trip, { warehouse: warehouseOf.get(trip.code), road: roadOf.get(trip.code), otherDay: trip.day !== day }) ?? [])
    .toSorted((a, b) => {
      const [first, second] = [departureOrder(a), departureOrder(b)]
      if (first !== second) return first - second
      return a.code < b.code ? -1 : 1
    })
}

/** Ngày gần nhất còn chuyến chưa huỷ, khác ngày đang xem; cách đều hai phía thì lấy ngày tới. */
export function nearestDayWithTrips(day: string, trips: readonly Pick<DockTrip, 'day' | 'status'>[]): string | null {
  const distance = (other: string) => Math.abs(Date.parse(other) - Date.parse(day))
  return trips
    .filter((trip) => trip.status !== 'CANCELLED' && trip.day !== day)
    .reduce<string | null>((best, { day: other }) => {
      if (best === null) return other
      const gap = distance(other) - distance(best)
      return gap < 0 || (gap === 0 && other > best) ? other : best
    }, null)
}

export type DaySummary = { readonly total: number; readonly loading: number; readonly inTransit: number; readonly delivered: number; readonly attention: number }

/** Số đếm cho dòng dưới tiêu đề. */
export function daySummary(bays: readonly DockBay[]): DaySummary {
  const count = (matches: (bay: DockBay) => boolean) => bays.filter(matches).length
  return {
    total: bays.length,
    loading: count((bay) => bay.status === 'LOADING'),
    inTransit: count((bay) => bay.state === 'inTransit'),
    delivered: count((bay) => bay.state === 'delivered'),
    attention: count((bay) => bay.attention !== null),
  }
}

export type BayPlace = 'dock' | 'road' | 'delivered'

const PLACES: readonly { readonly place: BayPlace; readonly holds: (state: BayState) => boolean }[] = [
  { place: 'dock', holds: (state) => state !== 'inTransit' && state !== 'delivered' },
  { place: 'road', holds: (state) => state === 'inTransit' },
  { place: 'delivered', holds: (state) => state === 'delivered' },
]

/** Bản chữ chia cửa theo chỗ xe đang đứng; trong nhóm giữ thứ tự giờ xuất phát, nhóm trống thì bỏ. */
export function bayGroups(bays: readonly DockBay[]): { readonly place: BayPlace; readonly bays: readonly DockBay[] }[] {
  return PLACES
    .map(({ place, holds }) => ({ place, bays: bays.filter((bay) => holds(bay.state)) }))
    .filter((group) => group.bays.length > 0)
}
