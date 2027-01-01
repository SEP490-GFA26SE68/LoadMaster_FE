import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { VehicleName } from '@/components/VehicleName'
import type { DeadlineLevel } from '@/features/monitoring/monitoring-view'
import { useRunDateText } from '@/features/trips/trip-form-dates'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { attentionText, bayProgress, sizeText, stopName, unsaidAttention } from './dock-text'
import type { BayRoad, DockBay } from './dock-types'
import { DARK_RAIL } from './dark-rail'
import { MockTag } from './MockTag'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-t border-border-dark py-3.5">
      <dt className="text-small text-sky-text-3 max-lg:text-body">{label}</dt>
      <dd className="mt-0.5 text-body-lg text-pretty text-sky-text">{children}</dd>
    </div>
  )
}

const LEVEL_TONES: Record<DeadlineLevel, string> = { OK: 'text-green-200', AT_RISK: 'text-amber-200', MISSED: 'text-amber-200', UNKNOWN: 'text-sky-text-2' }

/** Mức hạn bằng cùng câu với màn Giám sát; chưa biết thì nói chưa biết, không tô màu cảnh báo. */
function DeadlineText({ level }: { level: DeadlineLevel }) {
  const t = useT()
  return <span className={LEVEL_TONES[level]}>{level === 'UNKNOWN' ? t('monitoring.list.deadlineUnknown') : t(`common.deadlineStatuses.${level}`)}</span>
}

/** Điểm kế tiếp, giờ đến và mức hạn của xe đang chạy. Giờ đến do mô phỏng tính thì mang MOCK RESULT. */
function NextStop({ road }: { road: BayRoad }) {
  const t = useT()
  const format = useFormat()
  const { next } = road
  if (!next) return null
  const eta = next.arrived || next.eta === null ? null : format.time(new Date(next.eta))
  return (
    <div className="flex flex-col gap-1">
      <p className="text-small text-sky-text-3 max-lg:text-body">{t(next.arrived ? 'dockYard.focus.atStop' : 'dockYard.focus.nextStop')}</p>
      <p className="text-body-lg text-pretty text-sky-text">{stopName(next, t)}</p>
      {eta === null && next.level === null ? null : (
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-body text-sky-text-2 tabular-nums max-lg:text-body-lg">
          {eta === null ? null : <span>{t('dockYard.focus.eta', { time: eta })}</span>}
          {next.level === null ? null : <DeadlineText level={next.level} />}
          {road.isMockResult && eta !== null ? <MockTag /> : null}
        </p>
      )}
    </div>
  )
}

/** Việc đang diễn ra với chuyến: kho soạn / xếp tới đâu, xe giao tới đâu. Không có số thì không có phần này. */
export function DockProgress({ bay, className }: { bay: DockBay; className?: string }) {
  const t = useT()
  const format = useFormat()
  const progress = bayProgress(bay, t, format)
  const attention = unsaidAttention(bay)
  if (!progress && !attention && !bay.road) return null
  return (
    <section aria-labelledby="dock-progress" className={cn('flex flex-col gap-4', className)}>
      <h3 id="dock-progress" className="font-display text-h3 font-[650] text-cyan-200">{t(bay.state === 'inTransit' ? 'dockYard.focus.road' : 'dockYard.focus.warehouse')}</h3>
      {progress ? (
        <div className="flex flex-col gap-2">
          <p className="text-body-lg text-sky-text tabular-nums">{progress.text}</p>
          <ProgressBar name={progress.text} value={progress.percent} className={DARK_RAIL} />
        </div>
      ) : null}
      {bay.road ? <NextStop road={bay.road} /> : null}
      {attention ? (
        <p className="flex items-start gap-2 text-body text-pretty text-amber-200 max-lg:text-body-lg">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 flex-none" strokeWidth={1.5} />
          {attentionText(attention, t)}
        </p>
      ) : null}
    </section>
  )
}

/** Bảng thông tin của chuyến đang mở. */
export function DockFacts({ bay }: { bay: DockBay }) {
  const t = useT()
  const format = useFormat()
  const { withDay } = useRunDateText()
  const date = withDay(bay.day) ?? bay.day
  const departure = bay.departureAt === null ? date : t('dockYard.focus.timeAndDate', { time: format.time(new Date(bay.departureAt)), date })
  return (
    <section aria-label={t('dockYard.focus.facts')}>
      <dl className="grid gap-x-8 border-b border-border-dark sm:grid-cols-2">
        <Fact label={t('dockYard.focus.departure')}><span className="tabular-nums">{departure}</span></Fact>
        <Fact label={t('dockYard.focus.vehicle')}><VehicleName name={bay.vehicleName} /></Fact>
        <Fact label={t('dockYard.focus.driver')}>{bay.driverName ?? t('dockYard.bay.noDriver')}</Fact>
        <Fact label={t('dockYard.focus.packages')}>{sizeText(bay, t)}</Fact>
      </dl>
    </section>
  )
}
