import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'

/** Số kiện xếp được của các phương án so với tổng kiện của lần chạy: một số khi mọi phương án bằng nhau, không thì khoảng; lần chạy không có kiện nào thì `null`. */
export function placedSummary(plans: readonly LoadPlan[]): { readonly min: number; readonly max: number; readonly total: number } | null {
  const placed = plans.map((plan) => plan.placements.length)
  const total = Math.max(...plans.map((plan) => plan.placements.length + plan.unplaced.length))
  if (plans.length === 0 || total === 0) return null
  return { min: Math.min(...placed), max: Math.max(...placed), total }
}

/** Nhãn của phương án trong lần chạy; phương án cũ không có nhãn thì `#mã`. */
export const planLabelText = (plan: Pick<LoadPlan, 'id' | 'label'>): string => plan.label ?? `#${plan.id}`

/** Vì sao một phương án không có bảng chỉ số: đã chỉnh tay (máy chủ bỏ chỉ số), chưa xếp kiện nào, hay lưu từ trước khi có bảng chỉ số. */
export function missingMetricsReason(plan: Pick<LoadPlan, 'manuallyEdited' | 'placements'>): 'edited' | 'empty' | 'legacy' {
  if (plan.manuallyEdited) return 'edited'
  return plan.placements.length === 0 ? 'empty' : 'legacy'
}

/** Phương án còn thiếu kiện: còn kiện chưa xếp, hoặc máy chủ nói chưa đủ (`complete: false`). Không duyệt được. */
export const isIncompletePlan = (plan: Pick<LoadPlan, 'complete' | 'unplaced'>): boolean => plan.complete === false || plan.unplaced.length > 0
