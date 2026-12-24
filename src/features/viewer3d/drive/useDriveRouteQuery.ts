import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Trip } from '@/lib/mock-db'
import { driveRoute, mockRouteLegs, type DriveRoute, type RouteLeg, type RouteStop } from './drive-route'
import { fetchDriveRouteLegs } from './drive-route-api'
import type { DriveStop } from './drive-types'

/** Nơi lấy quãng đường của chuyến: tuyến của kho mẫu (vắng ở fixture đo hiệu năng), hay tuyến đang dùng của máy chủ. */
export type DriveRouteSource =
  | { readonly kind: 'store'; readonly trip: Pick<Trip, 'depot' | 'stops' | 'routePlan'> | undefined }
  | { readonly kind: 'server'; readonly tripId: string; readonly stops: readonly { readonly id: string; readonly sequence: number }[] }

function tripStopsOf(source: DriveRouteSource): RouteStop[] {
  if (source.kind === 'server') return source.stops.map(({ id, sequence }) => ({ id, number: sequence }))
  return (source.trip?.stops ?? []).map(({ id }, index) => ({ id, number: index + 1 }))
}

/** Quãng đường từng chặng của lượt chạy, hay lý do không có. Gọi trong gói tải lười nên mở Planner không đọc tuyến. */
export function useDriveRouteQuery(source: DriveRouteSource, stops: readonly Pick<DriveStop, 'stopNumber'>[]): DriveRoute {
  const tripId = source.kind === 'server' ? source.tripId : ''
  const { data, isPending, isError } = useQuery<RouteLeg[] | null>({
    queryKey: ['trips', tripId, 'drive-route'],
    queryFn: () => fetchDriveRouteLegs(tripId),
    enabled: tripId !== '',
  })
  return useMemo(() => {
    if (source.kind === 'server') {
      if (isError) return { status: 'error' }
      if (isPending) return { status: 'loading' }
    }
    const legs = source.kind === 'server' ? data ?? null : source.trip ? mockRouteLegs(source.trip) : null
    return driveRoute(stops, tripStopsOf(source), legs)
  }, [source, stops, data, isPending, isError])
}
