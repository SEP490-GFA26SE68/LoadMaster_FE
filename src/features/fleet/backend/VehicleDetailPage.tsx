import { useState } from 'react'
import { useParams } from 'react-router'

import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { parseVehicleBodyStyle } from '@/types/vehicle-body-style'

import { configVehicleOf } from '../fleet-dto'
import { VehicleStateBanner } from '../VehicleStateBanner'
import { VehicleActions } from './VehicleActions'
import { VehicleForm } from './VehicleForm'
import { VehicleModelCard } from './VehicleModelCard'
import { VehicleStatusBadge } from './VehicleStatusBadge'
import { fleetStateOf } from './vehicle-status'
import { useVehicleConfigQuery, useVehicleQuery } from './useVehiclesQuery'

const FLEET_PATH = '/doi-xe'

/** Trang xe khi nối máy chủ: `/doi-xe/moi` thêm xe, `/doi-xe/:vehicleId` xem cấu hình (mô hình 3D + bảng số), bấm Sửa thì mở form. */
export function VehicleDetailPage() {
  const { vehicleId } = useParams()
  if (vehicleId === undefined) return <VehicleForm />
  return <BackendVehicleDetail key={vehicleId} vehicleId={vehicleId} />
}

function BackendVehicleDetail({ vehicleId }: { vehicleId: string }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const vehicleQuery = useVehicleQuery(vehicleId)
  const configQuery = useVehicleConfigQuery(vehicleId)

  if (vehicleQuery.isPending || configQuery.isPending) {
    return (
      <div role="status" aria-label={t('fleet.detail.loading')} className="flex flex-1 items-center justify-center p-8">
        <Spinner />
      </div>
    )
  }

  if (vehicleQuery.isError || configQuery.isError) {
    return (
      <VehicleUnavailable
        message={dataErrorMessage(vehicleQuery.error ?? configQuery.error, t)}
        onRetry={() => {
          if (vehicleQuery.isError) void vehicleQuery.refetch()
          if (configQuery.isError) void configQuery.refetch()
        }}
      />
    )
  }

  const vehicle = vehicleQuery.data
  const config = configQuery.data
  if (String(config.vehicleId) !== vehicle.id) return <VehicleUnavailable message={t('fleet.detail.detailNotAvailable')} />

  // Xe sẵn sàng là trạng thái thường: không chip
  const status = vehicle.status === 'AVAILABLE' ? null : <VehicleStatusBadge status={vehicle.status} />

  if (editing) {
    return (
      <VehicleForm
        key={vehicle.id}
        vehicle={vehicle}
        status={status}
        onDone={() => setEditing(false)}
        actions={(
          <Button type="button" variant="glass" onClick={() => setEditing(false)}>
            {t('fleet.detail.cancelEdit')}
          </Button>
        )}
      />
    )
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={vehicle.name}
        crumbs={[{ label: t('fleet.title'), to: FLEET_PATH }, { label: vehicle.licensePlate, mono: true }]}
        badge={status}
        description={vehicle.vehicleTypeName}
        actions={<VehicleActions vehicle={vehicle} onEdit={() => setEditing(true)} />}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto px-shell py-6">
        <VehicleStateBanner state={fleetStateOf(vehicle)} serverSource />
        <VehicleModelCard vehicle={configVehicleOf(config)} bodyStyle={parseVehicleBodyStyle(config.bodyStyle)} />
      </div>
    </div>
  )
}

/** Không đọc được xe: vẫn có dải tiêu đề kèm đường về Đội xe. */
function VehicleUnavailable({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useT()
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero title={t('fleet.detail.unavailableTitle')} crumbs={[{ label: t('fleet.title'), to: FLEET_PATH }]} />
      <div role="alert" className="min-h-0 flex-1 overflow-auto px-shell py-6">
        <EmptyState
          mascot="error"
          title={message}
          action={onRetry ? <Button variant="secondary" onClick={onRetry}>{t('fleet.detail.retry')}</Button> : undefined}
        />
      </div>
    </div>
  )
}
