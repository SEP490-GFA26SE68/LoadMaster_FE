import { Box } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import { plannerPath } from '@/lib/planner-path'
import type { CandidateCardModel } from './candidate-comparison'
import { PlanCardHeading } from './PlanCardHeading'
import { PlanThumbnail } from '@/components/PlanThumbnail'

const TEXT_LINK = 'rounded-sm text-small font-medium text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

/**
 * Thẻ một phương án của lần chạy (FE-5b-06, D-77): nhãn A · B · C, tên phương án và câu nói nó ưu tiên gì, MOCK RESULT, mã revision, nhãn
 * thiếu kiện / đã duyệt / lỗi thời, ảnh thu nhỏ SVG dựng từ placement thật và thời gian chạy. Chỉ số của các phương án nằm chung ở bảng
 * dưới các thẻ (`PlanMetricsTable`). Chân thẻ: nút phụ "Mở trong Planner" (màn không có nút primary — chọn phương án nào là việc của người
 * dùng), và liên kết tới bản đã duyệt nếu phương án đã được duyệt.
 */
export function CandidateCard({ tripId, card }: { tripId: string; card: CandidateCardModel }) {
  const t = useT()
  const format = useFormat()
  const approvedId = card.approvedAs.at(-1)

  return (
    <Card role="region" aria-label={t('trips.compare.candidates.card', { label: card.label, objective: t(`runs.objectives.${card.objective}`) })} data-candidate={card.label}
      className="flex min-w-0 flex-col overflow-hidden lg:row-span-4 lg:grid lg:grid-rows-subgrid lg:gap-y-0">
      <div className="px-4.5 pt-4 pb-3.5">
        <PlanCardHeading label={card.label} objective={card.objective}>
          {card.isMockResult ? <Badge shape="tag" tone="mock">MOCK RESULT</Badge> : null}
          <span className="font-mono text-caption font-semibold text-ink-2">{card.id}</span>
          {card.unplacedCount > 0 ? <Badge shape="tag" tone="warning" outlined>{t('planMetrics.unfit.unplaced', { count: card.unplacedCount })}</Badge> : null}
          {approvedId ? <Badge shape="tag" tone="cyan">{t('trips.compare.candidates.approved')}</Badge> : null}
          {card.stale ? <Badge shape="tag" tone="warning" outlined>{t('trips.compare.status.stale')}</Badge> : null}
        </PlanCardHeading>
      </div>
      <PlanThumbnail revisionId={card.id} request={card.revision.request} placements={card.revision.result.placements}
        totalCount={card.placedCount + card.unplacedCount} className="h-44" />

      <dl className="m-0 flex flex-1 items-start justify-between gap-3 px-4.5 py-3 text-small">
        <dt className="text-ink-2">{t('trips.compare.candidates.runtime')}</dt>
        <dd className="m-0 font-mono tabular-nums text-ink-1">{t('trips.compare.milliseconds', { value: format.integer(card.runtimeMs) })}</dd>
      </dl>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border bg-surface px-4.5 py-3.5">
        <Button variant="secondary" asChild>
          <Link to={plannerPath({ tripId, jobId: card.jobId, revisionId: card.id })} aria-label={t('trips.compare.candidates.openLabel', { label: card.label })}>
            <Box strokeWidth={1.5} />{t('trips.compare.candidates.open')}
          </Link>
        </Button>
        {approvedId ? (
          <Link to={plannerPath({ tripId, jobId: card.jobId, revisionId: approvedId })} className={TEXT_LINK}>
            {t('trips.compare.candidates.openApproved', { id: approvedId })}
          </Link>
        ) : null}
      </div>
    </Card>
  )
}
