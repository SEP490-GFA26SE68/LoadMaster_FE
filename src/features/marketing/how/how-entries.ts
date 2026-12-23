import { roundCm } from '@/domain/geometry'
import type { OptimizationResult, VehicleConfig } from '@/domain/models'
import type { PlanMetrics } from '@/domain/plan-metrics'
import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import { planMetricText } from '@/lib/plan-metric-rows'
import type { HowEntry } from '@/components/HowComputed'

/**
 * Số mà "Tính thế nào?" thay vào công thức của một phương án: `plan` là bảng chỉ số tính từ chính cách xếp (`null` khi chưa xếp kiện nào),
 * `metrics` là số của lần chạy, `vehicle` là xe đã chạy. Không tính lại phương án. Thuần, có test.
 */
export type PlanFacts = {
  readonly vehicle: Pick<VehicleConfig, 'innerLengthCm'>
  readonly metrics: OptimizationResult['metrics']
  readonly plan: PlanMetrics | null
}

export const HOW_METRICS = ['packed', 'volume', 'payload', 'usedLength', 'stopOverlap', 'weightHeight'] as const
export type HowMetric = (typeof HOW_METRICS)[number]

type Writer = (facts: PlanFacts, t: TFunction, format: Formatter) => string | null

const WRITERS: Record<HowMetric, Writer> = {
  packed: ({ metrics }, t, format) => t('landingHow.packed.text', {
    placed: format.integer(metrics.placedCount), total: format.integer(metrics.placedCount + metrics.unplacedCount),
  }),
  volume: ({ metrics }, t, format) => t('landingHow.volume.text', {
    placed: format.integer(metrics.placedCount), used: format.volumeM3(metrics.usedVolumeCm3), total: format.volumeM3(metrics.totalVehicleVolumeCm3),
    value: format.percent(metrics.volumeUtilizationPercent),
  }),
  payload: ({ metrics }, t, format) => t('landingHow.payload.text', {
    placed: format.integer(metrics.placedCount), used: format.weight(metrics.usedPayloadKg), max: format.weight(metrics.maxPayloadKg),
    value: format.percent(metrics.payloadUtilizationPercent),
  }),
  usedLength: ({ vehicle, plan }, t, format) => plan && t('landingHow.usedLength.text', {
    used: format.length(plan.usedLengthCm), body: format.length(roundCm(vehicle.innerLengthCm)), value: format.percent(plan.usedLengthRatio * 100),
  }),
  // Một điểm giao thì không có gì để chồng lấn
  stopOverlap: ({ plan }, t, format) => plan === null || plan.stops.length < 2 ? null : t('landingHow.stopOverlap.text', {
    spans: format.list(plan.stops.map((stop) => t('landingHow.stopOverlap.span', {
      number: format.integer(stop.stop), start: format.lengthValue(stop.startXCm), end: format.length(stop.endXCm),
    }))),
    value: format.length(plan.stopOverlapCm),
  }),
  weightHeight: ({ plan }, t, format) => plan && t('landingHow.weightHeight.text', {
    placed: format.integer(plan.packedCount), value: planMetricText(plan, 'weightHeight', t, format) ?? '',
  }),
}

/** Các dòng giải thích theo đúng thứ tự `metrics`; số nào phương án không có (chưa xếp kiện nào, chỉ một điểm giao) thì bỏ dòng đó. */
export function howEntries(facts: PlanFacts, metrics: readonly HowMetric[], t: TFunction, format: Formatter): HowEntry[] {
  return metrics.flatMap((metric) => {
    const text = WRITERS[metric](facts, t, format)
    return text === null ? [] : [{ key: metric, label: t(`landingHow.${metric}.label`), text }]
  })
}
