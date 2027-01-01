import { Package, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { cargoFacts } from '@/components/cargo-facts'
import { Card } from '@/components/ui/Card'
import type { VehicleConfig } from '@/domain/models'
import type { ScenePlacement, SceneStop } from '@/features/viewer3d/scene-input'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { measureStep, nearestObstacle, stepNote } from './describe-step'
import { PlacementDistances, PlacementOrientation } from './PlacementPosition'
import { StopChip } from '@/components/StopChip'

/**
 * Thẻ hướng dẫn xếp một kiện (V2.3 đợt 6, `KhoXepHang.jpg`): mã kiện, điểm giao, ba khoảng cách cần khi đặt và hướng đặt
 * (`PlacementPosition`, chung với bản máy chủ), ghi chú, rồi các số tra thêm. Mỗi khoảng cách nói một lần; không hiện mã hướng đặt
 * hay mã vật cản. Chữ tối thiểu 16px trên tablet (mục 10).
 * Lệch có chủ ý: nhãn "Kiện cần xếp" trong design viết hoa — mục 5 cấm.
 */
export function PackageInstructionCard({
  placement,
  placements,
  vehicle,
  stops,
}: {
  placement: ScenePlacement
  placements: readonly ScenePlacement[]
  vehicle: VehicleConfig
  stops: readonly SceneStop[]
}) {
  const t = useT()
  const format = useFormat()
  const stopName = stops.find((s) => s.number === placement.stop)?.name ?? ''
  const note = stepNote(placement, placements)
  const measured = measureStep(placement, placements, vehicle)
  const obstacle = nearestObstacle(placement, vehicle.obstacles)
  const facts = cargoFacts({ handlingClass: placement.handlingClass, packagingKind: placement.packaging }, t)

  return (
    <Card className="flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-body-lg font-medium text-ink-3">{t('warehouse.card.title')}</span>
          <h1 className="font-mono text-[32px] leading-10 font-semibold tracking-[-0.02em] text-ink-strong">{placement.id}</h1>
          <span className="text-body-lg text-ink-2">{placement.name}</span>
        </div>
        <StopChip stop={placement.stop} label={t('warehouse.card.stop', { number: placement.stop, name: stopName })} className="max-w-full" />
      </div>

      {facts.length === 0 ? null : (
        <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1 text-body-lg">
          {facts.map((fact) => (
            <div key={fact.key} className="flex gap-2">
              <dt className="text-ink-3">{fact.label}</dt>
              <dd className="m-0 font-semibold text-ink-strong">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <PlacementDistances front={format.length(measured.frontCm)} left={format.length(measured.leftCm)} floor={format.length(measured.floorCm)} />
      <PlacementOrientation placement={placement} size={format.dimensions(placement.lengthCm, placement.widthCm, placement.heightCm)} />

      <div
        role="note"
        className={cn(
          'flex items-center gap-3 rounded-lg border px-4 py-3',
          note.tone === 'warning'
            ? 'border-badge-warning-border bg-badge-warning-bg text-badge-warning-fg'
            : 'border-line-soft bg-surface text-ink-2',
        )}
      >
        {note.tone === 'warning' ? (
          <TriangleAlert className="size-6 flex-none" strokeWidth={2} aria-hidden />
        ) : (
          <Package className="size-6 flex-none" strokeWidth={2} aria-hidden />
        )}
        <span className="text-[18px] leading-6 font-semibold">{t(`warehouse.notes.${note.code}`)}</span>
      </div>

      <dl className="m-0 grid grid-cols-3 gap-x-4 gap-y-3 rounded-lg border border-line-soft p-4 text-body-lg">
        <Fact label={t('warehouse.tiles.weight')}>{format.weight(placement.weightKg)}</Fact>
        <Fact label={t('warehouse.distances.rear')}>{format.length(measured.rearCm)}</Fact>
        <Fact label={t('warehouse.distances.right')}>{format.length(measured.rightCm)}</Fact>
        <Fact label={t('warehouse.tiles.layer')}>{format.integer(measured.layer)}</Fact>
        <Fact label={t('warehouse.distances.below')} className="col-span-2">{measured.belowId ?? t('warehouse.distances.noneBelow')}</Fact>
        {obstacle ? (
          <div className="col-span-3 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-line-soft pt-3">
            <dt className="text-ink-3">{t('warehouse.distances.obstacle')}</dt>
            <dd className="m-0 font-medium text-ink-strong">{t('warehouse.distances.obstacleValue', {
              type: t(`viewer.obstacles.types.${obstacle.obstacle.type}`),
              gap: format.length(obstacle.gapCm),
            })}</dd>
          </div>
        ) : null}
      </dl>
    </Card>
  )
}

function Fact({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-ink-3">{label}</dt>
      <dd className="m-0 font-mono font-medium break-words text-ink-strong">{children}</dd>
    </div>
  )
}
