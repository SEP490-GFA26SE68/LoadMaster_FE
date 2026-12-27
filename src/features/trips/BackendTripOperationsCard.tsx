import type { ReactNode } from 'react'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import type { TripDetailApiResponse } from './trips-backend-api'

/** Thẻ "Hàng và xe" của Chi tiết chuyến máy chủ. Mã chuyến, trạng thái và giờ xuất phát đã ở dải tiêu đề nên không lặp lại. */
export function BackendTripOperationsCard({ trip }: { trip: TripDetailApiResponse }) {
  const t = useT()
  const format = useFormat()
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('trips.server.operations')}</CardTitle>
      </CardHeader>
      <CardBody>
        <dl className="m-0 grid gap-y-3">
          {typeof trip.packageCount === 'number' ? <Fact label={t('trips.server.packages')}><span className="tabular-nums">{format.integer(trip.packageCount)}</span></Fact> : null}
          <Fact label={t('trips.server.vehicle')} note={<span className="font-mono">{trip.licensePlate}</span>}>{trip.vehicleName}</Fact>
          <Fact label={t('trips.server.driver')}>{trip.driverName ?? t('trips.detail.noDriver')}</Fact>
          <Fact label={t('trips.server.depot')} note={trip.originAddress}>{trip.originName}</Fact>
        </dl>
      </CardBody>
    </Card>
  )
}

function Fact({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3">
      <dt className="text-small text-text-2">{label}</dt>
      <dd className="m-0 text-body font-medium text-ink-strong">
        {children}
        {note ? <span className="mt-0.5 block text-small font-normal text-text-2">{note}</span> : null}
      </dd>
    </div>
  )
}
