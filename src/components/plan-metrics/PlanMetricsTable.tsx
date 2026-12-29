import { useId, useMemo, useState, type CSSProperties } from 'react'
import { FoldMotion } from '@/components/FoldMotion'
import { FoldToggle } from '@/components/FoldToggle'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import type { PlanMetrics } from '@/domain/plan-metrics'
import { useFormat, useT } from '@/lib/i18n'
import { comparePlanMetrics, PLAN_REFERENCE_KEYS, planMetricText } from '@/lib/plan-metric-rows'
import { cn } from '@/lib/utils'
import { METRIC_ROW_GRID, PlanMetricRow } from './PlanMetricRow'
import { RestraintNote } from './RestraintNote'

export type PlanMetricsColumn = {
  readonly id: string
  /** Nhãn A · B · C của phương án trong lần chạy. */
  readonly label: string
  /** Tên cột khi `label` không phải chữ cái (màn mọi phương án đã lưu); vắng thì là "Phương án {label}". */
  readonly heading?: string
  /** Tên phương án ("Gọn nhất"); vắng với phương án cũ. */
  readonly name: string | null
  readonly metrics: PlanMetrics | null
  /** Vì sao phương án không có bảng chỉ số (khi `metrics` là `null`). */
  readonly missing?: 'edited' | 'legacy' | 'empty'
  /** Kết quả của mock (Spec: luôn mang MOCK RESULT). */
  readonly mock?: boolean
}

/**
 * Bảng chỉ số của các phương án một lần chạy đặt cạnh nhau. Bảng trả lời "các phương án khác nhau ở đâu": chỉ số đọc ra khác nhau hiện ngay, chỉ
 * số bằng nhau và nhóm "Tham khảo" (trọng tâm, tải trục — không có tốt nhất) gập lại sau một dòng nói trong đó có gì. Giá trị tốt nhất đánh
 * dấu trung tính (in đậm + nhãn xám), không tô xanh / đỏ. Dòng không phương án nào có số thì bỏ; phương án không có bảng chỉ số thì cột ghi "—"
 * kèm câu vì sao ở dưới, không bao giờ vẽ 0. Phương án xếp ít kiện hơn chỉ được chấm ở chỉ số lượng hàng, một câu dưới bảng nói vậy. MOCK RESULT ghi một lần cạnh tiêu đề khi **mọi** cột là kết quả mock, lẫn lộn thì ghi ở từng cột.
 */
export function PlanMetricsTable({ columns, className }: { columns: readonly PlanMetricsColumn[]; className?: string }) {
  const t = useT()
  const format = useFormat()
  const id = useId()
  const [open, setOpen] = useState({ same: false, reference: false, how: false })
  const toggle = (part: keyof typeof open) => () => setOpen((value) => ({ ...value, [part]: !value[part] }))
  const { different, same, best, uneven } = useMemo(() => comparePlanMetrics(columns, t, format), [columns, t, format])
  const references = PLAN_REFERENCE_KEYS.filter((key) => columns.some(({ metrics }) => metrics !== null && planMetricText(metrics, key, t, format) !== null))
  const withoutAxle = columns.some(({ metrics }) => metrics && metrics.reference.frontAxleKg === null && metrics.reference.rearAxleKg === null)
  const restraint = columns.find((column) => column.metrics?.restraint)?.metrics?.restraint ?? null
  const allMock = columns.length > 0 && columns.every((column) => column.mock)
  const missing = columns.filter((column) => column.metrics === null)
  const heading = (column: PlanMetricsColumn) => column.heading ?? t('planMetrics.plan', { label: column.label })
  const foldRow = (part: 'same' | 'reference', label: string) => (
    <tbody className="max-md:block">
      <tr className="border-t border-border bg-surface max-md:block">
        <th scope="colgroup" colSpan={columns.length + 1} className="px-4.5 py-1.5 text-left font-normal max-md:block">
          <FoldToggle open={open[part]} onToggle={toggle(part)} controls={`${id}-${part}`}>{label}</FoldToggle>
        </th>
      </tr>
    </tbody>
  )

  return (
    <Card role="region" aria-labelledby={`${id}-title`} data-plan-metrics className={cn('flex-none overflow-hidden', className)}>
      <CardHeader>
        <CardTitle as="h2" id={`${id}-title`}>{t('planMetrics.title')}</CardTitle>
        {allMock ? <Badge shape="tag" tone="mock">MOCK RESULT</Badge> : null}
      </CardHeader>
      {different.length + same.length > 0 ? (
        <FoldMotion open={`${open.same} ${open.reference}`}>
        <div className="relative overflow-x-auto">
        <table className={cn('w-full table-fixed border-collapse max-md:block', columns.length > 3 && 'max-md:min-w-[calc(var(--plans)*7rem)]', columns.length > 5 && 'md:min-w-[calc(16rem+var(--plans)*9rem)]')}
          style={{ '--plans': columns.length } as CSSProperties}>
          <thead className="max-md:block">
            <tr className={cn('bg-table-head text-small text-ink-2', METRIC_ROW_GRID)}>
              <th scope="col" className="px-4.5 py-2.5 text-left font-semibold max-md:sr-only md:w-[34%]">{t('planMetrics.metric')}</th>
              {columns.map((column) => (
                <th key={column.id} scope="col" className="px-4.5 py-2.5 text-left align-top font-semibold text-ink-1">
                  {heading(column)}
                  {column.name ? <span className="block font-normal text-ink-3">{column.name}</span> : null}
                  {column.mock && !allMock ? <Badge shape="tag" tone="mock" className="mt-1">MOCK RESULT</Badge> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-md:block">
            {different.map((key) => <PlanMetricRow key={key} row={{ kind: 'metric', key }} columns={columns} best={best[key]} />)}
            {different.length === 0 ? (
              <tr className="border-t border-line-soft"><td colSpan={columns.length + 1} className="px-4.5 py-3 text-body text-ink-1">{t('planMetrics.allSame')}</td></tr>
            ) : null}
          </tbody>
          {same.length > 0 ? (
            <>
              {foldRow('same', t('planMetrics.same', { count: same.length }))}
              <tbody id={`${id}-same`} hidden={!open.same} data-same className="max-md:block">
                {same.map((key) => <PlanMetricRow key={key} row={{ kind: 'metric', key }} columns={columns} />)}
              </tbody>
            </>
          ) : null}
          {references.length > 0 ? (
            <>
              {foldRow('reference', t('planMetrics.referenceToggle'))}
              <tbody id={`${id}-reference`} hidden={!open.reference} data-reference className="max-md:block">
                <tr className="max-md:block">
                  <td colSpan={columns.length + 1} className="px-4.5 pt-1 pb-3 text-small text-pretty text-ink-2 max-md:block">{t('planMetrics.referenceNote')}</td>
                </tr>
                {references.map((key) => <PlanMetricRow key={key} row={{ kind: 'reference', key }} columns={columns} />)}
              </tbody>
            </>
          ) : null}
        </table>
        </div>
        </FoldMotion>
      ) : null}
      <div className="flex flex-col gap-1.5 border-t border-line-soft px-4.5 py-3 text-small text-ink-2 empty:hidden">
        {missing.map((column) => (
          <p key={column.id} data-metrics-missing={column.label}>
            <span className="font-semibold text-ink-1">{heading(column)}:</span> {t(`planMetrics.none.${column.missing ?? 'legacy'}`)}
          </p>
        ))}
        {uneven ? <p data-uneven>{t('planMetrics.uneven')}</p> : null}
        {withoutAxle ? <p data-axle-not-checked><span className="font-semibold text-ink-1">{t('planMetrics.axleNotChecked')}.</span> {t('planMetrics.axleNotCheckedNote')}</p> : null}
        {restraint ? (
          <div>
            <FoldToggle open={open.how} onToggle={toggle('how')} controls={`${id}-how`}>{t('common.howComputed.toggle')}</FoldToggle>
            <FoldMotion open={open.how}>
              <div id={`${id}-how`} hidden={!open.how} className="pt-1 pb-1.5"><RestraintNote restraint={restraint} /></div>
            </FoldMotion>
          </div>
        ) : null}
      </div>
    </Card>
  )
}
