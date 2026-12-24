import type { AxleGroup, AxleGroupLoad, AxleLoads } from '@/domain/metrics'
import type { RestraintSituation } from '@/domain/plan-metrics'
import type { DriveDistance } from './drive-route'
import { warnedIds } from './drive-semantics'
import type { DriveLeg, DriveStop } from './drive-types'

export type HeaviestAxle = { readonly group: AxleGroup; readonly load: AxleGroupLoad }

/**
 * Nhóm trục đáng xem nhất của một chặng: nhóm dùng phần giới hạn nhiều hơn; thiếu giới hạn ở một nhóm thì không so được theo phần nên lấy
 * nhóm nặng hơn. `null` khi xe không đủ dữ liệu trục.
 */
export function heaviestAxle(axles: AxleLoads): HeaviestAxle | null {
  if (axles.status !== 'computed') return null
  const { front, rear } = axles
  const share = (load: AxleGroupLoad) => front.limitKg && rear.limitKg ? load.loadKg / load.limitKg! : load.loadKg
  return share(front) > share(rear) ? { group: 'front', load: front } : { group: 'rear', load: rear }
}

/** Số kiện dễ đổ hoặc dễ trượt nếu vào cua gấp, nếu phanh gấp — đúng những kiện được viền trong hình. `null` khi chưa kiểm ổn định. */
export function situationCounts(leg: Pick<DriveLeg, 'restraint'>): Readonly<Record<RestraintSituation, number>> | null {
  if (!leg.restraint) return null
  return { CORNERING: warnedIds(leg, 'CORNERING').size, BRAKING: warnedIds(leg, 'BRAKING').size }
}

export type TripTotals = { readonly unloaded: number; readonly moved: number; readonly distance: DriveDistance | null }

/** Dòng "cả chuyến" của bảng tổng kết. */
export function tripTotals(
  stops: readonly Pick<DriveStop, 'order' | 'movedIds'>[], legs: readonly DriveDistance[] | null,
): TripTotals {
  return {
    unloaded: stops.reduce((sum, { order }) => sum + order.length, 0),
    moved: stops.reduce((sum, { movedIds }) => sum + movedIds.length, 0),
    distance: legs ? legs.reduce((sum, leg) => ({ km: sum.km + leg.km, seconds: sum.seconds + leg.seconds }), { km: 0, seconds: 0 }) : null,
  }
}
