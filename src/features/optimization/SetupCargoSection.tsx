import type { BackendTripDetail } from '@/features/trips/trips-api'
import { useT } from '@/lib/i18n'
import { addressBesideName } from '@/lib/stop-address'
import { SetupFact } from './SetupFact'
import { SetupStopList } from './SetupStopList'

/**
 * Phần 1 của Thiết lập tối ưu bản máy chủ: lần chạy sẽ xếp gì — số kiện, xe, và các điểm giao theo thứ tự đi (thứ tự đó quyết định kiện nào
 * nằm gần cửa). Chỉ hiện trường máy chủ có trả; điểm chưa có tên thì chỉ còn số.
 */
export function SetupCargoSection({ detail }: { detail: BackendTripDetail }) {
  const t = useT()
  const { trip } = detail
  const stops = detail.stops.toSorted((a, b) => a.stopSequence - b.stopSequence)
  const vehicle = trip.vehicleName?.trim()
  const plate = trip.licensePlate?.trim()
  return (
    <div className="flex flex-col gap-4">
      <dl className="m-0 flex flex-wrap gap-x-10 gap-y-3">
        {typeof trip.packageCount === 'number' ? <SetupFact label={t('serverPlans.setup.cargo.packages')}>{t('common.packageCount', { count: trip.packageCount })}</SetupFact> : null}
        {vehicle || plate ? (
          <SetupFact label={t('serverPlans.setup.cargo.vehicle')}>
            {vehicle ? <span>{vehicle}</span> : null}
            {plate ? <span className="ml-2 font-mono text-small font-normal whitespace-nowrap text-ink-2">{plate}</span> : null}
          </SetupFact>
        ) : null}
      </dl>
      <SetupStopList stops={stops.map((stop) => ({ id: stop.id, name: stop.stopName?.trim() ?? '', address: addressBesideName(stop.stopName, stop.address) ?? '' }))} />
    </div>
  )
}
