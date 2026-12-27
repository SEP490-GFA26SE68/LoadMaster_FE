import { lazy, Suspense, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { adaptBackendVehicle } from '@/features/viewer3d/backend-scene-adapter'
import { parseVehicleBodyStyle, type VehicleBodyStyle } from '@/types/vehicle-body-style'

import { VehicleStateBanner } from '../VehicleStateBanner'
import { VehicleForm } from './VehicleForm'
import { VehicleStatusBadge } from './VehicleStatusBadge'
import { fleetStateOf } from './vehicle-status'
import { VehicleActions } from './VehicleActions'
import { useVehicleConfigQuery, useVehicleQuery } from './useVehiclesQuery'

const VehiclePreviewViewer = lazy(() =>
  import('@/features/viewer3d/VehiclePreviewViewer').then(
    (module) => ({ default: module.VehiclePreviewViewer }),
  ),
)

const HAS_WEBGL =
  typeof WebGLRenderingContext !== 'undefined'

export function VehicleDetailPage() {
  const { vehicleId } = useParams()

  if (vehicleId === undefined) {
    return <VehicleForm />
  }

  return <BackendVehicleDetail vehicleId={vehicleId} />
}

function BackendVehicleDetail({
  vehicleId,
}: {
  vehicleId: string
}) {
  const t = useT()
  const [editing, setEditing] = useState(false)

  const vehicleQuery = useVehicleQuery(vehicleId)
  const configQuery = useVehicleConfigQuery(vehicleId)

  if (vehicleQuery.isPending || configQuery.isPending) {
    return (
      <div role="status" className="p-8">
        {t('fleet.preview.loading')}
      </div>
    )
  }

  if (vehicleQuery.isError || configQuery.isError) {
    const error = vehicleQuery.error ?? configQuery.error

    return (
      <div className="flex flex-col gap-4 p-8">
        <p role="alert" className="text-body text-danger">
          {dataErrorMessage(error, t)}
        </p>
        <Button variant="secondary" asChild>
          <Link to="/doi-xe">
            <ChevronLeft strokeWidth={1.5} />
            {t('fleet.detail.back')}
          </Link>
        </Button>
      </div>
    )
  }

  const vehicle = vehicleQuery.data
  const config = configQuery.data

  if (String(config.vehicleId) !== vehicle.id) {
    return (
      <p role="alert" className="p-8 text-body text-danger">
        {t('fleet.detail.detailNotAvailable')}
      </p>
    )
  }

  if (editing) {
    return (
      <VehicleForm
        key={vehicle.id}
        vehicle={vehicle}
        status={<VehicleStatusBadge status={vehicle.status} />}
        onDone={() => setEditing(false)}
        actions={(
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            {t('fleet.detail.cancelEdit')}
          </Button>
        )}
      />
    )
  }

  // Dùng adapter đã được kiểm thử với LoadPlan 3D.
  const vehicleConfig = adaptBackendVehicle(config)

  return (
    <div className="flex flex-1 flex-col gap-6 overflow-auto p-6">
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="secondary" asChild>
          <Link to="/doi-xe">
            <ChevronLeft strokeWidth={1.5} />
            {t('fleet.detail.back')}
          </Link>
        </Button>

        <div className="min-w-0 flex-1">
          <h1 className="text-h1 font-semibold">
            {vehicle.name}
          </h1>
          <p className="text-small text-text-2">
            {vehicle.licensePlate}
            {' · '}
            {vehicle.vehicleTypeName}
          </p>
        </div>

        <VehicleStatusBadge status={vehicle.status} />
        <VehicleActions vehicle={vehicle} onEdit={() => setEditing(true)} />
      </div>

      <VehicleStateBanner state={fleetStateOf(vehicle)} serverSource />

      <VehiclePreviewSection vehicleConfig={vehicleConfig} vehicleBodyStyle={parseVehicleBodyStyle(config.bodyStyle)} />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DetailField
          label={t('fleet.preview.label')}
          value={`X ${config.innerLength} × Y ${config.innerWidth} × Z ${config.innerHeight} cm`}
        />

        <DetailField
          label={t('fleet.preview.readout.door')}
          value={
            config.doorWidth != null &&
              config.doorHeight != null
              ? `${t('fleet.preview.readout.width')}: ${config.doorWidth} cm · ${t('fleet.preview.readout.heigh')}: ${config.doorHeight} cm`
              : '—'
          }
        />

        <DetailField
          label={t('fleet.preview.readout.payload')}
          value={`${config.maxPayloadKg} kg`}
        />
      </section>
    </div>
  )
}

function VehiclePreviewSection({ vehicleConfig, vehicleBodyStyle }: {
  vehicleConfig: ReturnType<typeof adaptBackendVehicle>
  /** Kiểu thân của loại xe (cấu hình xe đã đọc); vắng là tự chọn dáng theo kích thước */
  vehicleBodyStyle?: VehicleBodyStyle
}) {
  const t = useT()
  const [highlightedObstacleId, setHighlightedObstacleId] =
    useState<string | null>(null)

  return (
    <section className="flex flex-col gap-3">
      <div
        className="relative h-[520px] overflow-hidden rounded-xl border border-border-dark bg-canvas-1"
        role="region"
        aria-label={t('fleet.preview.label')}
      >
        {HAS_WEBGL ? (
          <Suspense
            fallback={
              <div className="p-6" role="status">
                {t('fleet.preview.loading')}
              </div>
            }
          >
            <VehiclePreviewViewer
              vehicle={vehicleConfig}
              frameVehicle={vehicleConfig}
              highlightedObstacleId={highlightedObstacleId}
              onObstacleSelect={setHighlightedObstacleId}
              vehicleBodyStyle={vehicleBodyStyle}
            />
          </Suspense>
        ) : (
          <p className="p-6 text-small text-text-2">
            {t('fleet.preview.unsupported')}
          </p>
        )}
      </div>

      <p className="text-small text-text-2">
        {t('fleet.preview.hint')}
      </p>
    </section>
  )
}

function DetailField({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="rounded-lg border p-4">
      <p className="text-small text-text-2">{label}</p>
      <p className="mt-2 font-semibold">{value}</p>
    </div>
  )
}
