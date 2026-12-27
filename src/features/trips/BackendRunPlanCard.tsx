import { Box } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'
import { PlanUnfitNotice } from '@/components/plan-metrics/PlanUnfitNotice'
import { ThumbnailFrame } from '@/components/PlanThumbnail'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { VehicleConfig } from '@/domain/models'
import { computationTime } from '@/features/optimization/computation-time'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { planAlgorithmLabel } from '@/features/optimization/server-algorithms'
import { solverConstraintMessage, unplacedConstraintCounts } from '@/features/optimization/solver-constraints'
import { useFormat, useT } from '@/lib/i18n'
import { PlanCardHeading } from './PlanCardHeading'
import { isIncompletePlan, planLabelText } from './run-plan-cards'
import { serverPlanThumbnail } from './server-plan-thumbnail'

/**
 * Thẻ một phương án ở So sánh theo lần chạy bản máy chủ: tên phương án và câu nói nó ưu tiên gì, ảnh cách xếp, lý do khi phương án thiếu
 * kiện, thời gian tính và thuật toán, nút mở Planner. Chỉ số của các phương án nằm chung ở bảng dưới các thẻ (`PlanMetricsTable`). Bốn hàng
 * đặt trên lưới con của hàng thẻ từ `lg` nên các thẻ thẳng nhau; hàng không có gì thì để trống.
 */
export function BackendRunPlanCard({ plan, vehicle, tripParam, codes }: {
  plan: LoadPlan
  vehicle: VehicleConfig | undefined
  tripParam: string
  /** Mã số kiện → mã in trên nhãn. */
  codes: ReadonlyMap<string, string>
}) {
  const t = useT()
  const label = planLabelText(plan)
  return (
    <Card data-plan-card={plan.id} className="flex min-w-0 flex-col gap-3 p-5 lg:row-span-4 lg:grid lg:grid-rows-subgrid">
      <PlanCardHeading label={label} objective={plan.planType}>
        {plan.approved ? <Badge shape="tag" tone="cyan" dot>{t('serverPlans.plans.approved')}</Badge> : null}
        {isIncompletePlan(plan) ? <Badge shape="tag" tone="warning" outlined>{t('planMetrics.unfit.unplaced', { count: plan.unplaced.length })}</Badge> : null}
        {plan.alternative ? <Badge shape="tag">{t('serverPlans.plans.alternative')}</Badge> : null}
        {plan.alternative ? <p className="w-full text-small text-pretty text-ink-3">{t('serverPlans.plans.alternativeHint')}</p> : null}
      </PlanCardHeading>
      <PlanFigure plan={plan} vehicle={vehicle} label={label} />
      <div className="flex flex-col gap-3">
        <PlanFacts plan={plan} />
        {plan.unfit ? <PlanUnfitNotice unfit={plan.unfit} unplacedCount={plan.unplaced.length} codes={codes} /> : <UnplacedReasons plan={plan} />}
      </div>
      <Button variant="secondary" className="mt-auto" asChild>
        <Link to={`/chuyen/${encodeURIComponent(tripParam)}/phuong-an?revision=${encodeURIComponent(plan.id)}`} aria-label={t('trips.compare.candidates.openLabel', { label })}>
          <Box className="size-4" aria-hidden />{t('serverPlans.plans.openPlanner')}
        </Link>
      </Button>
    </Card>
  )
}

/** Ảnh cách xếp từ chỗ xếp thật của máy chủ; không dựng được thì hàng để trống. */
function PlanFigure({ plan, vehicle, label }: { plan: LoadPlan; vehicle: VehicleConfig | undefined; label: string }) {
  const t = useT()
  const format = useFormat()
  const thumbnail = useMemo(() => serverPlanThumbnail(plan, vehicle), [plan, vehicle])
  if (thumbnail === null) return <div />
  const total = plan.placements.length + plan.unplaced.length
  return (
    <ThumbnailFrame
      thumbnail={thumbnail}
      totalCount={total}
      className="h-[176px] overflow-hidden rounded-md"
      label={t('serverRun.compare.thumbnail', { label, placed: format.integer(plan.placements.length), total: format.integer(total) })}
    />
  )
}

/** Thời gian tính và thuật toán của phương án, khi máy chủ có trả. */
function PlanFacts({ plan }: { plan: LoadPlan }) {
  const t = useT()
  const format = useFormat()
  if (plan.computationMs === null && plan.algorithmName === null) return null
  return (
    <dl className="m-0 flex flex-col">
      {plan.computationMs === null ? null : <Metric label={t('serverPlans.compare.metrics.computation')}>{computationTime(plan.computationMs, t, format)}</Metric>}
      {plan.algorithmName === null ? null : <Metric label={t('serverPlans.compare.metrics.planAlgorithm')} text last>{planAlgorithmLabel(plan.algorithmName, t)}</Metric>}
    </dl>
  )
}

/** Phương án thiếu kiện mà máy chủ không nói lý do chung (`unfit` — phương án cũ): tóm tắt mã ràng buộc đã chặn từng kiện. */
function UnplacedReasons({ plan }: { plan: LoadPlan }) {
  const t = useT()
  const format = useFormat()
  const rows = unplacedConstraintCounts(plan.unplaced)
  if (plan.unplaced.length === 0 || rows.length === 0) return null
  const leftover = (plan.volumePercent !== null && plan.volumePercent < 85)
    || (plan.payloadPercent !== null && plan.payloadPercent < 85)
  return (
    <div data-unplaced-reasons className="flex flex-col gap-1.5 rounded-md bg-tint-slate px-3 py-2.5 text-small text-ink-1">
      <p className="font-medium text-ink-strong">{t('serverPlans.compare.unplacedReasons.heading')}</p>
      <p>
        {leftover
          ? t('serverPlans.compare.unplacedReasons.leftover', {
              count: format.integer(plan.unplaced.length),
              volume: plan.volumePercent === null ? '—' : format.percent(plan.volumePercent),
              payload: plan.payloadPercent === null ? '—' : format.percent(plan.payloadPercent),
            })
          : t('serverPlans.compare.unplacedReasons.blocked', { count: format.integer(plan.unplaced.length) })}
      </p>
      <ul className="m-0 flex list-disc flex-col gap-1 pl-4">
        {rows.map(({ code, count }) => (
          <li key={code}>
            {t('serverPlans.compare.unplacedReasons.row', {
              count: format.integer(count),
              reason: code === 'UNKNOWN' ? t('serverPlans.compare.unplacedReasons.unknown') : solverConstraintMessage(code, t),
            })}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Một dòng tên – giá trị. `text`: giá trị là chữ (tên thuật toán) — không mono, căn phải, xuống dòng được. `last`: không kẻ dưới. */
export function Metric({ label, text = false, last = false, children }: { label: string; text?: boolean; last?: boolean; children: ReactNode }) {
  return (
    <div className={last ? 'flex items-center justify-between gap-3 py-2 text-small' : 'flex items-center justify-between gap-3 border-b border-line-soft py-2 text-small'}>
      <dt className="shrink-0 text-ink-2">{label}</dt>
      <dd className={text ? 'text-right text-ink-1' : 'font-mono tabular-nums text-ink-1'}>{children}</dd>
    </div>
  )
}
