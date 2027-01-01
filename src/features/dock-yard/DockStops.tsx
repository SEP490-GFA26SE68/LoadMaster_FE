import { StopDot } from '@/components/StopChip'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { DeadlineText } from './DeadlineText'
import type { BayRoad, RoadStop } from './dock-types'
import { MockTag } from './MockTag'

/** Mọi điểm giao của chuyến đang chạy theo thứ tự đi, kèm giờ tới thật hoặc giờ dự kiến: bản chữ của thước giờ trên cảnh đường. */
export function DockStops({ road, className }: { road: BayRoad; className?: string }) {
  const t = useT()
  const hasForecast = road.stops.some((stop) => !stop.arrived && stop.eta !== null)
  if (road.stops.length === 0) return null
  return (
    <section aria-labelledby="dock-stops" className={cn('@container', className)}>
      <h3 id="dock-stops" className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pb-3 font-display text-h3 font-[650] text-cyan-200">
        {t('dockYard.focus.stops')}
        {road.isMockResult && hasForecast ? <MockTag /> : null}
      </h3>
      {hasForecast && road.position?.located ? <p className="-mt-1.5 pb-3 text-body text-pretty text-sky-text-2 max-lg:text-body-lg">{t('dockYard.focus.etaSource')}</p> : null}
      <ol className="grid gap-x-8 border-b border-border-dark @2xl:grid-cols-2">
        {road.stops.map((stop) => (
          <li key={stop.number} className="flex items-start gap-3 border-t border-border-dark py-3">
            <StopDot stop={stop.number} />
            <div className="min-w-0">
              <p className="text-body-lg text-pretty text-sky-text">{stop.name}</p>
              <StopTime stop={stop} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function StopTime({ stop }: { stop: RoadStop }) {
  const t = useT()
  const format = useFormat()
  const time = stop.arrivedAt ?? (stop.arrived ? null : stop.eta)
  const level = stop.arrived ? null : stop.level
  return (
    <p className="flex flex-wrap gap-x-2.5 text-body text-sky-text-2 tabular-nums max-lg:text-body-lg">
      {time === null ? null : <span>{t(stop.arrivedAt === null ? 'dockYard.scene.road.about' : 'dockYard.scene.road.reached', { time: format.time(new Date(time)) })}</span>}
      {stop.done ? <span className="text-green-200">{t('dockYard.focus.stopDone')}</span> : null}
      {level === null ? null : <DeadlineText level={level} />}
    </p>
  )
}
