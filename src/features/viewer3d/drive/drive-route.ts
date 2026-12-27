import { roadKm, travelMs } from '@/domain/routing'
import type { Trip } from '@/lib/mock-db'
import type { DriveStop } from './drive-types'

/** Một đoạn của tuyến đã tối ưu, gọi theo điểm nó đi tới. */
export type RouteLeg = { readonly stopId: string; readonly km: number; readonly seconds: number }

/** Điểm giao của chuyến: số dùng trong cảnh 3D ↔ mã dùng ở tuyến. */
export type RouteStop = { readonly number: number; readonly id: string }

export type DriveDistance = { readonly km: number; readonly seconds: number }

/** Quãng đường của từng chặng của lượt chạy, hoặc vì sao không có số nào. */
export type DriveRoute =
  | { readonly status: 'ready'; readonly legs: readonly DriveDistance[] }
  | { readonly status: 'loading' | 'missing' | 'mismatch' | 'error' }

/**
 * Ghép tuyến vào các chặng của lượt chạy. Tuyến phải đi qua đúng các điểm của chuyến theo đúng thứ tự của phương án; lệch một điểm thì bỏ
 * số của **cả chuyến** — quãng đường tới một điểm chỉ đúng khi điểm trước nó đúng. Điểm không có hàng thì xe vẫn đi qua: đoạn tới điểm đó
 * cộng vào chặng tới điểm có hàng kế tiếp.
 */
export function driveRoute(
  stops: readonly Pick<DriveStop, 'stopNumber'>[],
  tripStops: readonly RouteStop[],
  route: readonly RouteLeg[] | null,
): DriveRoute {
  if (!route || route.length === 0) return { status: 'missing' }
  const ordered = [...tripStops].sort((a, b) => a.number - b.number)
  if (ordered.length !== route.length || ordered.some(({ id }, at) => id !== route[at]!.stopId)) return { status: 'mismatch' }
  const legs: DriveDistance[] = []
  let next = 0
  for (const { stopNumber } of stops) {
    let km = 0
    let seconds = 0
    let reached = false
    for (; next < ordered.length && !reached; next += 1) {
      km += route[next]!.km
      seconds += route[next]!.seconds
      reached = ordered[next]!.number === stopNumber
    }
    if (!reached) return { status: 'mismatch' }
    legs.push({ km, seconds })
  }
  return { status: 'ready', legs }
}

/**
 * Các đoạn của tuyến ở kho mẫu, theo cùng công thức đã ra km và phút của "Tối ưu tuyến": đường nối thẳng × hệ số đường bộ, tốc độ trung
 * bình. Chỉ là lúc bánh xe lăn, không gồm giờ dừng ở điểm. `null` khi chuyến chưa tối ưu tuyến.
 */
export function mockRouteLegs({ depot, stops, routePlan }: Pick<Trip, 'depot' | 'stops' | 'routePlan'>): readonly RouteLeg[] | null {
  if (!routePlan) return null
  const byId = new Map(stops.map((stop) => [stop.id, stop]))
  const legs: RouteLeg[] = []
  let from = { lat: depot.lat, lng: depot.lng }
  for (const { stopId } of routePlan.stops) {
    const stop = byId.get(stopId)
    if (stop?.lat === undefined || stop.lng === undefined) return null
    const to = { lat: stop.lat, lng: stop.lng }
    legs.push({ stopId, km: roadKm(from, to), seconds: travelMs(from, to) / 1000 })
    from = to
  }
  return legs
}
