import { useId } from 'react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import type { DeadlineStatus } from '@/domain/routing'
import { useFormat, useT } from '@/lib/i18n'
import type { Trip, TripEta } from '@/lib/mock-db'
import { PackageStopMarker } from './PackageStopMarker'

/** Chip chỉ cho điểm cần để ý; điểm kịp hạn là chữ thường (sát hạn hổ phách, trễ hạn dự kiến đỏ — luôn kèm chữ). */
const DEADLINE_TONE: Readonly<Record<Exclude<DeadlineStatus, 'OK'>, BadgeTone>> = { AT_RISK: 'warning', MISSED: 'danger' }

/**
 * Mức hạn của các điểm giao ở So sánh theo lần chạy của kho mẫu: nói **một lần** cho cả lần chạy vì các phương án cùng một tuyến — nó không
 * giúp chọn phương án nào nên nằm sau phần so sánh.
 */
export function RunDeadlines({ trip, eta }: { trip: Trip; eta: TripEta | null }) {
  const t = useT()
  const format = useFormat()
  const titleId = useId()
  const stopName = (stopId: string) => trip.stops.find((stop) => stop.id === stopId)?.name ?? stopId
  return (
    <Card role="region" aria-labelledby={titleId} className="flex flex-col gap-3.5 px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 id={titleId} className="font-display text-h3 font-[650] text-ink-strong font-stretch-106%">{t('trips.compare.candidates.deadlinesTitle')}</h2>
        {eta?.isMockResult ? <Badge shape="tag" tone="mock">MOCK RESULT</Badge> : null}
        <span className="basis-full text-small text-ink-2">{t('trips.compare.candidates.deadlinesHint')}</span>
      </div>
      {eta ? (
        <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-x-5 gap-y-3.5 p-0">
          {eta.stops.map((stop) => (
            <li key={stop.stopId} data-stop-deadline={stop.number} className="flex items-start gap-2.5">
              <PackageStopMarker number={stop.number} className="mt-0.5" />
              <span className="flex min-w-0 flex-col gap-0.5 text-small text-ink-2">
                <span className="font-semibold text-ink-strong">{t('trips.compare.candidates.stop', { number: stop.number, name: stopName(stop.stopId) })}</span>
                <span className="tabular-nums">{t('trips.compare.candidates.eta', { time: format.time(stop.eta), date: format.dayMonth(stop.eta) })}</span>
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 tabular-nums">
                  {stop.deadline ? t('trips.compare.candidates.deadline', { time: format.time(stop.deadline), date: format.dayMonth(stop.deadline) }) : t('trips.compare.candidates.noDeadline')}
                  {stop.deadlineStatus === 'OK' ? <span>· {t('common.deadlineStatuses.OK')}</span> : null}
                  {stop.deadlineStatus && stop.deadlineStatus !== 'OK' ? (
                    <Badge shape="tag" tone={DEADLINE_TONE[stop.deadlineStatus]}>{t(`common.deadlineStatuses.${stop.deadlineStatus}`)}</Badge>
                  ) : null}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : <p className="text-small text-ink-2">{t('trips.compare.candidates.noRoute')}</p>}
    </Card>
  )
}
