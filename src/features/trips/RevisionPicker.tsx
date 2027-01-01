import { useId, type ReactNode } from 'react'
import { PlanThumbnail } from '@/components/PlanThumbnail'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader, CardMeta, CardTitle } from '@/components/ui/Card'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { RevisionCardModel } from './revision-comparison'
import { useRevisionNames } from './revision-names'

/**
 * Thẻ chọn một phương án đã lưu của chuyến để mở trong 3D: mỗi bản một ô có ảnh, tên phương án và thời điểm. Tối đa một nhãn mỗi ô — lỗi
 * thời, không thì đã duyệt. MOCK RESULT ghi một lần ở đầu thẻ khi mọi bản là kết quả mock, lẫn lộn thì ghi ở từng ô. `footer` là thanh hành động dính đáy vùng cuộn, nên thẻ không `overflow-hidden`.
 */
export function RevisionPicker({ cards, selectedId, onSelect, footer }: {
  cards: readonly RevisionCardModel[]
  selectedId: string | undefined
  onSelect: (id: string) => void
  footer: ReactNode
}) {
  const t = useT()
  const titleId = useId()
  const allMock = cards.every((card) => card.isMockResult)
  return (
    <Card role="region" aria-labelledby={titleId}>
      <CardHeader>
        <CardTitle as="h2" id={titleId}>{t('trips.compare.savedTitle')}</CardTitle>
        {allMock ? <Badge shape="tag" tone="mock">MOCK RESULT</Badge> : null}
        <CardMeta>{t('trips.compare.pickHint')}</CardMeta>
      </CardHeader>
      <div className="grid gap-3 px-5 py-4 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
        {cards.map((card) => <RevisionOption key={card.id} card={card} selected={card.id === selectedId} tagMock={card.isMockResult && !allMock} onSelect={onSelect} />)}
      </div>
      {footer}
    </Card>
  )
}

function RevisionOption({ card, selected, tagMock, onSelect }: { card: RevisionCardModel; selected: boolean; tagMock: boolean; onSelect: (id: string) => void }) {
  const t = useT()
  const { planName, when, pickName } = useRevisionNames()
  return (
    <label
      data-revision={card.id}
      className={cn(
        'flex min-w-0 cursor-pointer gap-3 rounded-lg border p-2.5 transition-colors duration-(--dur-fast) ease-standard sm:flex-col',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
        selected ? 'border-primary bg-primary-bg shadow-[inset_0_0_0_1px_var(--primary)]' : 'border-border bg-bg hover:border-cyan-300',
      )}
    >
      <div className="w-28 flex-none self-start overflow-hidden rounded-md sm:w-full">
        <PlanThumbnail revisionId={planName(card)} request={card.revision.request} placements={card.revision.result.placements}
          totalCount={card.placedCount + card.unplacedCount} overlays={false} className="h-24 sm:h-36" />
      </div>
      <span className="flex min-w-0 flex-1 items-start gap-2.5">
        <input
          type="radio"
          name="compare-revision"
          aria-label={pickName(card)}
          checked={selected}
          onChange={() => onSelect(card.id)}
          className="mt-0.75 size-4.5 flex-none cursor-pointer appearance-none rounded-full border-[1.5px] border-n-500 bg-bg transition-[border] duration-(--dur-fast) outline-none checked:border-[5.5px] checked:border-primary"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className="text-h3 font-semibold text-ink-strong">{planName(card)}</span>
            {card.stale ? <Badge shape="tag" tone="warning" outlined>{t('trips.compare.status.stale')}</Badge>
              : card.approved ? <Badge shape="tag" tone="cyan" dot>{t('trips.compare.status.approved')}</Badge> : null}
          </span>
          {card.objective ? <span className="text-small text-ink-1">{t(`runs.objectives.${card.objective}`)}</span> : null}
          <span className="text-small text-ink-2 tabular-nums">{when(card)}</span>
          {tagMock ? <Badge shape="tag" tone="mock" className="self-start">MOCK RESULT</Badge> : null}
        </span>
      </span>
    </label>
  )
}
