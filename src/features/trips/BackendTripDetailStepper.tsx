import { useMemo } from 'react'
import { useTripLoadPlansQuery } from '@/features/optimization/useLoadPlansQuery'
import { backendTripProgress } from './backend-trip-progress'
import { ProgressSteps } from './TripDetailStepper'
import type { TripDetailApiResponse } from './trips-api'

/** Tiến trình của chuyến ở máy chủ trên dải trời: mốc "Tối ưu", "Duyệt phương án" theo phương án xếp hàng thật của chuyến. */
export function BackendTripDetailStepper({ trip, loadingCompleted }: { trip: TripDetailApiResponse; loadingCompleted?: boolean }) {
  const plans = useTripLoadPlansQuery(String(trip.id)).data
  const steps = useMemo(() => backendTripProgress(trip, plans, loadingCompleted), [trip, plans, loadingCompleted])
  return <ProgressSteps steps={steps} closed={trip.status === 'DELIVERED' || trip.status === 'CANCELLED'} />
}
