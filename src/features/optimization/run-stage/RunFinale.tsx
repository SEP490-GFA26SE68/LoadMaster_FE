import { memo } from 'react'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { FinaleTruck } from './FinaleTruck'
import { CARD_STAGGER_MS, cardBuild, finaleCards, type FinaleCard } from './run-finale'
import { RUN_BODY_HEIGHT } from './run-layout'
import './run-stage.css'

const COLUMNS = ['', '', 'md:grid-cols-2', 'md:grid-cols-3']

/**
 * Cảnh kết của hộp chạy: một tới ba phương án đã lưu dựng lần lượt từ chỗ xếp thật, kèm số kiện và tỷ lệ lấp đầy của chính phương án.
 * Thẻ nền tối như sân khấu lúc đang chạy. Chuyển động là CSS, không vẽ lại React; nơi gọi chỉ dựng cảnh khi chuyển động được phép
 * (`useFinaleMotion`). Cùng chiều cao với nội dung lúc đang chạy nên hộp không nhảy.
 */
export const RunFinale = memo(function RunFinale({ cards }: { cards: readonly FinaleCard[] }) {
  const t = useT()
  const format = useFormat()
  const shown = finaleCards(cards)
  return (
    <ol data-run-finale className={cn('m-0 grid list-none gap-3 p-0', RUN_BODY_HEIGHT, COLUMNS[shown.length])}>
      {shown.map((card, index) => {
        const label = card.label ?? `#${card.key}`
        const placed = format.integer(card.placed)
        const total = format.integer(card.total)
        // Dưới 768 px: hình bên trái, chữ bên phải; từ 768 px: tên, hình, rồi số
        const text = card.thumbnail === null ? '' : 'col-start-2'
        return (
          <li
            key={card.key}
            className={cn(
              'run-fade grid min-w-0 content-center overflow-hidden rounded-lg bg-canvas-1 text-glass-dark-text md:flex md:flex-col md:justify-between',
              card.thumbnail === null ? '' : 'grid-cols-[2fr_3fr]',
            )}
            style={{ animationDelay: `${index * CARD_STAGGER_MS}ms` }}
          >
            <p className={cn('m-0 flex items-center gap-2 px-4 pt-3 text-body font-semibold pointer-coarse:text-body-lg', text)}>
              <span className="inline-flex h-6 min-w-6 flex-none items-center justify-center rounded-sm border border-glass-dark-border px-1 text-small">{label}</span>
              {card.objective === null ? null : <span className="min-w-0">{t(`runs.objectives.${card.objective}`)}</span>}
            </p>
            {/* Từ 1.024 px hình chỉ lấp phần còn trống của thẻ: để hình tự tính cao theo bề rộng thì một, hai thẻ đẩy hộp cao thêm */}
            {card.thumbnail === null ? null : (
              <FinaleTruck
                thumbnail={card.thumbnail}
                label={t('serverRun.compare.thumbnail', { label, placed, total })}
                {...cardBuild(index)}
                className="col-start-1 row-span-2 row-start-1 h-28 w-full self-center md:h-44 md:self-auto lg:h-0 lg:grow lg:[@media(max-height:719px)]:h-44"
              />
            )}
            <p className={cn('m-0 px-4 pb-3', text)}>
              <span className="block font-display text-[22px] leading-7 font-bold tabular-nums font-stretch-112%">{t('serverRun.live.placedValue', { placed, total })}</span>
              {card.volumePercent === null ? null : (
                <span className="text-small text-glass-dark-muted pointer-coarse:text-body-lg">{t('serverRun.finale.volume', { value: format.percent(card.volumePercent) })}</span>
              )}
            </p>
          </li>
        )
      })}
    </ol>
  )
})
