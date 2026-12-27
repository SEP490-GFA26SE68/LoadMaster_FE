import type { TripStatus, TripSubStatus } from '@/types/trip'

type Plans = {
  readonly approvedPlanId: string | null
  readonly plans: readonly { readonly id: string; readonly stale: boolean }[]
}
type Can = { readonly assign: boolean; readonly optimize: boolean; readonly approve: boolean }

export type HeadlineAction =
  | { readonly kind: 'assign' | 'optimize' }
  | { readonly kind: 'review' | 'openPlan'; readonly planId: string }

export type TripHeadline = {
  readonly sub: TripSubStatus | null
  readonly primary: HeadlineAction | null
  readonly secondary: { readonly kind: 'reoptimize' } | null
}

const NOTHING: TripHeadline = { sub: null, primary: null, secondary: null }

/**
 * Dòng phụ và việc chính ở đầu Chi tiết chuyến của máy chủ, theo bước chuyến đang đứng. Chuyến Nháp đã có điểm giao thì việc kế là "Chốt
 * thứ tự" ở thẻ lộ trình, nên đầu màn không có nút chính. `plans` (mới nhất trước) vắng khi chưa đọc được: không đoán việc kế — trừ khi
 * lần đọc đã lỗi (`plansFailed`): đầu màn là lối duy nhất vào Thiết lập tối ưu nên vẫn giữ nút đó. Chuyến Nháp chưa tối ưu xếp hàng được.
 */
export function backendTripHeadline(
  trip: { readonly status: TripStatus; readonly stopCount: number; readonly plans: Plans | undefined; readonly plansFailed?: boolean; readonly loadingCompleted?: boolean },
  can: Can,
): TripHeadline {
  if (trip.status === 'CANCELLED') return NOTHING
  const { plans } = trip
  const approved = plans?.plans.find((plan) => plan.id === plans.approvedPlanId)

  if (trip.status !== 'DRAFT' && trip.status !== 'PLANNED') {
    const sub: TripSubStatus | null = trip.status === 'LOADING' && trip.loadingCompleted ? { kind: 'loaded' } : null
    return { ...NOTHING, sub, primary: approved ? { kind: 'openPlan', planId: approved.id } : null }
  }
  if (trip.stopCount === 0) return can.assign ? { ...NOTHING, primary: { kind: 'assign' } } : NOTHING
  const canOptimize = can.optimize && trip.status === 'PLANNED'
  if (plans === undefined) return trip.plansFailed && canOptimize ? { ...NOTHING, primary: { kind: 'optimize' } } : NOTHING

  const usable = approved && !approved.stale ? approved : plans.plans.find((plan) => !plan.stale)
  if (!usable) {
    const sub: TripSubStatus | null = plans.plans.length > 0 ? { kind: 'stale' } : null
    return { sub, primary: canOptimize ? { kind: 'optimize' } : null, secondary: null }
  }
  const isApproved = usable === approved
  return {
    sub: { kind: isApproved ? 'approved' : 'awaitingApproval' },
    primary: { kind: !isApproved && can.approve ? 'review' : 'openPlan', planId: usable.id },
    secondary: canOptimize ? { kind: 'reoptimize' } : null,
  }
}
