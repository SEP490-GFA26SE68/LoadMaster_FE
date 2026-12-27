import { Box } from 'lucide-react'
import { Link } from 'react-router'
import { PlanThumbnail } from '@/components/PlanThumbnail'
import { PlanLeads } from '@/components/plan-metrics/PlanLeads'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import type { PlanMetricKey } from '@/lib/plan-metric-rows'
import { plannerPath } from '@/lib/planner-path'
import type { CandidateCardModel } from './candidate-comparison'
import { RunPlanCard } from './RunPlanCard'

const TEXT_LINK = 'self-center rounded-sm text-small font-medium text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

/**
 * Thẻ một phương án của lần chạy (FE-5b-06, D-77): nhãn A · B · C, tên phương án và câu nói nó ưu tiên gì, ảnh thu nhỏ SVG dựng từ placement
 * thật kèm MOCK RESULT, phương án hơn các phương án khác ở đâu. Tối đa một nhãn trạng thái: đã duyệt, không thì số kiện chưa xếp; lỗi thời
 * do banner trên các thẻ nói. Chân thẻ: liên kết tới bản đã duyệt nếu phương án đã được duyệt, rồi nút phụ "Mở trong Planner" ở đáy để nút các
 * thẻ thẳng nhau (màn không có nút primary — chọn phương án nào là việc của người dùng).
 */
export function CandidateCard({ tripId, card, leads }: { tripId: string; card: CandidateCardModel; leads: readonly PlanMetricKey[] | null }) {
  const t = useT()
  const approvedId = card.approvedAs.at(-1)
  return (
    <RunPlanCard
      role="region"
      aria-label={t('trips.compare.candidates.card', { label: card.label, objective: t(`runs.objectives.${card.objective}`) })}
      data-candidate={card.label}
      label={card.label}
      objective={card.objective}
      status={approvedId ? <Badge shape="tag" tone="cyan" dot>{t('trips.compare.candidates.approved')}</Badge>
        : card.unplacedCount > 0 ? <Badge shape="tag" tone="warning" outlined>{t('planMetrics.unfit.unplaced', { count: card.unplacedCount })}</Badge> : null}
      figure={(
        <>
          <PlanThumbnail revisionId={t('trips.compare.candidateTag', { label: card.label })} request={card.revision.request} placements={card.revision.result.placements}
            totalCount={card.placedCount + card.unplacedCount} counted={false} className="h-52" />
          {card.isMockResult ? <Badge shape="tag" tone="mock" className="absolute top-3 left-3 bg-bg">MOCK RESULT</Badge> : null}
        </>
      )}
      action={(
        <>
          {approvedId ? (
            <Link to={plannerPath({ tripId, jobId: card.jobId, revisionId: approvedId })} className={TEXT_LINK}>{t('trips.compare.candidates.openApproved')}</Link>
          ) : null}
          <Button variant="secondary" className="mt-auto" asChild>
            <Link to={plannerPath({ tripId, jobId: card.jobId, revisionId: card.id })} aria-label={t('trips.compare.candidates.openLabel', { label: card.label })}>
              <Box className="size-4" aria-hidden />{t('trips.compare.candidates.open')}
            </Link>
          </Button>
        </>
      )}
    >
      {leads ? <PlanLeads leads={leads} /> : null}
    </RunPlanCard>
  )
}
