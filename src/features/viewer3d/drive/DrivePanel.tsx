import { ChevronDown, ChevronUp } from 'lucide-react'
import { useId, useState, useSyncExternalStore } from 'react'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { DARK_SCOPE, MUTED, StopMark } from '../panels/scene-ui'
import { DriveFigures } from './DriveFigures'
import { packagesLeft } from './drive-progress'
import type { DriveRoute } from './drive-route'
import type { DriveLeg, DrivePhase, DriveRun } from './drive-types'

const SITUATION: Partial<Record<DrivePhase, 'CORNERING' | 'BRAKING'>> = { corner: 'CORNERING', brake: 'BRAKING' }

/**
 * Số của chặng đang chạy, đặt trên khung 3D. Từ 1.024 px là cột trái; hẹp hơn là một dòng ngay trên thanh chạy, bấm vào thì mở đủ. Xe tới điểm
 * nào thì bảng ở lại chặng của điểm đó cho tới lúc xe lăn bánh tiếp.
 */
export function DrivePanel({ run: { controls, stops, cargo, suggestedOrder }, legs, route, estimated, mockRoute }: {
  run: DriveRun
  legs: readonly (DriveLeg | null)[]
  route: DriveRoute
  estimated: boolean
  mockRoute: boolean
}) {
  const t = useT()
  const format = useFormat()
  const snapshot = useSyncExternalStore(controls.subscribe, controls.getSnapshot)
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  const index = Math.min(snapshot.stopIndex, stops.length - 1)
  const stop = stops[index]!
  const line = t('plannerDrive.statusLine', {
    number: format.integer(stop.stopNumber), total: format.integer(cargo.stops.length), count: format.integer(packagesLeft(stops, snapshot)),
  })
  const Chevron = open ? ChevronDown : ChevronUp
  return <div data-drive-panel className={cn('absolute inset-x-3 bottom-3 z-20 flex max-h-[calc(100%-1.5rem)] flex-col-reverse gap-2 text-body-lg motion-safe:animate-[lm-fade-in_200ms_var(--ease-standard)] lg:inset-x-auto lg:top-3 lg:bottom-auto lg:left-3 lg:w-80 xl:text-small', DARK_SCOPE)}>
    <button type="button" data-drive-panel-row aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((shown) => !shown)}
      className="flex min-h-14 w-full shrink-0 items-center justify-between gap-3 rounded-xl border border-glass-dark-border bg-panel-dark px-4 py-2 text-left hover:bg-cyan-900 lg:hidden">
      <span className="min-w-0">{line}</span>
      <Chevron aria-hidden className="size-5 shrink-0" strokeWidth={1.5} />
    </button>
    {/* Vùng cuộn: nhận focus được để cuộn bằng bàn phím khi khung 3D thấp */}
    <section id={bodyId} data-drive-body tabIndex={0} aria-label={t('plannerDrive.panelRegion')}
      className={cn('min-h-0 flex-col gap-3 overflow-y-auto rounded-xl border border-glass-dark-border bg-panel-dark p-4 lg:flex', open ? 'flex' : 'hidden')}>
      <div className="flex items-start gap-2.5">
        <StopMark stop={stop.stopNumber} />
        <div className="min-w-0">
          <p className="font-display text-body-lg font-[650] text-sky-text">{stop.stopName}</p>
          <p className={cn('max-lg:hidden', MUTED)}>{line}</p>
        </div>
      </div>
      <DriveFigures leg={legs[index] ?? null} stop={stop} index={index} sceneStop={cargo.stops.find(({ number }) => number === stop.stopNumber)}
        vehicle={cargo.vehicle} route={route} situation={SITUATION[snapshot.phase] ?? null} estimated={estimated} mockRoute={mockRoute} />
      {suggestedOrder ? <p data-drive-suggested className={MUTED}>{t('plannerDrive.suggestedOrder')}</p> : null}
    </section>
  </div>
}
