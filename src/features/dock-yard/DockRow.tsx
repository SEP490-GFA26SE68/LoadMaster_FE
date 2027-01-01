import { ArrowRight, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge, TripSubStatusTag } from '@/components/StatusBadge'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { VehicleName } from '@/components/VehicleName'
import { dateOnly } from '@/features/trips/trip-dates'
import { useFormat, useT } from '@/lib/i18n'
import type { NextStep } from './dock-next-step'
import { attentionText, bayProgress, sizeText, stopName, unsaidAttention } from './dock-text'
import type { DockBay } from './dock-types'
import { DARK_RAIL } from './dark-rail'
import { DockLamp } from './DockLamp'
import { FROM_YARD } from './useDockYardUrl'

/** Các dòng hiện lần lượt khi bảng mở ra; dòng xa không phải chờ lâu hơn nửa giây. */
const STAGGER_MS = 50
const MAX_STAGGER = 9

/**
 * Một cửa trong bản chữ. Cả dòng bấm được nhờ liên kết của tên chuyến phủ lên dòng; liên kết việc tiếp theo nằm trên lớp phủ đó, nên một
 * dòng có đúng hai chỗ dừng khi đi bằng phím Tab.
 */
export function DockRow({ bay, step, href, order }: { bay: DockBay; step: NextStep; href: string; /** Thứ tự hiện ra lúc mở bảng. */ order: number }) {
  const t = useT()
  const format = useFormat()
  const attention = unsaidAttention(bay)
  const progress = bayProgress(bay, t, format)
  const next = bay.road?.next ?? null
  const time = bay.departureAt === null ? null : format.time(new Date(bay.departureAt))

  return (
    <li
      style={{ animationDelay: `${Math.min(order, MAX_STAGGER) * STAGGER_MS}ms` }}
      className="group relative grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-4 gap-y-3 border-t border-border-dark py-5 transition-colors duration-(--dur-fast) hover:bg-sky-glass sm:grid-cols-[6.5rem_minmax(0,1fr)] lg:grid-cols-[7.5rem_minmax(0,1.5fr)_minmax(0,1.15fr)_minmax(13rem,1fr)_13.5rem] lg:items-center lg:gap-x-6 motion-safe:animate-[lm-dialog-in_var(--dur-slow)_var(--ease-decelerate)_both]"
    >
      <div className="lg:flex lg:items-center lg:gap-4 lg:pl-2">
        <DockLamp lamp={bay.lamp} className="mb-3 ml-1 lg:mb-0 lg:ml-0" />
        <div>
          {time === null ? (
            <span className="text-small text-sky-text-3 max-lg:text-body-lg">{t('dockYard.bay.noTime')}</span>
          ) : (
            <time dateTime={bay.departureAt ?? undefined} className="block font-display text-h1 font-[650] tabular-nums text-sky-text sm:text-display">
              <span className="sr-only">{t('dockYard.bay.departure', { time })}</span>
              <span aria-hidden>{time}</span>
            </time>
          )}
          {bay.otherDay ? (
            <span className="mt-0.5 block text-small text-amber-200 max-lg:text-body">{t('dockYard.bay.otherDay', { date: format.dayMonth(dateOnly(bay.day)) })}</span>
          ) : null}
        </div>
      </div>

      <div className="min-w-0">
        <Link
          to={{ search: href }}
          state={FROM_YARD}
          data-dock-bay={bay.code}
          className="rounded-sm font-display text-h3 font-[650] text-pretty text-sky-text outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-cyan-300 group-hover:text-cyan-200 sm:text-h2"
        >
          {bay.name}
        </Link>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-small text-sky-text-3 max-lg:text-body">
          <span className="font-mono text-cyan-200">{bay.code}</span>
          <span>{sizeText(bay, t)}</span>
        </p>
      </div>

      <div className="min-w-0 text-body text-sky-text-2 max-lg:col-start-2 max-lg:text-body-lg">
        <p className="text-sky-text"><VehicleName name={bay.vehicleName} /></p>
        <p className={bay.driverName === null ? 'text-sky-text-3' : undefined}>{bay.driverName ?? t('dockYard.bay.noDriver')}</p>
      </div>

      <div className="flex min-w-0 flex-col gap-2 max-lg:col-start-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={bay.status} />
          {bay.subs.map((sub) => <TripSubStatusTag key={sub.kind} sub={sub} />)}
        </div>
        {progress ? (
          <div className="flex flex-col gap-1.5">
            {progress.said ? null : <p className="text-small text-sky-text-2 max-lg:text-body">{progress.text}</p>}
            <ProgressBar name={progress.text} value={progress.percent} className={DARK_RAIL} />
          </div>
        ) : null}
        {next ? (
          <p className="text-small text-pretty text-sky-text-2 max-lg:text-body">
            {t(next.arrived ? 'dockYard.bay.atStop' : 'dockYard.bay.nextStop', { stop: stopName(next, t) })}
          </p>
        ) : null}
        {attention ? (
          <p className="flex items-start gap-1.5 text-small text-pretty text-amber-200 max-lg:text-body">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 flex-none" strokeWidth={1.5} />
            {attentionText(attention, t)}
          </p>
        ) : null}
      </div>

      <div className="max-lg:col-start-2">
        <Link
          to={step.to}
          className="relative z-10 inline-flex min-h-11 items-center gap-2 rounded-md text-body font-semibold text-cyan-300 outline-none hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 max-lg:text-body-lg pointer-coarse:min-h-14"
        >
          <span>{t(`dockYard.actions.${step.action}`)} <span className="sr-only">{bay.code}</span></span>
          <ArrowRight aria-hidden className="size-4 flex-none transition-transform duration-(--dur-fast) group-hover:translate-x-0.5" strokeWidth={1.5} />
        </Link>
      </div>
    </li>
  )
}
