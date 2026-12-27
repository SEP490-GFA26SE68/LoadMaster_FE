import type { ScenePlacement } from '../scene-types'
import type { DriveSnapshot, DriveStop, DriveTimeline } from './drive-types'

/** Số kiện xe chở lúc rời kho. */
export const totalPackages = (stops: readonly DriveStop[]): number => stops.reduce((sum, stop) => sum + stop.order.length, 0)

/** Số kiện còn trên xe: của điểm đang tới hay đang dỡ trừ phần đã ra khỏi xe, cộng mọi điểm sau nó. */
export const packagesLeft = (stops: readonly DriveStop[], { stopIndex, unloaded }: Pick<DriveSnapshot, 'stopIndex' | 'unloaded'>): number =>
  totalPackages(stops.slice(stopIndex)) - unloaded

/** Lúc xe dừng ở từng điểm, trên thanh tiến trình (0 đầu chuyến, 1 cuối chuyến). */
export const arrivalMarks = ({ spans, durationMs }: DriveTimeline): readonly number[] =>
  spans.filter((span) => span.phase === 'open').map((span) => span.from / durationMs)

/** Những kiện đang ở trên xe, bỏ từng kiện đã ra khỏi xe ở điểm đang dỡ. */
export function cargoAboard(placements: readonly ScenePlacement[], stops: readonly DriveStop[], { stopIndex, unloaded }: Pick<DriveSnapshot, 'stopIndex' | 'unloaded'>): readonly ScenePlacement[] {
  const gone = new Set([...stops.slice(0, stopIndex).flatMap((stop) => stop.order), ...stops[stopIndex]?.order.slice(0, unloaded) ?? []])
  return placements.filter(({ id }) => !gone.has(id))
}
