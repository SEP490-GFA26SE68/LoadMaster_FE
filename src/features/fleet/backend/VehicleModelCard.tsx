import { lazy, Suspense, useState } from 'react'

import { useT } from '@/lib/i18n'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'

import { VehiclePreviewReadout } from '../VehiclePreviewReadout'
import { VehiclePreviewSkeleton } from '../VehiclePreviewSkeleton'
import type { FleetVehicle } from '../vehicle-status'

const VehiclePreviewViewer = lazy(() =>
  import('@/features/viewer3d/VehiclePreviewViewer').then((module) => ({ default: module.VehiclePreviewViewer })),
)

const HAS_WEBGL = typeof WebGLRenderingContext !== 'undefined'

/**
 * Mô hình 3D và bảng số của một xe đang có, trong một thẻ tối: từ 1.280 px bảng số nằm cạnh khung nên hai thứ thấy cùng lúc ở
 * 1.366 × 768 (khung cao tới đáy vùng cuộn: 60 px thanh điều hướng, dải tiêu đề, lề và đầu thẻ là 20 rem); hẹp hơn thì xếp dọc.
 */
export function VehicleModelCard({ vehicle, bodyStyle }: { vehicle: FleetVehicle; bodyStyle?: VehicleBodyStyle }) {
  const t = useT()
  const [highlightedObstacleId, setHighlightedObstacleId] = useState<string | null>(null)

  return (
    <section
      aria-label={t('fleet.detail.modelTitle')}
      className="flex flex-none flex-col overflow-hidden rounded-lg border border-border-dark bg-panel-dark text-glass-dark-text shadow-card"
    >
      <div className="grid grid-cols-1 gap-5 p-4 xl:grid-cols-[minmax(0,1fr)_minmax(340px,30%)]">
        <div
          role="region"
          aria-label={t('fleet.detail.modelLabel')}
          className="relative h-100 overflow-hidden rounded-md border border-border-dark bg-canvas-1 xl:h-[clamp(20rem,calc(100dvh-20rem),36rem)]"
        >
          {HAS_WEBGL ? (
            <Suspense
              fallback={
                <div role="status" aria-label={t('fleet.preview.loading')}>
                  <VehiclePreviewSkeleton vehicle={vehicle} loading />
                </div>
              }
            >
              <VehiclePreviewViewer
                vehicle={vehicle}
                frameVehicle={vehicle}
                highlightedObstacleId={highlightedObstacleId}
                onObstacleSelect={setHighlightedObstacleId}
                vehicleBodyStyle={bodyStyle}
              />
            </Suspense>
          ) : (
            <VehiclePreviewSkeleton vehicle={vehicle} loading={false} />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <h2 className="font-display text-h3 leading-5.5 font-[650] font-stretch-106%">{t('fleet.detail.modelTitle')}</h2>
          <VehiclePreviewReadout
            vehicle={vehicle}
            doorUnknown={vehicle.doorUnknown}
            facts={{ payloadKg: vehicle.maxPayloadKg > 0 ? vehicle.maxPayloadKg : null, clearanceCm: null }}
          />
          <p className="text-fine text-glass-dark-muted">
            {HAS_WEBGL ? t('fleet.detail.modelHint') : t('fleet.preview.unsupported')}
          </p>
        </div>
      </div>
    </section>
  )
}
