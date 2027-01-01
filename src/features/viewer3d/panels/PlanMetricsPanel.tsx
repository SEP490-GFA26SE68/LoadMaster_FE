import type { ReactNode } from 'react'
import type { OptimizationResult } from '@/domain/models'
import { useFormat, useT } from '@/lib/i18n'
import type { PlanMetricsView } from '../plan-metrics-view'

/**
 * Tab "Chỉ số": đủ `metrics` của kết quả, rồi bảng chỉ số của phương án (`plan`: chiều dài dùng, chồng lấn điểm giao, tỷ lệ đỡ nhỏ
 * nhất, chiều cao trọng lượng). Trọng tâm và tải trục chỉ để tham khảo, đứng sau cùng; xe không đủ dữ liệu trục thì nói chưa kiểm tải trục.
 */
export function PlanMetricsPanel({ metrics, plan }: { metrics: OptimizationResult['metrics']; plan: PlanMetricsView }) {
  const t = useT()
  const format = useFormat()
  const cog = metrics.centerOfGravityCm
  const { frontAxleLoadKg: front, rearAxleLoadKg: rear } = metrics
  return (
    <section className="flex flex-col gap-3 p-4 text-body-lg xl:text-body">
      <h2 className="font-display font-[650] text-sky-text">{t('viewer.plan.metrics.title')}</h2>
      <dl className="flex flex-col border-t border-glass-dark-border">
        <Row label={t('viewer.plan.metrics.totalVehicleVolume')}>{format.volumeM3(metrics.totalVehicleVolumeCm3)}</Row>
        <Row label={t('viewer.plan.metrics.usedVolume')}>{format.volumeM3(metrics.usedVolumeCm3)}</Row>
        <Row label={t('viewer.plan.metrics.volumeUtilization')}>{format.percent(metrics.volumeUtilizationPercent)}</Row>
        <Row label={t('viewer.plan.metrics.maxPayload')}>{format.weight(metrics.maxPayloadKg)}</Row>
        <Row label={t('viewer.plan.metrics.usedPayload')}>{format.weight(metrics.usedPayloadKg)}</Row>
        <Row label={t('viewer.plan.metrics.payloadUtilization')}>{format.percent(metrics.payloadUtilizationPercent)}</Row>
        <Row label={t('viewer.plan.metrics.placedCount')}>{format.integer(metrics.placedCount)}</Row>
        <Row label={t('viewer.plan.metrics.unplacedCount')}>{format.integer(metrics.unplacedCount)}</Row>
        {plan.metrics ? <>
          <Row label={t('planMetrics.rows.usedLength')}>
            {t('planMetrics.usedLengthValue', { length: format.length(plan.metrics.usedLengthCm), ratio: format.percent(plan.metrics.usedLengthRatio * 100) })}
          </Row>
          <Row label={t('planMetrics.rows.stopOverlap')}>{format.length(plan.metrics.stopOverlapCm)}</Row>
          <Row label={t('planMetrics.rows.minSupport')}>{format.percent(plan.metrics.minSupportRatio * 100)}</Row>
          <Row label={t('planMetrics.rows.weightHeight')}>{t('planMetrics.weightHeightValue', { value: format.integer(plan.metrics.weightHeightKgCm) })}</Row>
        </> : null}
        {/* Máy chủ không báo thời gian chạy thì `runtimeMs` là NaN (`backend-plan-scene.ts`): không vẽ số */}
        {Number.isFinite(metrics.runtimeMs) ? <Row label={t('viewer.plan.metrics.runtime')}>{t('viewer.plan.metrics.runtimeValue', { ms: format.integer(metrics.runtimeMs) })}</Row> : null}
      </dl>
      {plan.absence ? <p className="text-glass-dark-muted">{t(`planMetrics.none.${plan.absence}`)}</p> : null}
      {plan.savedOnly ? <p className="text-amber-200">{t('planMetrics.savedOnly')}</p> : null}
      <h3 className="font-semibold text-sky-text">{t('planMetrics.reference')}</h3>
      <p className="text-glass-dark-muted">{t('planMetrics.referenceNote')}</p>
      <dl className="flex flex-col border-t border-glass-dark-border">
        {cog ? (
          <Row label={t('viewer.plan.metrics.centerOfGravity')}>
            {[cog.x, cog.y, cog.z].map((value) => format.length(value)).join(' · ')}
          </Row>
        ) : null}
        {front === undefined ? null : <Row label={t('viewer.plan.metrics.frontAxleLoad')}>{format.weight(front)}</Row>}
        {rear === undefined ? null : <Row label={t('viewer.plan.metrics.rearAxleLoad')}>{format.weight(rear)}</Row>}
      </dl>
      {front === undefined && rear === undefined
        ? <p data-axle-not-checked className="text-glass-dark-muted">{t('planMetrics.axleNotCheckedNote')}</p> : null}
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-b border-glass-dark-border py-2.5">
      <dt className="text-glass-dark-muted">{label}</dt>
      <dd className="text-right font-display font-semibold tabular-nums text-sky-text">{children}</dd>
    </div>
  )
}
