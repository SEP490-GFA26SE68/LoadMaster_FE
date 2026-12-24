/**
 * Tuyến của chuyến cho "Chạy giả định" — chỉ phương án máy chủ gọi mạng, và chỉ sau khi người xem mở chế độ.
 *
 *   fetchDriveRouteLegs → GET /api/trips/{id}/route-plans/active
 */
import { getActiveRoutePlan } from '@/features/trips/route-plan-api'
import type { RouteLeg } from './drive-route'

/** Quãng đường và thời gian chạy từng chặng của tuyến đang dùng, theo thứ tự đi; `null` khi chuyến chưa tối ưu tuyến. */
// GET /api/trips/{id}/route-plans/active
export async function fetchDriveRouteLegs(tripId: string): Promise<RouteLeg[] | null> {
  const plan = await getActiveRoutePlan(tripId, true)
  if (!plan) return null
  return [...plan.legs]
    .sort((a, b) => a.legSequence - b.legSequence)
    .map(({ endStopId, distanceMeters, durationSeconds }) => ({ stopId: String(endStopId), km: distanceMeters / 1000, seconds: durationSeconds }))
}
