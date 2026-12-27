import type { ReactNode } from 'react'
import { StatusBadge } from '@/components/StatusBadge'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { backendDateTimeText } from './backend-date-text'
import type { TripDetailApiResponse } from './trips-backend-api'

/** Thẻ "Thông tin vận hành" của Chi tiết chuyến máy chủ: mã chuyến, xe, tài xế, giờ xuất phát, kho xuất phát. */
export function BackendTripOperationsCard({ trip }: { trip: TripDetailApiResponse }) {
  const t = useT()
  const format = useFormat()
  return (
    <Card>
      <CardHeader className="justify-between">
        <CardTitle as="h2">{t('trips.server.operations')}</CardTitle>
        <StatusBadge status={trip.status} />
      </CardHeader>
      <CardBody>
        <dl className="m-0 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <Fact label={t('trips.server.tripCode')}><span className="font-mono break-all">{trip.tripCode}</span></Fact>
          <Fact label={t('trips.server.vehicle')} note={<span className="font-mono">{trip.licensePlate}</span>}>{trip.vehicleName}</Fact>
          <Fact label={t('trips.server.driver')}>{trip.driverName ?? t('trips.detail.noDriver')}</Fact>
          <Fact label={t('trips.server.departure')}><span className="tabular-nums">{backendDateTimeText(trip.departureTime, format)}</span></Fact>
          <Fact label={t('trips.server.depot')} note={trip.originAddress} className="sm:col-span-2">{trip.originName}</Fact>
        </dl>
      </CardBody>
    </Card>
  )
}

function Fact({ label, note, className, children }: { label: string; note?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-caption text-text-2">{label}</dt>
      <dd className="m-0 mt-1 text-body font-medium text-ink-strong">{children}</dd>
      {note ? <dd className="m-0 mt-0.5 text-caption text-text-2">{note}</dd> : null}
    </div>
  )
}
