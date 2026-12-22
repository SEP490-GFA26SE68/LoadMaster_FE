import { useMemo } from 'react'
import type { PlanLabel } from '@/domain/models'
import { useFormat, useT, type MessageKey } from '@/lib/i18n'
import { bestPlanMetrics, planMetricText, type PlanMetricKey } from '@/lib/plan-metric-rows'
import type { LandingPlan } from './landing-plans'

/**
 * Bốn chỉ số để so các phương án A · B · C của chuyến mẫu — dùng chung cho bộ chọn dưới khung 3D (`StagePlans`) và bảng so của chặng điều
 * phối (`JourneyPlans`): ba chỉ số là ba mục tiêu của lần chạy (chiều dài dùng, chồng lấn điểm giao, chiều cao trọng lượng) và số kiện
 * xếp được. `value` là chữ đã định dạng theo ngôn ngữ, `null` khi phương án không có số đó; `best`: tốt nhất (`bestPlanMetrics` — hoà thì
 * mọi phương án hoà, bằng nhau cả thì không ai); `marked`: có phương án nào được đánh dấu ở chỉ số này.
 */
export const FIGURE_ORDER = ['usedLength', 'stopOverlap', 'weightHeight', 'packed'] as const satisfies readonly PlanMetricKey[]
export type FigureMetric = (typeof FIGURE_ORDER)[number]
export type PlanFigure = { metric: FigureMetric; label: MessageKey; value: string | null; best: boolean; marked: boolean }

export const FIGURE_LABELS = {
  usedLength: 'planMetrics.rows.usedLength',
  stopOverlap: 'planMetrics.rows.stopOverlap',
  weightHeight: 'planMetrics.rows.weightHeight',
  packed: 'planMetrics.rows.packed',
} as const satisfies Record<FigureMetric, MessageKey>

/** Chỉ số của từng phương án theo `FIGURE_ORDER` (đủ bốn, kể cả chỉ số không có số); `plans` rỗng: `null`. */
export function usePlanFigures(plans: readonly LandingPlan[] | null): ReadonlyMap<PlanLabel, readonly PlanFigure[]> | null {
  const t = useT()
  const format = useFormat()
  return useMemo(() => {
    if (!plans) return null
    const best = bestPlanMetrics(plans)
    return new Map(plans.map((plan) => [plan.id, FIGURE_ORDER.map((metric): PlanFigure => ({
      metric,
      label: FIGURE_LABELS[metric],
      value: plan.metrics && planMetricText(plan.metrics, metric, t, format),
      best: best[metric]?.has(plan.id) ?? false,
      marked: (best[metric]?.size ?? 0) > 0,
    }))] as const))
  }, [plans, t, format])
}
