import { lazy, Suspense, useEffect, useEffectEvent } from 'react'
import { PageHero } from '@/components/PageHero'
import { useCan } from '@/features/auth/useCan'
import { todayInVietnam } from '@/features/trips/trip-dates'
import { useTripsCapabilities } from '@/features/trips/trips-capabilities'
import { DARK_SCOPE } from '@/features/viewer3d/panels/scene-ui'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { daySummary } from './dock-model'
import { nextStep, type StepAccess } from './dock-next-step'
import { summaryText } from './dock-text'
import type { DockBay } from './dock-types'
import { DockBoard } from './DockBoard'
import { DockDayPicker } from './DockDayPicker'
import { DockFocus } from './DockFocus'
import { DockNotice } from './DockNotice'
import { DockEmpty, DockError, DockFrame, DockLoading, DockMissing, type MissingTrip } from './DockStates'
import { SceneBoundary } from './scene/SceneBoundary'
import { useDockPlansQuery } from './useDockPlansQuery'
import { useDockYardQuery, useYardTripQuery, type DockYard } from './useDockYardQuery'
import { useDockYardUrl } from './useDockYardUrl'
import { useYardKeyboard } from './useYardKeyboard'
import './dock-stage.css'

const DockScene = lazy(() => import('./scene/DockScene'))

const findBay = (yard: DockYard | undefined, code: string): DockBay | null =>
  code === '' ? null : (yard?.bays.find((bay) => bay.code.toLowerCase() === code.toLowerCase()) ?? null)

/** Chuyến trên URL mà ngày đang xem không có: của ngày khác thì sang ngày đó, không thì nói vì sao. */
function useMissingTrip(url: ReturnType<typeof useDockYardUrl>, isMissing: boolean): MissingTrip {
  const lookup = useYardTripQuery(url.trip, isMissing)
  const found = isMissing ? (lookup.data ?? null) : null
  const movesTo = found !== null && found.status !== 'CANCELLED' && found.day !== url.day ? found.day : null
  const follow = useEffectEvent(url.followTrip)
  useEffect(() => {
    if (movesTo !== null) follow(movesTo)
  }, [movesTo])

  if (lookup.isError) return { kind: 'error', error: lookup.error, retry: () => void lookup.refetch() }
  if (lookup.isPending || movesTo !== null) return { kind: 'searching' }
  if (found === null) return { kind: 'notFound' }
  return { kind: found.status === 'CANCELLED' ? 'cancelled' : 'notHere' }
}

/**
 * Sân kho: mỗi chuyến trong ngày là một cửa xuất hàng. Chỉ đọc và dẫn đường — mọi lệnh ghi nằm ở màn được mở. Trang lo dữ liệu, URL, bản chữ
 * và nút chính; hình nằm ở `scene/DockScene` (tải lười), bỏ đi thì trang vẫn đủ nghĩa.
 */
export function DockYardPage() {
  const t = useT()
  const can = useCan()
  const { liveMonitoring } = useTripsCapabilities()
  const today = todayInVietnam()
  const url = useDockYardUrl(today)
  const { yard, error, isRetrying, retry } = useDockYardQuery(url.day, today)
  const bays = yard?.bays ?? []
  const selected = findBay(yard, url.trip)
  const isMissing = yard !== undefined && url.trip !== '' && selected === null
  const missing = useMissingTrip(url, isMissing)
  const { plans, isPending: plansPending, isError: plansFailed } = useDockPlansQuery(selected)
  const { area, handlers } = useYardKeyboard({ openCode: url.trip, onClose: url.close })

  const access: StepAccess = { can, monitoring: liveMonitoring }
  const summary = yard ? summaryText(daySummary(bays), t) : '\u00a0'

  const content = () => {
    if (!yard) return error ? <DockError error={error} isRetrying={isRetrying} onRetry={retry} /> : <DockLoading />
    if (isMissing) return <DockMissing code={url.trip} missing={missing} onBack={url.close} />
    if (selected) {
      // Danh sách chuyến của máy chủ không nói về phương án: chờ đọc xong rồi mới nói việc tiếp theo
      const waits = selected.plan === null && plansPending
      const step = waits ? null : nextStep(plans ? { ...selected, plan: plans.fact } : selected, access, plans?.runId ?? null)
      return <DockFocus key={selected.code} bay={selected} step={step} plans={plans} plansFailed={plansFailed} onBack={url.close} />
    }
    if (bays.length === 0) return <DockEmpty day={url.day} onGoTo={url.setDay} />
    return <DockBoard key={url.day} day={url.day} bays={bays} summary={summary} readAt={yard.readAt} stepOf={(bay) => nextStep(bay, access)} hrefOf={url.bayHref} />
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero title={t('dockYard.title')} description={summary} actions={<DockDayPicker day={url.day} today={today} onChange={url.setDay} />} />
      <div ref={area} {...handlers} className={cn('dock-area min-h-0 flex-1 overflow-auto border-t border-border-dark bg-canvas-1', DARK_SCOPE)}>
        <DockNotice gaps={yard?.gaps ?? []} isRetrying={isRetrying} onRetry={retry} />
        <div className="dock-stage">
          {!yard && !error ? <DockFrame /> : null}
          {yard && bays.length > 0 ? (
            <div data-dock-origin="scene" className="dock-scene">
              <SceneBoundary key={url.day}>
                <Suspense fallback={<DockFrame />}>
                  <DockScene
                    bays={bays}
                    selected={selected}
                    plans={plans}
                    settled={yard.settled}
                    day={url.day}
                    isToday={url.day === today}
                    onSelect={url.open}
                    onBack={url.close}
                  />
                </Suspense>
              </SceneBoundary>
            </div>
          ) : null}
          <div className="px-shell py-6">{content()}</div>
        </div>
      </div>
    </div>
  )
}
