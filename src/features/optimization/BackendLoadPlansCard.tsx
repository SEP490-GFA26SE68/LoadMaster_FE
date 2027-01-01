import { Box, Columns2 } from 'lucide-react'
import { Link } from 'react-router'
import { FoldMotion } from '@/components/FoldMotion'
import { HistoryToggle } from '@/components/HistoryToggle'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useRecentHistory } from '@/components/useRecentHistory'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { runsOf, type LoadPlanRun } from './load-plan-runs'
import type { LoadPlan } from './load-plans-backend-api'
import { StaleRunTag } from './RunOutcomeTag'
import { useOptimizationJobQuery, useTripLoadPlansQuery } from './useLoadPlansQuery'

/**
 * Thẻ "Các lần tối ưu" ở cột phụ của Chi tiết chuyến bản máy chủ (`GET /api/trips/{id}/load-plans`): mỗi lần chạy một nhóm kèm thời điểm,
 * nhãn "Lỗi thời" khi chuyến đã đổi sau lần chạy và liên kết So sánh; mỗi phương án một dòng tên + mục tiêu, mở được Planner — chỉ số nằm ở
 * thẻ phương án đầu màn, thuật toán ở Thiết lập tối ưu. Chỉ hiện ba lần chạy mới nhất cùng lần có bản đã duyệt, còn lại sau "Xem thêm n lần".
 * `tripId` là mã số của máy chủ, `tripCode` là mã trên URL.
 */
export function BackendLoadPlansCard({ tripId, tripCode }: { tripId: string; tripCode: string }) {
  const t = useT()
  const query = useTripLoadPlansQuery(tripId)
  const runs = runsOf(query.data?.plans ?? [])
  const history = useRecentHistory(runs, (run) => run.plans.some((plan) => plan.approved))
  return (
    <Card>
      <CardHeader><CardTitle as="h2">{t('serverPlans.plans.history')}</CardTitle></CardHeader>
      <div className="flex flex-col gap-4 px-4.5 pt-3.5 pb-4.5">
        {query.isPending ? <Spinner /> : null}
        {query.isError ? <p role="alert" className="text-small text-danger">{dataErrorMessage(query.error, t)}</p> : null}
        {query.isSuccess && runs.length === 0 ? <p className="text-small text-ink-3">{t('serverPlans.plans.empty')}</p> : null}
        {history.shown.length > 0 ? (
          <FoldMotion open={history.expanded} className="flex flex-col gap-4">
            {history.shown.map((run) => <RunSection key={run.jobId ?? run.plans[0]?.id} run={run} tripCode={tripCode} />)}
          </FoldMotion>
        ) : null}
        <HistoryToggle hiddenCount={history.hiddenCount} expanded={history.expanded} onToggle={history.toggle} />
      </div>
    </Card>
  )
}

function RunSection({ run, tripCode }: { run: LoadPlanRun; tripCode: string }) {
  const t = useT()
  const format = useFormat()
  const planned = run.plans.find((plan) => !plan.manuallyEdited)?.createdAt
  // Máy chủ cũ không ghi giờ ở phương án: đọc từ job, chỉ cho những lần đang hiện
  const job = useOptimizationJobQuery(planned ? null : run.jobId)
  const createdAt = planned ?? job.data?.createdAt ?? null
  const at = createdAt === null ? String(run.number) : `${format.time(createdAt)} · ${format.date(createdAt)}`
  const stale = run.plans.some((plan) => plan.stale)
  return (
    <section className="flex flex-col gap-2 border-t border-line-soft pt-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-small font-semibold tabular-nums text-ink-1">{t('serverPlans.plans.run', { at })}</h3>
          {stale ? <StaleRunTag approved={run.plans.some((plan) => plan.approved)} /> : null}
        </div>
        {run.jobId && run.plans.length > 1 ? (
          <Button variant="ghost" size="sm" asChild>
            <Link to={`/chuyen/${encodeURIComponent(tripCode)}/so-sanh?lan-chay=${encodeURIComponent(run.jobId)}`}>
              <Columns2 className="size-4" aria-hidden />{t('serverPlans.plans.compare')}
            </Link>
          </Button>
        ) : null}
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {run.plans.map((plan, index) => <PlanRow key={plan.id} plan={plan} number={index + 1} tripCode={tripCode} stale={stale} />)}
      </ul>
    </section>
  )
}

/** Lần chạy đã lỗi thời (`stale`) thì bản đã duyệt chỉ còn là chữ, số kiện chưa xếp không nhắc nữa: phải chạy lại. */
function PlanRow({ plan, number, tripCode, stale }: { plan: LoadPlan; number: number; tripCode: string; stale: boolean }) {
  const t = useT()
  const name = plan.label ? t('serverPlans.plans.candidate', { label: plan.label })
    : plan.manuallyEdited ? t('serverPlans.plans.manual') : t('serverPlans.plans.unlabeled', { number })
  return (
    <li className="flex items-center gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex flex-wrap items-center gap-2 font-medium text-ink-1">
          {name}
          {plan.approved && !stale ? <Badge shape="tag" tone="cyan" dot>{t('serverPlans.plans.approved')}</Badge> : null}
          {plan.alternative ? <Badge shape="tag">{t('serverPlans.plans.alternative')}</Badge> : null}
        </span>
        {plan.planType ? <span className="text-small text-ink-3">{t(`runs.objectives.${plan.planType}`)}</span> : null}
        {plan.approved && plan.approvedByName ? <span className="text-small text-ink-3">{t('serverPlans.plans.approvedBy', { name: plan.approvedByName })}</span>
          : plan.approved && stale ? <span className="text-small text-ink-3">{t('serverPlans.plans.approved')}</span> : null}
        {plan.unplaced.length > 0 && !stale ? <span className="text-small text-warning">{t('serverPlans.plans.unplaced', { count: plan.unplaced.length })}</span> : null}
      </div>
      <Button variant="ghost" size="icon" asChild>
        <Link
          to={`/chuyen/${encodeURIComponent(tripCode)}/phuong-an?revision=${encodeURIComponent(plan.id)}`}
          aria-label={t('serverPlans.plans.openPlanner')}
          title={t('serverPlans.plans.openPlanner')}
        >
          <Box className="size-4" aria-hidden />
        </Link>
      </Button>
    </li>
  )
}
