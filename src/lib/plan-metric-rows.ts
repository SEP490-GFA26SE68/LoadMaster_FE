import { eq, gt, lt } from '@/domain/geometry'
import type { PlanMetrics } from '@/domain/plan-metrics'
import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'

/**
 * Các dòng của bảng chỉ số phương án, dùng chung cho So sánh phương án, Planner và phương án mẫu: giá trị, cách ghi và phương án tốt nhất
 * của từng chỉ số. Số nào nguồn không có là `null` — màn bỏ dòng hay ghi "—", không bao giờ ghi 0. Trọng tâm và tải trục là nhóm tham khảo:
 * không có "tốt nhất" (theo thiết kế của bộ tối ưu, chúng không chọn hay chặn phương án nào).
 */
export const PLAN_METRIC_KEYS = [
  'usedLength', 'volumeFill', 'weightFill', 'packed', 'stopOverlap', 'minSupport', 'weightHeight', 'tip', 'slide',
] as const
export type PlanMetricKey = (typeof PLAN_METRIC_KEYS)[number]

export const PLAN_REFERENCE_KEYS = ['frontAxle', 'rearAxle', 'centerOfGravity'] as const
export type PlanReferenceKey = (typeof PLAN_REFERENCE_KEYS)[number]

const HIGHER_IS_BETTER: ReadonlySet<PlanMetricKey> = new Set(['volumeFill', 'weightFill', 'packed', 'minSupport'])

/** Giá trị số của một chỉ số để so sánh; `null` khi phương án không có số đó. */
export function planMetricValue(metrics: PlanMetrics, key: PlanMetricKey): number | null {
  switch (key) {
    case 'usedLength': return metrics.usedLengthCm
    case 'volumeFill': return metrics.volumeFill
    case 'weightFill': return metrics.weightFill
    case 'packed': return metrics.packedCount
    case 'stopOverlap': return metrics.stopOverlapCm
    case 'minSupport': return metrics.minSupportRatio
    case 'weightHeight': return metrics.weightHeightKgCm
    case 'tip': return metrics.restraint?.tipCount ?? null
    case 'slide': return metrics.restraint?.slideCount ?? null
  }
}

/** Chữ của một ô trong bảng chỉ số; `null` khi phương án không có số đó. */
export function planMetricText(metrics: PlanMetrics, key: PlanMetricKey | PlanReferenceKey, t: TFunction, format: Formatter): string | null {
  const { reference } = metrics
  if (key === 'frontAxle') return reference.frontAxleKg === null ? null : format.weight(reference.frontAxleKg)
  if (key === 'rearAxle') return reference.rearAxleKg === null ? null : format.weight(reference.rearAxleKg)
  if (key === 'centerOfGravity') {
    const point = reference.centerOfGravityCm
    if (point === null) return null
    return t('planMetrics.cog', { x: format.lengthValue(point.x), y: format.lengthValue(point.y), z: format.lengthValue(point.z) })
  }
  const value = planMetricValue(metrics, key)
  if (value === null) return null
  switch (key) {
    case 'usedLength': return t('planMetrics.usedLengthValue', { length: format.length(value), ratio: format.percent(metrics.usedLengthRatio * 100) })
    case 'volumeFill':
    case 'weightFill':
    case 'minSupport': return format.percent(value * 100)
    case 'packed': return t('planMetrics.packedValue', { packed: format.integer(value), total: format.integer(metrics.totalCount) })
    case 'stopOverlap': return format.length(value)
    case 'weightHeight': return t('planMetrics.weightHeightValue', { value: format.integer(Math.round(value)) })
    default: return format.integer(value)
  }
}

/**
 * Phương án tốt nhất của từng chỉ số. Chỉ số mà các phương án bằng nhau, hay có phương án không có số, thì không có tốt nhất; hoà ở mức tốt
 * nhất thì mọi phương án hoà đều được đánh dấu.
 */
export function bestPlanMetrics(plans: readonly { id: string; metrics: PlanMetrics | null }[]): Partial<Record<PlanMetricKey, ReadonlySet<string>>> {
  const best: Partial<Record<PlanMetricKey, ReadonlySet<string>>> = {}
  if (plans.length < 2) return best
  for (const key of PLAN_METRIC_KEYS) {
    const rows = plans.map(({ id, metrics }) => ({ id, value: metrics === null ? null : planMetricValue(metrics, key) }))
    const values = rows.map(({ value }) => value).filter((value) => value !== null)
    if (values.length < rows.length) continue
    const better = HIGHER_IS_BETTER.has(key) ? gt : lt
    const top = values.reduce((winner, value) => (better(value, winner) ? value : winner))
    const winners = rows.filter(({ value }) => value !== null && eq(value, top))
    if (winners.length < rows.length) best[key] = new Set(winners.map(({ id }) => id))
  }
  return best
}

/** Các chỉ số của một lần chạy đọc cạnh nhau: chỗ khác nhau, chỗ giống nhau, và phương án nào tốt nhất ở chỉ số nào. */
export type PlanMetricComparison = {
  /** Chỉ số có ít nhất hai phương án đọc ra khác nhau (hay một phương án thiếu số), theo thứ tự `PLAN_METRIC_KEYS`. */
  readonly different: readonly PlanMetricKey[]
  readonly same: readonly PlanMetricKey[]
  readonly best: Partial<Record<PlanMetricKey, ReadonlySet<string>>>
  /** Các chỉ số mà phương án `id` tốt nhất (kể cả hoà ở mức tốt nhất). */
  readonly leads: (id: string) => readonly PlanMetricKey[]
}

/**
 * So các phương án theo **chữ hiện trên màn**: hai số chỉ lệch ở phần đã làm tròn thì đọc ra như nhau nên là "giống nhau", không có tốt nhất.
 * Phương án không có bảng chỉ số thì không đem so. Còn dưới hai phương án có số thì không có gì để so — mọi chỉ số nằm ở `different`.
 */
export function comparePlanMetrics(plans: readonly { id: string; metrics: PlanMetrics | null }[], t: TFunction, format: Formatter): PlanMetricComparison {
  const measured = plans.flatMap(({ metrics }) => (metrics === null ? [] : [metrics]))
  const different: PlanMetricKey[] = []
  const same: PlanMetricKey[] = []
  for (const key of PLAN_METRIC_KEYS) {
    const texts = measured.map((metrics) => planMetricText(metrics, key, t, format))
    if (texts.every((text) => text === null)) continue
    if (texts.length > 1 && texts.every((text) => text === texts[0])) same.push(key)
    else different.push(key)
  }
  const all = bestPlanMetrics(plans)
  const best = Object.fromEntries(different.flatMap((key) => (all[key] ? [[key, all[key]]] : []))) as PlanMetricComparison['best']
  return { different, same, best, leads: (id) => different.filter((key) => best[key]?.has(id)) }
}

/**
 * Chỗ phương án `id` hơn các phương án khác, để nói ngay trên thẻ. `null` khi không có gì để nói: chỉ một phương án có số, mọi chỉ số bằng
 * nhau, phương án không có chỉ số, hay nó xếp ít kiện hơn phương án đầy nhất — ít hàng hơn thì gọn hơn là lẽ thường, không phải lý do chọn.
 */
export function planLeads(plans: readonly { id: string; metrics: PlanMetrics | null }[], comparison: PlanMetricComparison, id: string): readonly PlanMetricKey[] | null {
  const packed = plans.flatMap(({ metrics }) => (metrics === null ? [] : [metrics.packedCount]))
  const own = plans.find((plan) => plan.id === id)?.metrics?.packedCount
  if (own === undefined || packed.length < 2 || own < Math.max(...packed)) return null
  return comparison.different.length === 0 ? null : comparison.leads(id)
}

/** Phần trăm 0–100 để vẽ thanh cạnh số; `null` với chỉ số không phải tỷ lệ. */
export function planMetricRatio(metrics: PlanMetrics, key: PlanMetricKey): number | null {
  switch (key) {
    case 'usedLength': return metrics.usedLengthRatio * 100
    case 'volumeFill': return metrics.volumeFill * 100
    case 'weightFill': return metrics.weightFill === null ? null : metrics.weightFill * 100
    case 'minSupport': return metrics.minSupportRatio * 100
    case 'packed': return metrics.totalCount === 0 ? null : (metrics.packedCount / metrics.totalCount) * 100
    default: return null
  }
}
