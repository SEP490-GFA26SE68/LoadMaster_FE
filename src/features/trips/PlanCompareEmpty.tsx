import { Box, SlidersHorizontal } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import { plannerPath } from '@/lib/planner-path'
import { PlanThumbnail } from '@/components/PlanThumbnail'
import type { RevisionCardModel } from './revision-comparison'
import { useRevisionNames } from './revision-names'
import { RevisionSettings } from './RevisionSettings'
import { RunDetail } from './RunSummaryStrip'

/**
 * Chưa đủ hai bản để so sánh (V2.3 `SoSanhPhuongAnTrong.jpg`, LM-106): trạng thái rỗng có Lumo và hai lối (mở bản đã có, Thiết lập tối ưu —
 * chỉ khi chuyến còn ở pha lập kế hoạch). Có một bản thì dưới đó là mục "Phương án đã lưu" nói bản đó xếp được gì; thiết lập đã chạy trong
 * phần gập.
 */
export function PlanCompareEmpty({ tripId, cards, canRun }: { tripId: string; cards: readonly RevisionCardModel[]; canRun: boolean }) {
  const t = useT()
  const only = cards[0]
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-shell py-6 *:flex-none">
      <Card className="flex flex-col overflow-hidden">
        <EmptyState
          mascot="empty"
          wide
          className="py-10"
          title={t('trips.compare.emptyTitle')}
          description={t('trips.compare.emptyDescription', { count: cards.length })}
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              {only ? (
                <Button variant="secondary" asChild>
                  <Link to={plannerPath({ tripId, jobId: only.jobId, revisionId: only.id })}>
                    <Box strokeWidth={1.5} />{t('trips.compare.openOnly')}
                  </Link>
                </Button>
              ) : null}
              {canRun ? (
                <Button variant="primary" asChild>
                  <Link to={`/chuyen/${tripId}/toi-uu`}><SlidersHorizontal strokeWidth={1.5} />{t('trips.compare.emptyAction')}</Link>
                </Button>
              ) : null}
            </div>
          }
        />
        {cards.length > 0 ? <SavedRevisions cards={cards} /> : null}
      </Card>
      {cards.length > 0 ? <RevisionSettings cards={cards} /> : null}
    </div>
  )
}

function SavedRevisions({ cards }: { cards: readonly RevisionCardModel[] }) {
  const t = useT()
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 border-t border-border bg-surface px-6 pt-5 pb-6">
      <CardTitle as="h2" id={titleId}>{t('trips.compare.savedTitle')}</CardTitle>
      {cards.map((card) => <SavedRevision key={card.id} card={card} />)}
    </section>
  )
}

/** Một bản lưu: ảnh đẳng cự, tên và thời điểm, rồi ba số của kết quả. */
function SavedRevision({ card }: { card: RevisionCardModel }) {
  const t = useT()
  const format = useFormat()
  const { planName, when } = useRevisionNames()
  const total = card.placedCount + card.unplacedCount
  return (
    <article aria-label={planName(card)} className="flex gap-5 rounded-lg border border-border bg-bg p-3.5 max-lg:flex-col">
      <div className="w-70 flex-none overflow-hidden rounded-md max-lg:w-full">
        <PlanThumbnail revisionId={planName(card)} request={card.revision.request} placements={card.revision.result.placements}
          totalCount={total} counted={false} className="h-[150px]" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 py-0.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-h3 font-semibold text-ink-strong">{planName(card)}</span>
          {card.isMockResult ? <Badge shape="tag" tone="mock">MOCK RESULT</Badge> : null}
          {card.stale ? <Badge shape="tag" tone="warning" outlined>{t('trips.compare.status.stale')}</Badge> : null}
          <span className="text-small text-ink-2 tabular-nums">{when(card)}</span>
        </div>
        <dl className="m-0 flex flex-col gap-2">
          <RunDetail name="packed" label={t('planMetrics.rows.packed')}>{format.integer(card.placedCount)} / {format.integer(total)}</RunDetail>
          <RunDetail name="volumeFill" label={t('planMetrics.rows.volumeFill')}>{format.percent(card.volumeUtilizationPercent)}</RunDetail>
          <RunDetail name="weightFill" label={t('planMetrics.rows.weightFill')}>{format.percent(card.payloadUtilizationPercent)}</RunDetail>
        </dl>
      </div>
    </article>
  )
}
