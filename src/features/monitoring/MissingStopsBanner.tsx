import { Banner } from '@/components/Banner'
import { useT } from '@/lib/i18n'
import type { MonitoringTrip } from './monitoring-api'

/** Lệnh bị từ chối vì điểm chưa có toạ độ: nêu đúng từng điểm của chuyến, không chỉ nói chung là thiếu. */
export function MissingStopsBanner({ title, note, trip, stopIds }: { title: string; note: string; trip: MonitoringTrip; stopIds: readonly string[] }) {
  const t = useT()
  return (
    <Banner tone="danger">
      <p className="m-0 font-semibold">{title}</p>
      <ul aria-label={t('monitoring.reorder.missingCoordinates.list')} className="m-0 mt-1.5 flex list-disc flex-col gap-0.5 pl-5 text-small">
        {stopIds.map((stopId) => {
          const stop = trip.stops.find((item) => item.id === stopId)
          return <li key={stopId}>{stop ? t('monitoring.reorder.blocked.item', { number: stop.number, name: stop.name }) : stopId}</li>
        })}
      </ul>
      <p className="m-0 mt-1.5 text-small">{note}</p>
    </Banner>
  )
}
