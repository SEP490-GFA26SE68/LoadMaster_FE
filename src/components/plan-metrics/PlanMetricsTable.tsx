import { useId, useMemo, type ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader, CardMeta, CardTitle } from '@/components/ui/Card'
import type { PlanMetrics } from '@/domain/plan-metrics'
import { useFormat, useT } from '@/lib/i18n'
import { bestPlanMetrics, PLAN_METRIC_KEYS, PLAN_REFERENCE_KEYS, planMetricText, type PlanMetricKey, type PlanReferenceKey } from '@/lib/plan-metric-rows'
import { cn } from '@/lib/utils'
import { RestraintNote } from './RestraintNote'

export type PlanMetricsColumn = {
  readonly id: string
  /** Nhãn A · B · C của phương án trong lần chạy. */
  readonly label: string
  /** Tên phương án ("Gọn nhất"); vắng với phương án cũ. */
  readonly name: string | null
  readonly metrics: PlanMetrics | null
  /** Vì sao phương án không có bảng chỉ số (khi `metrics` là `null`). */
  readonly missing?: 'edited' | 'legacy' | 'empty'
}

const isAxle = (key: PlanReferenceKey) => key !== 'centerOfGravity'

/**
 * Bảng chỉ số của các phương án một lần chạy đặt cạnh nhau: mỗi dòng một chỉ số kèm câu cách đọc, mỗi cột một phương án. Giá trị tốt nhất đánh
 * dấu trung tính (in đậm + nhãn xám), không tô xanh / đỏ. Trọng tâm và tải trục nằm ở nhóm "Tham khảo", không có tốt nhất. Dòng không phương
 * án nào có số thì bỏ; phương án không có bảng chỉ số thì cột ghi "—" kèm câu vì sao ở dưới, không bao giờ vẽ 0. Không phương án nào có chỉ số
 * thì chỉ còn các câu đó. `badge`: nhãn cạnh tiêu đề (MOCK RESULT của kho mẫu).
 */
export function PlanMetricsTable({ columns, badge, className }: { columns: readonly PlanMetricsColumn[]; badge?: ReactNode; className?: string }) {
  const t = useT()
  const format = useFormat()
  const titleId = useId()
  const best = useMemo(() => bestPlanMetrics(columns), [columns])
  const text = (column: PlanMetricsColumn, key: PlanMetricKey | PlanReferenceKey) => (column.metrics ? planMetricText(column.metrics, key, t, format) : null)
  const has = (key: PlanMetricKey | PlanReferenceKey) => columns.some((column) => text(column, key) !== null)
  const rows = PLAN_METRIC_KEYS.filter(has)
  const references = PLAN_REFERENCE_KEYS.filter(has)
  const restraint = columns.find((column) => column.metrics?.restraint)?.metrics?.restraint ?? null
  const withoutAxle = columns.filter(({ metrics }) => metrics && metrics.reference.frontAxleKg === null && metrics.reference.rearAxleKg === null)
  const missing = columns.filter((column) => column.metrics === null)

  const row = (key: PlanMetricKey | PlanReferenceKey, hint: string | null, reference: boolean) => (
    <tr key={key} data-metric={key} className="border-t border-line-soft align-top">
      <th scope="row" className="px-4.5 py-2.5 text-left font-normal">
        <span className="block text-body font-medium text-ink-1">{t(`planMetrics.rows.${key}`)}</span>
        {hint ? <span className="mt-0.5 block text-fine text-ink-3">{hint}</span> : null}
      </th>
      {columns.map((column) => {
        const value = text(column, key)
        const isBest = !reference && (best[key as PlanMetricKey]?.has(column.id) ?? false)
        return (
          <td key={column.id} data-plan={column.label} data-best={isBest ? '' : undefined} className="px-3.5 py-2.5 text-right">
            {value === null ? (
              column.metrics && reference && isAxle(key as PlanReferenceKey)
                ? <span className="text-small text-ink-2">{t('planMetrics.axleNotChecked')}</span>
                : <><span aria-hidden className="text-ink-3">—</span><span className="sr-only">{t('planMetrics.noValue')}</span></>
            ) : (
              <span className="inline-flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                <span className={cn('font-mono text-body tabular-nums', isBest ? 'font-semibold text-ink-strong' : 'text-ink-1')}>{value}</span>
                {isBest ? <Badge shape="tag">{t('planMetrics.best')}</Badge> : null}
              </span>
            )}
          </td>
        )
      })}
    </tr>
  )

  return (
    <Card role="region" aria-labelledby={titleId} data-plan-metrics className={cn('flex-none overflow-hidden', className)}>
      <CardHeader>
        <CardTitle as="h2" id={titleId}>{t('planMetrics.title')}</CardTitle>
        {badge}
        {rows.length > 0 && columns.length > 1 ? <CardMeta className="basis-full">{t('planMetrics.bestHint')}</CardMeta> : null}
      </CardHeader>
      {rows.length > 0 ? (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-150 border-collapse">
            <thead>
              <tr className="bg-table-head text-fine text-ink-2">
                <th scope="col" className="w-[34%] px-4.5 py-2.5 text-left font-semibold">{t('planMetrics.metric')}</th>
                {columns.map((column) => (
                  <th key={column.id} scope="col" className="px-3.5 py-2.5 text-right font-semibold">
                    {t('planMetrics.plan', { label: column.label })}
                    {column.name ? <span className="block font-normal text-ink-3">{column.name}</span> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{rows.map((key) => row(key, t(`planMetrics.hints.${key}`), false))}</tbody>
            {references.length > 0 ? (
              <tbody data-reference>
                <tr className="border-t border-border bg-surface">
                  <th scope="colgroup" colSpan={columns.length + 1} className="px-4.5 py-2.5 text-left font-normal">
                    <span className="text-small font-semibold text-ink-strong">{t('planMetrics.reference')}</span>
                    <span className="ml-2 text-fine text-ink-3">{t('planMetrics.referenceNote')}</span>
                  </th>
                </tr>
                {references.map((key) => row(key, key === 'centerOfGravity' ? t('planMetrics.hints.centerOfGravity') : null, true))}
              </tbody>
            ) : null}
          </table>
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5 border-t border-line-soft px-4.5 py-3 text-small text-ink-2 empty:hidden">
        {missing.map((column) => (
          <p key={column.id} data-metrics-missing={column.label}>
            <span className="font-semibold text-ink-1">{t('planMetrics.plan', { label: column.label })}:</span> {t(`planMetrics.none.${column.missing ?? 'legacy'}`)}
          </p>
        ))}
        {withoutAxle.length > 0 ? <p data-axle-not-checked><span className="font-semibold text-ink-1">{t('planMetrics.axleNotChecked')}.</span> {t('planMetrics.axleNotCheckedNote')}</p> : null}
        {restraint ? <RestraintNote restraint={restraint} /> : null}
      </div>
    </Card>
  )
}
