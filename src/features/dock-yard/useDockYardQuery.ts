import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useCan } from '@/features/auth/useCan'
import { fetchMonitoringBoard } from '@/features/monitoring/monitoring-api'
import { useFleetMonitoringQuery } from '@/features/monitoring/useTrackingQuery'
import { isLiveTripStatus, LIVE_TRIP_REFRESH_MS } from '@/features/trips/live-trip-refresh'
import { useTripsCapabilities } from '@/features/trips/trips-capabilities'
import { pollInterval } from '@/lib/polling'
import { roadFactsOf } from './dock-facts'
import { baysOfDay } from './dock-model'
import type { DockBay, DockTrip, RoadFact, WarehouseFact } from './dock-types'
import { fetchNearestYardDay, fetchYardTrip, fetchYardTrips, fetchYardWarehouse, WAREHOUSE_READABLE } from './dock-yard-api'

/**
 * Hook Query của Sân kho. Ba nguồn: chuyến (bắt buộc), kho và giám sát (phụ — lỗi thì sân vẫn hiện từ danh sách chuyến). Khoá nằm dưới
 * `['trips']` và `['warehouse']` nên lệnh ghi ở màn khác làm mới chúng; nhịp đọc lại là `refetchInterval` bọc `pollInterval`, tab ẩn thì nghỉ.
 */
export type YardSource = 'trips' | 'warehouse' | 'monitoring'

/** Phần chưa đọc được. `stale`: đang hiện số của lần đọc trước; không thì phần đó vắng trên sân. */
export type YardGap = { readonly source: YardSource; readonly stale: boolean }

export type DockYard = {
  readonly bays: readonly DockBay[]
  readonly gaps: readonly YardGap[]
  /** Mọi nguồn cần cho ngày này đã trả lời (được hay lỗi). Cảnh chờ mốc này rồi mới chạy lượt mở màn, để số không đổi giữa chừng. */
  readonly settled: boolean
  /** Lúc đọc được danh sách chuyến gần nhất (giờ máy, ms). Đổi sau mỗi nhịp đọc nên sân mở qua đêm tự sang ngày mới. */
  readonly readAt: number
}

const NO_TRIPS: readonly DockTrip[] = []
const NO_WAREHOUSE: readonly WarehouseFact[] = []
const NO_ROAD: readonly RoadFact[] = []

const gapOf = (source: YardSource, query: Pick<UseQueryResult, 'isError' | 'data'>): YardGap[] =>
  query.isError ? [{ source, stale: query.data !== undefined }] : []

export function useDockYardQuery(day: string, today: string) {
  const can = useCan()
  const { liveMonitoring } = useTripsCapabilities()

  const trips = useQuery({
    queryKey: ['trips', 'dock-yard', day, today],
    queryFn: ({ signal }) => fetchYardTrips(day, today, signal),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const live = day === today || (query.state.data ?? []).some((trip) => trip.day === day && isLiveTripStatus(trip.status))
      return pollInterval(query, live ? LIVE_TRIP_REFRESH_MS : false)
    },
  })
  const tripList = trips.data ?? NO_TRIPS
  const statuses = useMemo(
    () => new Set(baysOfDay({ day, today, trips: tripList, warehouse: NO_WAREHOUSE, road: NO_ROAD }).map((bay) => bay.status)),
    [day, today, tripList],
  )

  const readsWarehouse = WAREHOUSE_READABLE && (statuses.has('PLANNED') || statuses.has('LOADING'))
  const warehouse = useQuery({
    queryKey: ['warehouse', 'dock-yard'],
    queryFn: fetchYardWarehouse,
    enabled: readsWarehouse,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => pollInterval(query, statuses.has('LOADING') ? LIVE_TRIP_REFRESH_MS : false),
  })

  const readsRoad = liveMonitoring && can('monitoring.view') && statuses.has('IN_TRANSIT')
  // Cùng khoá với màn Giám sát: mở màn kia đã có sẵn dữ liệu
  const board = useQuery({
    queryKey: ['trips', 'monitoring-board'],
    queryFn: fetchMonitoringBoard,
    enabled: readsRoad,
    staleTime: 0,
    refetchInterval: (query) => pollInterval(query, LIVE_TRIP_REFRESH_MS),
  })
  const live = useFleetMonitoringQuery(readsRoad)

  const road = useMemo(() => (board.data ? roadFactsOf(board.data.trips, live.data ?? []) : NO_ROAD), [board.data, live.data])
  const warehouseFacts = warehouse.data ?? NO_WAREHOUSE
  const bays = useMemo(
    () => baysOfDay({ day, today, trips: tripList, warehouse: readsWarehouse ? warehouseFacts : NO_WAREHOUSE, road: readsRoad ? road : NO_ROAD }),
    [day, today, tripList, warehouseFacts, readsWarehouse, road, readsRoad],
  )

  // Thiếu một trong hai lượt đọc của giám sát là thiếu phần trên đường: nói một lần, theo lượt thiếu nặng hơn
  const roadGaps = [...gapOf('monitoring', board), ...gapOf('monitoring', live)].toSorted((a, b) => Number(a.stale) - Number(b.stale))
  const yard: DockYard | undefined = trips.data && {
    bays,
    gaps: [
      ...gapOf('trips', trips),
      ...(readsWarehouse ? gapOf('warehouse', warehouse) : []),
      ...(readsRoad ? roadGaps.slice(0, 1) : []),
    ],
    settled: !(readsWarehouse && warehouse.isPending) && !(readsRoad && (board.isPending || live.isPending)),
    readAt: trips.dataUpdatedAt,
  }

  /** Đọc lại đúng những nguồn đang lỗi: nguồn đọc được không phải hỏi lại. */
  const retry = () => {
    for (const query of [trips, warehouse, board, live]) if (query.isError) void query.refetch()
  }

  return { yard, error: trips.data ? null : trips.error, isPending: trips.isPending, isRetrying: [trips, warehouse, board, live].some((query) => query.isError && query.isFetching), retry }
}

/** Ngày gần nhất có chuyến; chỉ hỏi khi ngày đang xem trống. */
export function useNearestYardDayQuery(day: string, enabled: boolean) {
  return useQuery({
    queryKey: ['trips', 'dock-yard', 'nearest', day],
    queryFn: ({ signal }) => fetchNearestYardDay(day, signal),
    enabled,
    staleTime: 0,
  })
}

/** Chuyến ghi trên URL mà ngày đang xem không có. */
export function useYardTripQuery(code: string, enabled: boolean) {
  return useQuery({
    queryKey: ['trips', 'dock-yard', 'trip', code],
    queryFn: ({ signal }) => fetchYardTrip(code, signal),
    enabled: enabled && code !== '',
    staleTime: 0,
  })
}
