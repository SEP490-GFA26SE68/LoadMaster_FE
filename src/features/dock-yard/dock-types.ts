import type { DeadlineLevel } from '@/features/monitoring/monitoring-view'
import type { GeoPoint } from '@/domain/routing'
import type { TripStatus, TripSubStatus } from '@/types/trip'

/** Kiểu dữ liệu của Sân kho: ba nguồn đã đọc (`DockTrip`, `WarehouseFact`, `RoadFact`) và một cửa đã ghép (`DockBay`). */

/** Phương án xếp hàng của chuyến: chưa có · chờ duyệt · đã duyệt · không còn dùng được. */
export type PlanFact = 'none' | 'ready' | 'approved' | 'stale'

/** Chuyến như danh sách chuyến trả. `code` là mã trên URL ở cả hai nguồn; `serverId` chỉ có ở máy chủ. */
export type DockTrip = {
  readonly code: string
  readonly serverId: string | null
  readonly name: string
  /** Ngày chạy `YYYY-MM-DD` theo giờ Việt Nam. */
  readonly day: string
  /** Giờ xuất phát ISO; `null` khi nguồn không có. */
  readonly departureAt: string | null
  readonly vehicleName: string
  readonly driverName: string | null
  readonly stopCount: number
  readonly packageCount: number
  readonly status: TripStatus
  readonly sub: TripSubStatus | null
  readonly extraSub: TripSubStatus | null
  /** `null`: danh sách chuyến của nguồn này không nói về phương án (máy chủ). */
  readonly plan: PlanFact | null
}

/** Việc của kho với một chuyến. Số `null` là kho chưa cho biết, không phải 0. */
export type WarehouseFact = {
  readonly code: string
  readonly stage: 'waiting' | 'working' | 'loaded' | 'replan'
  readonly staged: number | null
  readonly loaded: number | null
  readonly total: number | null
  readonly shortages: number
  readonly replanReason: 'shortage' | 'damaged' | null
}

export type RoadStop = {
  readonly number: number
  readonly name: string
  readonly done: boolean
  readonly arrived: boolean
  /** Giờ xe tới thật, ISO; `null` khi chưa tới hoặc nguồn không ghi giờ. */
  readonly arrivedAt: string | null
  readonly point: GeoPoint | null
  readonly eta: string | null
  readonly level: DeadlineLevel | null
}

/** Chuyến đang chạy như lần đọc giám sát gần nhất. `stops` theo thứ tự đi. */
export type RoadFact = {
  readonly code: string
  readonly depot: GeoPoint | null
  readonly vehicle: GeoPoint | null
  readonly stops: readonly RoadStop[]
  /** Sự cố cấp chuyến chưa xử lý xong. */
  readonly incidents: number
  readonly isMockResult: boolean
}

export const BAY_STATES = ['draft', 'planned', 'staging', 'loading', 'loaded', 'inTransit', 'delivered'] as const
export type BayState = (typeof BAY_STATES)[number]

/** Đèn trên cửa: tắt · sẵn sàng (cyan) · cần xem lại (hổ phách) · đang chạy (xanh lam) · xong (xanh lá). */
export type BayLamp = 'off' | 'ready' | 'attention' | 'running' | 'done'

export type BayAttention =
  | { readonly kind: 'replan'; readonly reason: 'shortage' | 'damaged' }
  | { readonly kind: 'stale' }
  | { readonly kind: 'shortage'; readonly count: number }
  | { readonly kind: 'incident'; readonly count: number }
  | { readonly kind: 'late'; readonly level: 'AT_RISK' | 'MISSED' }

export type BayWork = { readonly step: 'staging' | 'loading'; readonly done: number; readonly total: number }

/**
 * Xe ở đâu trên đường từ kho (0) tới điểm giao cuối (1). `located` là `false` khi chỉ biết số điểm đã giao: xe nằm đâu đó sau điểm vừa
 * xong, màn không được vẽ như vị trí thật.
 */
export type RoadPosition = { readonly progress: number; readonly located: boolean }

export type BayRoad = {
  readonly done: number
  readonly total: number
  readonly next: RoadStop | null
  /** Mọi điểm theo thứ tự đi. */
  readonly stops: readonly RoadStop[]
  readonly position: RoadPosition | null
  readonly incidents: number
  readonly isMockResult: boolean
}

export type DockBay = Omit<DockTrip, 'sub' | 'extraSub'> & {
  readonly state: BayState
  readonly lamp: BayLamp
  readonly attention: BayAttention | null
  /** Dòng phụ của chuyến, cùng chữ với mọi màn. */
  readonly subs: readonly TripSubStatus[]
  /** Bước kho đang làm; `null` khi kho không làm gì hoặc không cho biết số. */
  readonly work: BayWork | null
  /** Mức hàng trong thùng 0–1; `null` khi không biết, hoặc xe không còn ở cửa. */
  readonly cargo: number | null
  /** Chỉ có ở chuyến đang chạy đã đọc được giám sát. */
  readonly road: BayRoad | null
  /** Chuyến của ngày khác, có mặt vì đang xếp hoặc đang chạy lúc này. */
  readonly otherDay: boolean
}
