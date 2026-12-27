import { useMemo } from 'react'
import { Link } from 'react-router'
import { Banner } from '@/components/Banner'
import { EmptyState } from '@/components/EmptyState'
import { PlanMetricsTable, type PlanMetricsColumn } from '@/components/plan-metrics/PlanMetricsTable'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useCan } from '@/features/auth/useCan'
import { useFormat, useT } from '@/lib/i18n'
import { comparePlanMetrics, planLeads } from '@/lib/plan-metric-rows'
import { candidateCards } from './candidate-comparison'
import { CandidateCard } from './CandidateCard'
import { CandidateRunStrip } from './CandidateRunStrip'
import type { RunComparison } from './plan-compare-api'
import { RunDeadlines } from './RunDeadlines'
import { RunPlanGrid } from './RunPlanCard'

/**
 * So sánh các phương án (một tới ba) của một lần chạy (FE-5b-06, D-77; `/chuyen/:tripId/so-sanh?lan-chay=<mã lần chạy>`): dải lần chạy trả
 * lời "xếp được bao nhiêu", mỗi phương án một thẻ cạnh nhau nói nó hơn ở đâu, bảng chỉ số đưa chỗ **khác nhau** lên trước, rồi mức hạn các
 * điểm giao một lần. Màn không có nút primary: mỗi thẻ một nút phụ "Mở trong Planner", việc duyệt ở Planner.
 */
export function CandidateComparison({ tripId, runId, data }: { tripId: string; runId: string; data: RunComparison }) {
  const t = useT()
  const format = useFormat()
  const can = useCan()
  const { trip, run, revisions, eta } = data
  const cards = useMemo(() => (run ? candidateCards(trip, run, revisions) : []), [trip, run, revisions])
  const columns = useMemo(() => cards.map((card): PlanMetricsColumn => (
    { id: card.id, label: card.label, name: t(`runs.objectives.${card.objective}`), metrics: card.metrics, missing: 'empty' }
  )), [cards, t])
  const comparison = useMemo(() => comparePlanMetrics(columns, t, format), [columns, t, format])

  if (!run || cards.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-auto px-shell py-6">
        <Card className="flex flex-none flex-col">
          <EmptyState mascot="notFound" wide className="py-10" title={t('trips.compare.candidates.notFoundTitle')}
            description={t('trips.compare.candidates.notFoundDescription', { run: runId })}
            action={<Button variant="secondary" asChild><Link to={`/chuyen/${tripId}/so-sanh`}>{t('trips.compare.candidates.allRevisions')}</Link></Button>} />
        </Card>
      </div>
    )
  }

  // Chạy lại chỉ khi chuyến còn lập kế hoạch và người xem được chạy tối ưu (D-45, LM-088)
  const canRun = trip.phase === 'planning' && can('optimization.run')
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-shell py-6 *:flex-none">
      {cards.some((card) => card.stale) ? <Banner tone="warning">{t('trips.compare.candidates.stale')}</Banner> : null}
      <CandidateRunStrip tripId={tripId} run={run} cards={cards} runnerName={data.runnerName} canRun={canRun} />
      <RunPlanGrid count={cards.length}>
        {cards.map((card) => <CandidateCard key={card.id} tripId={tripId} card={card} leads={planLeads(columns, comparison, card.id)} />)}
      </RunPlanGrid>
      <PlanMetricsTable columns={columns} badge={cards.some((card) => card.isMockResult) ? <Badge shape="tag" tone="mock">MOCK RESULT</Badge> : undefined} />
      <RunDeadlines trip={trip} eta={eta} />
    </div>
  )
}
