import type { RouteMapPlace, RouteMapStop } from '@/components/map'
import { pathFromEncodedPolylines } from '@/components/map/polyline'
import type { GeoPoint } from '@/domain/routing'
import type { RouteLegDto } from './route-plan-api'
import type { TripDetailApiResponse, TripStopApiResponse } from './trips-backend-api'

/**
 * Bản đồ từng phương án trên So sánh tuyến: kho + điểm theo `orderedStops` của phương án (C có thể khác A/B),
 * đường từ polyline các chặng (`GET /api/route-plans/{id}/legs`). Không có polyline thì `RouteMap` nối thẳng.
 */
export function routeCompareDepot(trip: TripDetailApiResponse | null | undefined): RouteMapPlace | undefined {
  if (
    trip == null
    || trip.originLatitude == null
    || trip.originLongitude == null
    || !Number.isFinite(trip.originLatitude)
    || !Number.isFinite(trip.originLongitude)
  ) {
    return undefined
  }
  return { name: trip.originName, lat: trip.originLatitude, lng: trip.originLongitude }
}

/** Điểm giao theo thứ tự đi của phương án; số trên mốc là vị trí thăm (1, 2, 3…), không phải `stopSequence` trên chuyến. */
export function routeCompareMapStops(
  stops: readonly TripStopApiResponse[],
  orderedStopIds: readonly number[] | null | undefined,
): RouteMapStop[] {
  const byId = new Map(stops.map((stop) => [stop.id, stop]))
  const ids = orderedStopIds?.length
    ? orderedStopIds
    : [...stops].sort((a, b) => a.stopSequence - b.stopSequence).map((stop) => stop.id)
  const mapped: RouteMapStop[] = []
  for (const id of ids) {
    const stop = byId.get(id)
    if (
      stop == null
      || stop.latitude == null
      || stop.longitude == null
      || !Number.isFinite(stop.latitude)
      || !Number.isFinite(stop.longitude)
    ) {
      continue
    }
    mapped.push({
      id: String(stop.id),
      number: mapped.length + 1,
      name: stop.stopName || stop.address || `#${stop.id}`,
      lat: stop.latitude,
      lng: stop.longitude,
    })
  }
  return mapped
}

/** Đường vẽ từ polyline các chặng theo `legSequence`; thiếu hoặc hỏng thì `undefined` — bản đồ nối thẳng kho → điểm. */
export function routeComparePath(legs: readonly RouteLegDto[] | null | undefined): GeoPoint[] | undefined {
  if (!legs?.length) return undefined
  const path = pathFromEncodedPolylines(
    [...legs].sort((a, b) => a.legSequence - b.legSequence).map((leg) => leg.polyline),
  )
  return path.length > 1 ? path : undefined
}
