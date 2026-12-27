import type { ReactNode } from 'react'
import { StopDot } from '@/components/StopChip'
import type { BackendTripDetail } from '@/features/trips/trips-api'
import { useT } from '@/lib/i18n'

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
        {typeof trip.packageCount === 'number' ? <Fact label={t('serverPlans.setup.cargo.packages')}>{t('common.packageCount', { count: trip.packageCount })}</Fact> : null}
        {vehicle || plate ? (
          <Fact label={t('serverPlans.setup.cargo.vehicle')}>
            {vehicle ? <span>{vehicle}</span> : null}
            {plate ? <span className="ml-2 font-mono text-small font-normal whitespace-nowrap text-ink-2">{plate}</span> : null}
          </Fact>
        ) : null}
      </dl>
      {stops.length === 0 ? null : (
        <div className="flex flex-col gap-2">
          <p id="setup-stops" className="text-small text-ink-3">{t('serverPlans.setup.cargo.stops')}</p>
          <ol aria-labelledby="setup-stops" className="m-0 grid list-none gap-x-8 gap-y-2.5 p-0 lg:grid-cols-2">
            {stops.map((stop, index) => (
              <li key={stop.id} className="flex min-w-0 items-start gap-2.5">
                <StopDot stop={index + 1} className="size-6 text-small" />
                <span className="flex min-w-0 flex-col">
                  <span className="line-clamp-2 text-body font-medium text-ink-1">{stop.stopName?.trim() || t('common.stop', { number: index + 1 })}</span>
                  {stop.address?.trim() ? <span className="line-clamp-2 text-small text-ink-3">{stop.address}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-small text-ink-3">{label}</dt>
      <dd className="m-0 text-body font-semibold text-ink-strong">{children}</dd>
    </div>
  )
}
