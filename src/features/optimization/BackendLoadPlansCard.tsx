import { Box, Columns2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { HistoryToggle } from '@/components/HistoryToggle'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardActions, CardHeader, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useRecentHistory } from '@/components/useRecentHistory'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { runsOf, type LoadPlanRun } from './load-plan-runs'
import type { LoadPlan } from './load-plans-backend-api'
import { planAlgorithmLabel, runAlgorithmLabel } from './server-algorithms'
import { useOptimizationJobQuery, useTripLoadPlansQuery } from './useLoadPlansQuery'

/**
 * Thẻ "Phương án xếp hàng" của chuyến bản máy chủ (`GET /api/trips/{id}/load-plans`): mỗi lần chạy một nhóm, mỗi phương án một dòng —
 * nhãn A · B · C và mục tiêu, thể tích, tải trọng, kiện chưa xếp (chỉ số máy chủ trả), "Đã duyệt", "Mở trong Planner"; nhóm có liên kết
 * So sánh. Chỉ hiện ba lần chạy mới nhất cùng lần có bản đã duyệt, còn lại sau "Xem thêm n lần". Không mang MOCK RESULT. `tripId` là mã số của máy chủ, `tripCode` là mã trên URL. `action` đặt ở đầu thẻ. `showAlgorithms`
 * (chỉ Thiết lập tối ưu — màn được dùng từ vựng thuật toán): mỗi lần chạy ghi thuật toán của gói, mỗi phương án ghi thuật toán đã tạo ra nó.
 * `compact` (cột phụ của Chi tiết chuyến): mỗi phương án một dòng tên + mục tiêu, không lặp chỉ số đã có ở thẻ phương án đầu màn.
 */
export function BackendLoadPlansCard({ tripId, tripCode, action, showAlgorithms = false, compact = false }: {
  tripId: string
  tripCode: string
  action?: ReactNode
  showAlgorithms?: boolean
  compact?: boolean
}) {
  const t = useT()
  const query = useTripLoadPlansQuery(tripId)
  const runs = runsOf(query.data?.plans ?? [])
  const history = useRecentHistory(runs, (run) => run.plans.some((plan) => plan.approved))
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t(compact ? 'serverPlans.plans.history' : 'serverPlans.plans.title')}</CardTitle>
        {action ? <CardActions>{action}</CardActions> : null}
      </CardHeader>
      <div className="flex flex-col gap-4 px-4.5 pt-3.5 pb-4.5">
        {query.isPending ? <Spinner /> : null}
        {query.isError ? <p role="alert" className="text-small text-danger">{dataErrorMessage(query.error, t)}</p> : null}
        {query.isSuccess && runs.length === 0 ? <p className="text-small text-ink-3">{t('serverPlans.plans.empty')}</p> : null}
        {history.shown.map((run) => <RunSection key={run.jobId ?? run.plans[0]?.id} run={run} tripCode={tripCode} showAlgorithms={showAlgorithms} compact={compact} />)}
        <HistoryToggle hiddenCount={history.hiddenCount} expanded={history.expanded} onToggle={history.toggle} />
      </div>
    </Card>
  )
}

function RunSection({ run, tripCode, showAlgorithms, compact }: { run: LoadPlanRun; tripCode: string; showAlgorithms: boolean; compact: boolean }) {
  const t = useT()
  const format = useFormat()
  const planned = run.plans.find((plan) => !plan.manuallyEdited)?.createdAt
  // Máy chủ cũ không ghi giờ ở phương án: đọc từ job, chỉ cho những lần đang hiện
  const job = useOptimizationJobQuery(planned ? null : run.jobId)
  const createdAt = planned ?? job.data?.createdAt ?? null
  const at = createdAt === null ? String(run.number) : `${format.time(createdAt)} · ${format.date(createdAt)}`
  const runAlgorithm = showAlgorithms ? (run.plans.find((plan) => plan.runAlgorithm !== null)?.runAlgorithm ?? null) : null
  return (
    <section className={cn('flex flex-col gap-2', compact ? 'border-t border-line-soft pt-3 first:border-t-0 first:pt-0' : 'rounded-lg border border-border p-3')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col">
          <h3 className="text-small font-semibold tabular-nums text-ink-1">{t('serverPlans.plans.run', { at })}</h3>
          {runAlgorithm === null ? null : (
            <span data-run-algorithm className="text-small text-ink-2">{t('serverPlans.plans.runAlgorithm', { name: runAlgorithmLabel(runAlgorithm, t) })}</span>
          )}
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
        {run.plans.map((plan, index) => <PlanRow key={plan.id} plan={plan} number={index + 1} tripCode={tripCode} showAlgorithm={showAlgorithms} compact={compact} />)}
      </ul>
    </section>
  )
}

function PlanRow({ plan, number, tripCode, showAlgorithm, compact }: {
  plan: LoadPlan
  number: number
  tripCode: string
  showAlgorithm: boolean
  compact: boolean
}) {
  const t = useT()
  const format = useFormat()
  const name = plan.label ? t('serverPlans.plans.candidate', { label: plan.label })
    : plan.manuallyEdited ? t('serverPlans.plans.manual') : t('serverPlans.plans.unlabeled', { number })
  const planner = `/chuyen/${encodeURIComponent(tripCode)}/phuong-an?revision=${encodeURIComponent(plan.id)}`
  const unplaced = plan.unplaced.length > 0 ? <span className="text-small text-warning">{t('serverPlans.plans.unplaced', { count: plan.unplaced.length })}</span> : null
  return (
    <li className={cn('flex items-center gap-x-4 gap-y-2', !compact && 'flex-wrap border-t border-line-soft pt-2 first:border-t-0 first:pt-0')}>
      <div className={cn('flex flex-1 flex-col', compact ? 'min-w-0' : 'min-w-40')}>
        <span className="flex flex-wrap items-center gap-2 font-medium text-ink-1">
          {name}
          {plan.approved ? <Badge shape="tag" tone="cyan" dot>{t('serverPlans.plans.approved')}</Badge> : null}
          {plan.alternative ? <Badge shape="tag">{t('serverPlans.plans.alternative')}</Badge> : null}
        </span>
        {plan.planType ? <span className="text-small text-ink-3">{t(`runs.objectives.${plan.planType}`)}</span> : null}
        {plan.approved && plan.approvedByName ? <span className="text-small text-ink-3">{t('serverPlans.plans.approvedBy', { name: plan.approvedByName })}</span> : null}
        {showAlgorithm && plan.algorithmName ? (
          <span data-plan-algorithm className="text-small text-ink-3">{t('serverPlans.plans.planAlgorithm', { name: planAlgorithmLabel(plan.algorithmName, t) })}</span>
        ) : null}
        {compact ? unplaced : null}
      </div>
      {compact ? null : <dl className="flex flex-wrap gap-x-4 gap-y-1 text-small">
        {plan.volumePercent === null ? null : (
          <div className="flex gap-1"><dt className="text-ink-3">{t('serverPlans.plans.volume')}</dt><dd className="font-mono tabular-nums">{format.percent(plan.volumePercent)}</dd></div>
        )}
        {plan.payloadPercent === null ? null : (
          <div className="flex gap-1"><dt className="text-ink-3">{t('serverPlans.plans.payload')}</dt><dd className="font-mono tabular-nums">{format.percent(plan.payloadPercent)}</dd></div>
        )}
        {unplaced ? <dd>{unplaced}</dd> : null}
      </dl>}
      {compact ? (
        <Button variant="ghost" size="icon" asChild>
          <Link to={planner} aria-label={t('serverPlans.plans.openPlanner')} title={t('serverPlans.plans.openPlanner')}><Box className="size-4" aria-hidden /></Link>
        </Button>
      ) : (
        <Button variant="secondary" size="sm" asChild>
          <Link to={planner}><Box className="size-4" aria-hidden />{t('serverPlans.plans.openPlanner')}</Link>
        </Button>
      )}
    </li>
  )
}
