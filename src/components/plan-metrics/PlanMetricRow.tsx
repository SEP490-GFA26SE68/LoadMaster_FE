import { Badge } from '@/components/ui/Badge'
import { useFormat, useT } from '@/lib/i18n'
import { planMetricRatio, planMetricText, type PlanMetricKey, type PlanReferenceKey } from '@/lib/plan-metric-rows'
import { cn } from '@/lib/utils'
import type { PlanMetricsColumn } from './PlanMetricsTable'

/** Dưới 768 px mỗi dòng là một lưới: tên chỉ số một hàng, số của các phương án chia đều hàng dưới — bảng không phải cuộn ngang. */
export const METRIC_ROW_GRID = 'max-md:grid max-md:grid-cols-[repeat(var(--plans),minmax(0,1fr))]'

type Row = { readonly kind: 'metric'; readonly key: PlanMetricKey } | { readonly kind: 'reference'; readonly key: PlanReferenceKey }

/** Một chỉ số của bảng: tên kèm câu cách đọc, rồi số của từng phương án; chỉ số là tỷ lệ có thanh mảnh dưới số. */
export function PlanMetricRow({ row, columns, best }: { row: Row; columns: readonly PlanMetricsColumn[]; best?: ReadonlySet<string> | undefined }) {
  const t = useT()
  const hint = row.kind === 'metric' ? t(`planMetrics.hints.${row.key}`) : row.key === 'centerOfGravity' ? t('planMetrics.hints.centerOfGravity') : null
  return (
    <tr data-metric={row.key} className={cn('border-t border-line-soft align-top', METRIC_ROW_GRID)}>
      <th scope="row" className="px-4.5 py-3 text-left font-normal max-md:col-span-full max-md:pb-1">
        <span className="block text-body font-medium text-ink-1">{t(`planMetrics.rows.${row.key}`)}</span>
        {hint ? <span className="mt-0.5 block text-fine text-pretty text-ink-3">{hint}</span> : null}
      </th>
      {columns.map((column) => <PlanMetricCell key={column.id} row={row} column={column} isBest={best?.has(column.id) ?? false} />)}
    </tr>
  )
}

function PlanMetricCell({ row, column, isBest }: { row: Row; column: PlanMetricsColumn; isBest: boolean }) {
  const t = useT()
  const format = useFormat()
  const { metrics } = column
  const value = metrics === null ? null : planMetricText(metrics, row.key, t, format)
  const ratio = metrics !== null && row.kind === 'metric' ? planMetricRatio(metrics, row.key) : null
  return (
    <td data-plan={column.label} data-best={isBest ? '' : undefined} className="px-4.5 py-3 max-md:pt-0">
      {value === null ? <MissingValue axle={metrics !== null && row.kind === 'reference' && row.key !== 'centerOfGravity'} /> : (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn('font-mono text-body tabular-nums', isBest ? 'font-semibold text-ink-strong' : 'text-ink-1')}>{value}</span>
          {isBest ? <Badge shape="tag">{t('planMetrics.best')}</Badge> : null}
        </span>
      )}
      {ratio === null || value === null ? null : (
        <span aria-hidden className="mt-1.5 block h-1 max-w-40 overflow-hidden rounded-full bg-n-100">
          <span className={cn('block h-full rounded-full', isBest ? 'bg-n-700' : 'bg-n-400')} style={{ width: `${Math.min(100, Math.max(0, ratio))}%` }} />
        </span>
      )}
    </td>
  )
}

function MissingValue({ axle }: { axle: boolean }) {
  const t = useT()
  if (axle) return <span className="text-small text-ink-2">{t('planMetrics.axleNotChecked')}</span>
  return <><span aria-hidden className="text-ink-3">—</span><span className="sr-only">{t('planMetrics.noValue')}</span></>
}
