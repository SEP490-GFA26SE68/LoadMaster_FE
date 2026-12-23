import { memo } from 'react'
import { ThumbnailFrame } from '@/components/PlanThumbnail'
import { Badge } from '@/components/ui/Badge'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { CARD_STAGGER_MS, cardBuild, finaleCards, type FinaleCard } from './run-finale'
import './run-stage.css'

const COLUMNS = ['', '', 'md:grid-cols-2', 'md:grid-cols-3']

/**
 * Cảnh kết của hộp chạy: một tới ba phương án đã lưu dựng lần lượt từ chỗ xếp thật — kiện rơi vào chỗ theo thứ tự xếp —, kèm số kiện và
 * tỷ lệ lấp đầy của chính phương án. Chuyển động là CSS, không vẽ lại React; nơi gọi chỉ dựng cảnh khi chuyển động được phép
 * (`useFinaleMotion`). Cùng chiều cao với nội dung lúc đang chạy nên hộp không nhảy.
 */
export const RunFinale = memo(function RunFinale({ cards }: { cards: readonly FinaleCard[] }) {
  const t = useT()
  const format = useFormat()
  const shown = finaleCards(cards)
  return (
    <ol data-run-finale className={cn('m-0 grid list-none gap-3 p-0 lg:min-h-[28.5rem] lg:[@media(max-height:719px)]:min-h-0', COLUMNS[shown.length])}>
      {shown.map((card, index) => {
        const label = card.label ?? `#${card.key}`
        const placed = format.integer(card.placed)
        const total = format.integer(card.total)
        return (
          <li key={card.key} className="run-fade flex min-w-0 overflow-hidden rounded-lg border border-border bg-bg md:flex-col" style={{ animationDelay: `${index * CARD_STAGGER_MS}ms` }}>
            {card.thumbnail === null ? null : (
              <ThumbnailFrame
                thumbnail={card.thumbnail}
                label={t('serverRun.compare.thumbnail', { label, placed, total })}
                totalCount={card.total}
                overlays={false}
                build={{ ...cardBuild(index), className: 'run-finale-drop' }}
                className="h-26 w-2/5 md:h-44 md:w-auto lg:min-h-56 lg:flex-1"
              />
            )}
            <div className="flex min-w-0 flex-col justify-center gap-1 px-4 py-3">
              <p className="flex items-center gap-2 text-body font-semibold text-ink-strong pointer-coarse:text-body-lg">
                <Badge shape="tag">{label}</Badge>
                {card.objective === null ? null : <span className="min-w-0">{t(`runs.objectives.${card.objective}`)}</span>}
              </p>
              <p className="text-body text-ink-1 tabular-nums pointer-coarse:text-body-lg">{t('serverRun.live.placedValue', { placed, total })}</p>
              {card.volumePercent === null ? null : (
                <p className="text-small text-ink-2 tabular-nums pointer-coarse:text-body-lg">{t('serverRun.finale.volume', { value: format.percent(card.volumePercent) })}</p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
})
