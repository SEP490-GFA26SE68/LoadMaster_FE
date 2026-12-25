import { Banner } from '@/components/Banner'
import { useT } from '@/lib/i18n'
import type { MonitoringTrip } from './monitoring-api'

/** Lệnh bị từ chối vì điểm chưa có toạ độ: nêu đúng từng điểm của chuyến. Mã không phải điểm của chuyến thì bỏ, không in mã số thô. */
export function MissingStopsBanner({ title, note, trip, stopIds }: { title: string; note: string; trip: MonitoringTrip; stopIds: readonly string[] }) {
  const t = useT()
  const stops = trip.stops.filter((stop) => stopIds.includes(stop.id))
  return (
    <Banner tone="danger">
      <p className="m-0 font-semibold">{title}</p>
      {stops.length > 0 ? (
        <ul aria-label={t('monitoring.reorder.missingCoordinates.list')} className="m-0 mt-1.5 flex list-disc flex-col gap-0.5 pl-5 text-small">
          {stops.map((stop) => <li key={stop.id}>{t('monitoring.reorder.blocked.item', { number: stop.number, name: stop.name })}</li>)}
        </ul>
      ) : null}
      <p className="m-0 mt-1.5 text-small">{note}</p>
    </Banner>
  )
}
