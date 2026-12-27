import { ChevronDown, Columns2 } from 'lucide-react'
import { Link } from 'react-router'
import { HistoryToggle } from '@/components/HistoryToggle'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useRecentHistory } from '@/components/useRecentHistory'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { RUN_FAILURE_CODES } from '@/lib/mock-db'
import { plannerPath } from '@/lib/planner-path'
import type { RunHistoryRow } from './run-history'
import { useRunHistoryQuery } from './useOptimizationRuns'

/** Mã lý do kho lưu dạng chuỗi; mã lạ (backend thêm sau) hiện nguyên văn thay vì câu dịch. */
const knownFailure = (value: string) => RUN_FAILURE_CODES.find((code) => code === value)

/**
 * Lịch sử của Thiết lập tối ưu bản kho mẫu, cùng bố cục với bản máy chủ (`BackendRunHistoryCard`): mỗi lần chạy một dòng — thời điểm,
 * người chạy, các phương án A · B · C (mở Planner), "So sánh" — và nhiều nhất một nhãn (đã duyệt, chờ duyệt). Ba lần mới nhất cùng lần
 * đã có bản duyệt, còn lại sau "Xem thêm n lần". Thuật toán, giới hạn thời gian và seed của các lần đang hiện nằm trong phần gập.
 */
export function RunHistoryCard({ tripId }: { tripId: string }) {
  const t = useT()
  const query = useRunHistoryQuery(tripId)
  const rows = query.data ?? []
  const history = useRecentHistory(rows, (row) => row.approval === 'approved')
  if (query.isSuccess && rows.length === 0) return null
  return (
    <Card role="region" aria-labelledby="run-history-title">
      <CardHeader><CardTitle as="h2" id="run-history-title">{t('runs.title')}</CardTitle></CardHeader>
      <div className="flex flex-col px-4.5 pt-1.5 pb-3.5">
        {query.isPending ? <Spinner /> : null}
        {query.isError ? <p role="alert" className="py-2 text-small text-danger">{dataErrorMessage(query.error, t)}</p> : null}
        <ul data-run-history className="m-0 list-none divide-y divide-line-soft p-0">
          {history.shown.map((row) => <RunRow key={row.id} row={row} tripId={tripId} />)}
        </ul>
        <HistoryToggle hiddenCount={history.hiddenCount} expanded={history.expanded} onToggle={history.toggle} />
        <RunSettings rows={history.shown} />
      </div>
    </Card>
  )
}

function useRunTime(row: RunHistoryRow): string {
  const format = useFormat()
  return `${format.time(row.at)} · ${format.date(row.at)}`
}

function RunRow({ row, tripId }: { row: RunHistoryRow; tripId: string }) {
  const t = useT()
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
      <span className="flex min-w-36 flex-col">
        <span className="text-body font-medium text-ink-1 tabular-nums">{useRunTime(row)}</span>
        {row.runnerName ? <span className="text-small text-ink-3">{row.runnerName}</span> : null}
      </span>
      {row.plans.length === 0 ? null : (
        <span className="flex flex-wrap items-center gap-1.5">
          {row.plans.map((plan) => (
            <Button key={plan.revisionId} variant="secondary" size="sm" className="min-w-9 px-2.5 pointer-coarse:h-14 pointer-coarse:min-w-14" asChild>
              <Link to={plannerPath({ tripId, jobId: plan.jobId, revisionId: plan.revisionId })} aria-label={t('runs.openPlan', { label: plan.label })}>{plan.label}</Link>
            </Button>
          ))}
        </span>
      )}
      <RunOutcome row={row} />
      {row.plans.length > 1 ? (
        <Button variant="ghost" size="sm" className="ml-auto pointer-coarse:h-14" asChild>
          <Link to={`/chuyen/${tripId}/so-sanh?lan-chay=${encodeURIComponent(row.id)}`}>
            <Columns2 className="size-4" aria-hidden />{t('runs.compare')}
          </Link>
        </Button>
      ) : null}
    </li>
  )
}

/** Một nhãn cho mỗi lần chạy: lần hỏng nói lý do bằng chữ, lần có kết quả nói phương án đã duyệt, đang chờ duyệt, hay số kiện chưa xếp. */
function RunOutcome({ row }: { row: RunHistoryRow }) {
  const t = useT()
  const format = useFormat()
  if (row.status === 'FAILED') {
    const known = row.failureCode === undefined ? undefined : knownFailure(row.failureCode)
    return (
      <span className="flex min-w-0 flex-col">
        <span className="text-body font-medium text-danger">{t('runs.status.FAILED')}</span>
        {row.failureCode ? <span className="text-small text-ink-2">{known ? t(`runs.failures.${known}`) : row.failureCode}</span> : null}
      </span>
    )
  }
  const approved = row.plans.filter((plan) => plan.approved).map((plan) => plan.label)
  if (approved.length > 0) return <Badge shape="tag" tone="cyan" dot>{t('runs.approvedPlans', { labels: format.list(approved) })}</Badge>
  const unplaced = Math.min(...row.plans.map((plan) => plan.unplacedCount))
  return (
    <>
      {row.approval === 'pending' ? <Badge shape="tag" tone="warning" dot="ring">{t('runs.approval.pending')}</Badge> : null}
      {unplaced > 0 ? <span className="text-small text-warning">{t('serverPlans.plans.unplaced', { count: unplaced })}</span> : null}
    </>
  )
}

function RunSettings({ rows }: { rows: readonly RunHistoryRow[] }) {
  const t = useT()
  if (rows.length === 0) return null
  return (
    <details className="group mt-1.5 border-t border-line-soft px-3 pt-3">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-sm text-small text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-14 [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden className="size-4 transition-transform duration-(--dur-fast) group-open:rotate-180" strokeWidth={1.75} />
        {t('runs.settings')}
      </summary>
      <ul className="m-0 mt-2 flex list-none flex-col gap-2.5 p-0 text-small text-ink-2">
        {rows.map((row) => <RunSetting key={row.id} row={row} />)}
      </ul>
    </details>
  )
}

/** Seed là mã để chạy lại đúng kết quả, không phải số lượng: in nguyên, không nhóm hàng nghìn. Lần chạy hỏng không lưu thiết lập. */
function RunSetting({ row }: { row: RunHistoryRow }) {
  const t = useT()
  const parts = [
    t(`runs.algorithms.${row.algorithm}`),
    ...(row.timeLimitSeconds === null ? [] : [t('runs.limitSeconds', { count: row.timeLimitSeconds })]),
    ...(row.randomSeed === null ? [] : [t('runs.seed', { seed: String(row.randomSeed) })]),
  ]
  return (
    <li className="flex flex-col gap-0.5">
      <span className="text-ink-3 tabular-nums">{useRunTime(row)}</span>
      <span>{parts.join(' · ')}</span>
      {row.pinnedCount ? <span>{t('runs.pinned', { count: row.pinnedCount })}</span> : null}
    </li>
  )
}
