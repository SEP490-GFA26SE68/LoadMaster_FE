import { useMemo } from 'react'
import { useTripLoadPlansQuery } from '@/features/optimization/useLoadPlansQuery'
import { featuredRun } from '@/features/trips/featured-run'
import { useRunVehiclesQuery } from '@/features/trips/useRunVehiclesQuery'
import { useTripRevisionsQuery } from '@/features/trips/useTripsQuery'
import { usesBackend } from '@/lib/backend-config'
import { serverDockPlans, storeDockPlans, type DockPlans } from './dock-plans'
import type { DockBay } from './dock-types'

const ON_BACKEND = usesBackend('trips')

/**
 * Phương án của chuyến đang mở, chỉ khi chuyến còn Đã lập kế hoạch (sau đó hàng trong thùng theo việc thật của kho). Cùng hook và khoá với Chi
 * tiết chuyến nên mở màn kia không đọc lại. `null`: chưa đọc, không đọc hoặc đọc lỗi.
 */
export function useDockPlansQuery(bay: DockBay | null): { plans: DockPlans | null; isPending: boolean; isError: boolean } {
  const planned = bay?.state === 'planned'
  const serverId = ON_BACKEND && planned ? (bay.serverId ?? '') : ''
  const server = useTripLoadPlansQuery(serverId)
  const run = useMemo(() => featuredRun(server.data?.plans ?? []), [server.data])
  const vehicles = useRunVehiclesQuery(serverId, run?.jobId ?? '', run?.plans ?? [])
  const store = useTripRevisionsQuery(!ON_BACKEND && planned ? bay.code : '')

  const plans = useMemo(() => {
    if (!planned) return null
    if (ON_BACKEND) return server.data ? serverDockPlans(server.data.plans, vehicles.data ?? new Map()) : null
    return store.data ? storeDockPlans(store.data) : null
  }, [planned, server.data, vehicles.data, store.data])

  const query = ON_BACKEND ? server : store
  return { plans, isPending: query.isLoading, isError: plans === null && query.isError }
}
