import type { DockBay } from '../../dock-types'

export type RoadTruck = {
  readonly code: string
  readonly departureAt: string | null
  readonly done: number
  readonly total: number
  /** Phần tuyến đã đi theo vị trí xe, 0–1. */
  readonly progress: number
  readonly isMockResult: boolean
}

/** Xe có mặt trên dải đường: đang vận chuyển và có vị trí thật. Chỉ biết số điểm đã giao thì không lên dải — bảng của cửa nói số điểm đó. */
export function onTheRoad(bays: readonly DockBay[]): RoadTruck[] {
  return bays
    .flatMap(({ code, departureAt, state, road }) =>
      state === 'inTransit' && road?.position?.located
        ? [{ code, departureAt, done: road.done, total: road.total, progress: road.position.progress, isMockResult: road.isMockResult }]
        : [],
    )
    .sort((a, b) => a.progress - b.progress)
}
