import { useFormat, useT } from '@/lib/i18n'
import { backendDateTimeText } from './backend-date-text'
import type { BackendRoutePlanLateStop, BackendRoutePlanSummary, TripStopApiResponse } from './trips-backend-api'

function visitSequence(orderedStops: readonly number[] | null | undefined, stopId: number): number | null {
  const index = orderedStops?.indexOf(stopId) ?? -1
  return index >= 0 ? index + 1 : null
}

function stopLabel(stop: TripStopApiResponse | undefined, visit: number | null, stopId: number, t: ReturnType<typeof useT>): string {
  const name = stop?.stopName?.trim() || stop?.address?.trim() || t('trips.routePlans.lateStopFallback', { id: stopId })
  return visit == null ? name : t('trips.routePlans.lateStopLabel', { visit, name })
}

/** Danh sách điểm trễ hạn dự kiến của một phương án tuyến (dispatcher / manager gọi khách gia hạn). */
export function RoutePlanLateStops({
  plan,
  stops,
}: {
  plan: BackendRoutePlanSummary
  stops: readonly TripStopApiResponse[]
}) {
  const t = useT()
  const format = useFormat()
  const late = plan.lateStops ?? []
  if (late.length === 0) return null
  const byId = new Map(stops.map((stop) => [stop.id, stop]))
  return (
    <section className="rounded-md border border-warning/40 bg-warning/5 px-3 py-2.5 text-small" aria-label={t('trips.routePlans.lateList')}>
      <p className="font-medium text-warning">{t('trips.routePlans.lateList')}</p>
      <p className="mt-0.5 text-ink-2">{t('trips.routePlans.lateHint')}</p>
      <ul className="mt-2 flex list-none flex-col gap-2 p-0">
        {late.map((item) => (
          <LateStopItem
            key={item.stopId}
            item={item}
            label={stopLabel(byId.get(item.stopId), visitSequence(plan.orderedStops, item.stopId), item.stopId, t)}
            format={format}
            t={t}
          />
        ))}
      </ul>
    </section>
  )
}

function LateStopItem({
  item,
  label,
  format,
  t,
}: {
  item: BackendRoutePlanLateStop
  label: string
  format: ReturnType<typeof useFormat>
  t: ReturnType<typeof useT>
}) {
  return (
    <li className="flex flex-col gap-0.5 border-t border-warning/20 pt-2 first:border-t-0 first:pt-0">
      <span className="font-semibold text-ink-strong">{label}</span>
      <span className="text-ink-2 tabular-nums">
        {t('trips.routePlans.lateStopTimes', {
          eta: backendDateTimeText(item.plannedArrival, format),
          deadline: backendDateTimeText(item.deadline, format),
        })}
      </span>
      <span className="font-medium text-warning tabular-nums">
        {t('trips.routePlans.extensionNeeded', { minutes: item.extensionMinutes })}
      </span>
    </li>
  )
}