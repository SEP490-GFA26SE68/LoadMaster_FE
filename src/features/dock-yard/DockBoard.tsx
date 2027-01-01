import { useRunDateText } from '@/features/trips/trip-form-dates'
import { useFormat, useT } from '@/lib/i18n'
import type { NextStep } from './dock-next-step'
import { bayGroups } from './dock-model'
import type { DockBay } from './dock-types'
import { DockRow } from './DockRow'

/**
 * Bản chữ của sân: bảng xuất bến theo giờ, chia theo chỗ xe đang đứng. Là bản cho trình đọc màn hình và điện thoại, và là toàn bộ màn khi
 * không có hình — nên đủ mọi điều cảnh nói, và dùng được một mình.
 */
export function DockBoard({ day, bays, summary, readAt, stepOf, hrefOf }: {
  day: string
  bays: readonly DockBay[]
  summary: string
  readAt: number
  stepOf: (bay: DockBay) => NextStep
  hrefOf: (code: string) => string
}) {
  const t = useT()
  const format = useFormat()
  const { withDay } = useRunDateText()
  const groups = bayGroups(bays)
  const order = new Map(groups.flatMap((group) => group.bays).map((bay, index) => [bay.code, index]))
  return (
    <div data-dock-origin="board">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pb-4">
        <h2 className="font-display text-h2 font-[650] text-sky-text">{withDay(day, { relative: true })}</h2>
        <p className="text-small text-sky-text-3 max-lg:text-body">{t('dockYard.updatedAt', { time: format.time(new Date(readAt)) })}</p>
        <p className="w-full text-body-lg text-sky-text-2 md:hidden">{summary}</p>
      </header>
      {groups.map((group) => (
        <section key={group.place} aria-labelledby={`dock-group-${group.place}`} className="mb-8 last:mb-0">
          <h3 id={`dock-group-${group.place}`} className="flex items-baseline gap-2.5 pb-3 font-display text-h3 font-[650] text-cyan-200">
            {t(`dockYard.groups.${group.place}`)}
            <span className="tabular-nums text-sky-text-3">{format.integer(group.bays.length)}</span>
          </h3>
          <ol className="border-b border-border-dark">
            {group.bays.map((bay) => <DockRow key={bay.code} bay={bay} step={stepOf(bay)} href={hrefOf(bay.code)} order={order.get(bay.code) ?? 0} />)}
          </ol>
        </section>
      ))}
    </div>
  )
}
