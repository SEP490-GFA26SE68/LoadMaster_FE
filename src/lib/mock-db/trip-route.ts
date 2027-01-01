import type { CargoPackage } from '@/domain/models'
import { optimizeRoute, routeEta, type RouteInput } from '@/domain/routing'
import { REQUIREMENT_PRIORITIES } from './requirement-model'
import type { TripRoutePlan } from './source-types'
import type { DeliveryStop, Trip } from './types'

/**
 * Tuyến của chuyến (FE-4b-09, D-76) — hàm thuần nối chuyến với mock tối ưu tuyến `@/domain/routing`. Mock không kiểm toạ độ: nơi gọi
 * phải chặn điểm chưa có toạ độ trước (`stopsWithoutCoordinates`).
 */

type Routed = Pick<Trip, 'stops' | 'depot' | 'departureAt'>

/** Điểm giao chưa có toạ độ, kèm số điểm (1-based). */
export function stopsWithoutCoordinates(stops: readonly DeliveryStop[]): { stopId: string; number: number }[] {
  return stops.flatMap((stop, index) => (stop.lat === undefined || stop.lng === undefined ? [{ stopId: stop.id, number: index + 1 }] : []))
}

/** Đầu vào của mock: kho đi, giờ xuất phát và các điểm; ưu tiên của điểm thành số theo D-93 (Khẩn 4 · Cao 3 · Bình thường 2 · Thấp 1). */
function routeInput({ stops, depot, departureAt }: Routed): RouteInput {
  return {
    depot: { lat: depot.lat, lng: depot.lng },
    departureTime: departureAt,
    stops: stops.map((stop) => {
      if (stop.lat === undefined || stop.lng === undefined) throw new Error(`Điểm giao ${stop.id} chưa có toạ độ`)
      return {
        stopId: stop.id,
        location: { lat: stop.lat, lng: stop.lng },
        ...(stop.deadline === undefined ? {} : { deadline: stop.deadline }),
        ...(stop.priority === undefined ? {} : { priority: REQUIREMENT_PRIORITIES.indexOf(stop.priority) + 1 }),
      }
    }),
  }
}

/** Thứ tự đi của mock tối ưu tuyến: mã điểm giao, điểm đi trước đứng trước. */
export function optimizedStopOrder(trip: Routed): string[] {
  return [...optimizeRoute(routeInput(trip)).orderedStopIds]
}

type PlanMeta = Pick<TripRoutePlan, 'optimizedAt' | 'optimizedBy'>

/** Giờ đến dự kiến và mức hạn của từng điểm theo **thứ tự điểm hiện tại** của chuyến. */
export function routePlanOf(trip: Routed, meta: PlanMeta): TripRoutePlan {
  const result = routeEta(routeInput(trip), trip.stops.map((stop) => stop.id))
  return {
    stops: result.stops.map((stop) => ({ ...stop })),
    missedStopIds: [...result.missedStopIds],
    totalKm: result.totalKm,
    totalMinutes: result.totalMinutes,
    ...(result.restCount === undefined ? {} : { restCount: result.restCount, restMinutes: result.restMinutes }),
    optimizedAt: meta.optimizedAt,
    optimizedBy: meta.optimizedBy,
    isMockResult: true,
  }
}

/**
 * Điểm giao xếp lại theo `orderedStopIds`, dòng kiện đánh số `deliveryStop` lại theo vị trí mới. `changed` là `false` khi thứ tự không
 * đổi — khi đó trả lại chính hai mảng đã nhận.
 */
export function reorderStops<S extends DeliveryStop, P extends CargoPackage>(
  stops: readonly S[], packages: readonly P[], orderedStopIds: readonly string[],
): { stops: readonly S[]; packages: readonly P[]; changed: boolean } {
  if (orderedStopIds.every((id, index) => stops[index]?.id === id)) return { stops, packages, changed: false }
  const byId = new Map(stops.map((stop) => [stop.id, stop]))
  const numberAfter = new Map(stops.map((stop, index) => [index + 1, orderedStopIds.indexOf(stop.id) + 1]))
  return {
    stops: orderedStopIds.flatMap((id) => byId.get(id) ?? []),
    packages: packages.map((pkg) => ({ ...pkg, deliveryStop: numberAfter.get(pkg.deliveryStop) ?? pkg.deliveryStop })),
    changed: true,
  }
}

/** `stopIds` gồm đúng các điểm giao của chuyến, mỗi điểm một lần, và chuyến có ít nhất một điểm. */
export function isFullStopOrder(stops: readonly DeliveryStop[], stopIds: readonly string[]): boolean {
  const given = new Set(stopIds)
  return stops.length > 0 && stopIds.length === stops.length && stops.every((stop) => given.has(stop.id))
}

/**
 * Giữ thứ tự đã chốt và tuyến khớp chuyến sau một lần ghi (PRD v2 mục 7.1). **Thêm hoặc bớt điểm giao** thì bỏ cả hai, chuyến về Nháp.
 * Tập điểm không đổi thì chuyến vẫn Đã lập kế hoạch: đổi thứ tự điểm, giờ xuất phát, kho đi, toạ độ hay hạn thì tính lại giờ đến và mức
 * hạn; còn điểm chưa có toạ độ thì không có tuyến, bổ sung đủ toạ độ thì có lại. Chuyến chưa chốt thứ tự thì trả lại nguyên.
 */
export function withFreshRoute(trip: Trip): Trip {
  const { stopOrder, routePlan, ...rest } = trip
  if (!stopOrder) return trip
  if (!isFullStopOrder(trip.stops, stopOrder.stopIds)) return rest
  const order = { ...stopOrder, stopIds: trip.stops.map((stop) => stop.id) }
  if (stopsWithoutCoordinates(trip.stops).length > 0) return { ...rest, stopOrder: order }
  const meta = routePlan ?? { optimizedAt: stopOrder.confirmedAt, optimizedBy: stopOrder.confirmedBy }
  return { ...rest, stopOrder: order, routePlan: routePlanOf(trip, meta) }
}
