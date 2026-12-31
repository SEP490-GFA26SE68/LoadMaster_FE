import type { TripLoadPlans } from '@/features/optimization/load-plan-dto'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import type { ProgressStep } from './trip-progress'
import type { TripDetailApiResponse } from './trips-api'

type ProgressTrip = Pick<TripDetailApiResponse, 'status' | 'createdAt' | 'cancelledFromStatus'>
type PlanOfTrip = { readonly id: string; readonly stale: boolean; readonly createdAt?: string; readonly manuallyEdited?: boolean }
type Plans = { readonly approvedPlanId: TripLoadPlans['approvedPlanId']; readonly plans: readonly PlanOfTrip[] }

/** Thứ tự trạng thái; "Nháp" và "Đã lập kế hoạch" cùng là chưa tới kho. */
const REACHED = { DRAFT: 0, PLANNED: 0, LOADING: 1, IN_TRANSIT: 2, DELIVERED: 3, CANCELLED: 0 } as const

/**
 * Tiến trình của chuyến ở máy chủ, cùng kiểu mốc với kho mẫu, thêm mốc "Chốt thứ tự" trước Tối ưu: chuyến Nháp là chưa chốt, từ Đã lập kế
 * hoạch trở đi là đã chốt. Trạng thái chuyến không nói phương án đã tối ưu hay đã duyệt chưa, nên hai mốc đó đọc từ phương án xếp hàng của
 * chuyến; `plans` vắng khi chưa đọc được. Chuyến huỷ xét theo trạng thái trước khi huỷ.
 * `loadingCompleted` là kho đã xếp xong hay chưa; máy chủ cũ không trả thì không có mốc "Xếp xong".
 */
export function backendTripProgress(trip: ProgressTrip, plans: Plans | undefined, loadingCompleted?: boolean): ProgressStep[] {
  const cancelled = trip.status === 'CANCELLED'
  const status = cancelled ? trip.cancelledFromStatus ?? 'DRAFT' : trip.status
  const reached = REACHED[status]
  const ordered = status !== 'DRAFT' && status !== 'CANCELLED'
  const approved = plans?.plans.find((plan) => plan.id === plans.approvedPlanId)
  const stale = reached === 0 && approved?.stale === true
  const at = isoFromBackendOrNull(trip.createdAt)
  const optimizedAt = plans?.plans.filter((plan) => !plan.manuallyEdited).flatMap((plan) => plan.createdAt ?? []).sort().at(-1)
  const loaded = reached === 1 && loadingCompleted === true
  // Mốc của kho, của xe: đang diễn ra khi chuyến đang ở đúng trạng thái đó; chuyến huỷ thì chỉ là đã qua
  const running = (order: number) => (reached < order ? 'pending' : reached === order && !cancelled ? 'current' : 'done')

  const steps: ProgressStep[] = [
    { kind: 'created', state: 'done', ...(at === null ? {} : { at }) },
    { kind: 'ordered', state: ordered ? 'done' : 'pending' },
    { kind: 'optimized', state: reached > 0 || (plans?.plans.length ?? 0) > 0 ? 'done' : 'pending', ...(optimizedAt ? { at: optimizedAt } : {}) },
    { kind: 'approved', state: reached > 0 || approved ? 'done' : 'pending', ...(stale ? { stale } : {}) },
    { kind: 'loading', state: loaded ? 'done' : running(1) },
    ...(loadingCompleted === undefined ? [] : [{ kind: 'loaded', state: loaded && !cancelled ? 'current' : loaded || reached > 1 ? 'done' : 'pending' } as const]),
    { kind: 'delivering', state: running(2) },
    { kind: 'completed', state: reached === 3 ? 'done' : 'pending' },
  ]
  if (cancelled) return [...steps.filter((step) => step.state !== 'pending'), { kind: 'cancelled', state: 'done' }]
  // Chưa đọc được phương án thì chỉ biết việc tiếp theo của chuyến Nháp
  if (reached > 0 || (ordered && plans === undefined)) return steps
  const next = steps.findIndex((step) => step.state === 'pending')
  return steps.map((step, index) => (index === next ? { ...step, note: ordered && stale ? 'waitApproval' : 'next' } : step))
}
