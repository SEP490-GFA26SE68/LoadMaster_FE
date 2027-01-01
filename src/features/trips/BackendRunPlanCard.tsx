import { Box } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { PlanLeads } from '@/components/plan-metrics/PlanLeads'
import { PlanUnfitNotice } from '@/components/plan-metrics/PlanUnfitNotice'
import { ThumbnailFrame } from '@/components/PlanThumbnail'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type { VehicleConfig } from '@/domain/models'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { solverConstraintMessage, unplacedConstraintCounts } from '@/features/optimization/solver-constraints'
import { useFormat, useT } from '@/lib/i18n'
import type { PlanMetricKey } from '@/lib/plan-metric-rows'
import { RunPlanCard } from './RunPlanCard'
import { isIncompletePlan, planLabelText } from './run-plan-cards'
import { serverPlanThumbnail } from './server-plan-thumbnail'

/**
 * Thẻ một phương án ở So sánh theo lần chạy bản máy chủ: tên phương án và câu nói nó ưu tiên gì, ảnh cách xếp, phương án hơn ở đâu — hoặc vì
 * sao thiếu kiện —, nút mở Planner. Thuật toán và thời gian tính nằm ở "Chi tiết lần chạy" (`BackendRunStrip`).
 */
export function BackendRunPlanCard({ plan, vehicle, tripParam, codes, leads }: {
  plan: LoadPlan
  vehicle: VehicleConfig | undefined
  tripParam: string
  /** Mã số kiện → mã in trên nhãn. */
  codes: ReadonlyMap<string, string>
  /** Chỗ phương án hơn các phương án khác (`planLeads`); `null` khi không có gì để nói. */
  leads: readonly PlanMetricKey[] | null
}) {
  const t = useT()
  const label = planLabelText(plan)
  const explained = plan.unfit !== null || unplacedConstraintCounts(plan.unplaced).length > 0
  return (
    <RunPlanCard
      data-plan-card={plan.id}
      label={label}
      objective={plan.planType}
      status={plan.approved ? <Badge shape="tag" tone="cyan" dot>{t('serverPlans.plans.approved')}</Badge>
        : isIncompletePlan(plan) && !explained ? <Badge shape="tag" tone="warning" outlined>{t('planMetrics.unfit.unplaced', { count: plan.unplaced.length })}</Badge> : null}
      figure={<PlanFigure plan={plan} vehicle={vehicle} label={label} />}
      action={(
        <Button variant="secondary" asChild>
          <Link to={`/chuyen/${encodeURIComponent(tripParam)}/phuong-an?revision=${encodeURIComponent(plan.id)}`} aria-label={t('trips.compare.candidates.openLabel', { label })}>
            <Box className="size-4" aria-hidden />{t('serverPlans.plans.openPlanner')}
          </Link>
        </Button>
      )}
    >
      {leads ? <PlanLeads leads={leads} /> : null}
      {plan.alternative ? (
        <div className="text-small text-pretty text-ink-2">
          <p className="font-medium text-ink-1">{t('serverPlans.plans.alternative')}</p>
          <p>{t('serverPlans.plans.alternativeHint')}</p>
        </div>
      ) : null}
      {plan.unfit ? <PlanUnfitNotice unfit={plan.unfit} unplacedCount={plan.unplaced.length} codes={codes} /> : <UnplacedReasons plan={plan} />}
    </RunPlanCard>
  )
}

/** Ảnh cách xếp từ chỗ xếp thật của máy chủ; không dựng được thì hàng để trống. */
function PlanFigure({ plan, vehicle, label }: { plan: LoadPlan; vehicle: VehicleConfig | undefined; label: string }) {
  const t = useT()
  const format = useFormat()
  const thumbnail = useMemo(() => serverPlanThumbnail(plan, vehicle), [plan, vehicle])
  if (thumbnail === null) return null
  const total = plan.placements.length + plan.unplaced.length
  return (
    <ThumbnailFrame
      thumbnail={thumbnail}
      totalCount={total}
      counted={false}
      className="h-52"
      label={t('serverRun.compare.thumbnail', { label, placed: format.integer(plan.placements.length), total: format.integer(total) })}
    />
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
