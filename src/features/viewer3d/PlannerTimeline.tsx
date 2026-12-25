import { useCallback, useMemo } from 'react'
import { useT } from '@/lib/i18n'
import type { OperationsState } from './operations/useOperations'
import { PlaybackEstimate } from './operations/PlaybackEstimate'
import { Timeline } from './Timeline'
import { stopsLoadedAt } from './operations/stop-complete'
import type { LoadPlanViewerState } from './useLoadPlanViewer'
import { TIME_SCALES, type TimeScale } from './viewer-types'

/**
 * Thanh phát của Planner, chung cho phương án kho mẫu và máy chủ: phát theo thời gian thật ước tính × hệ số (×1 · ×2 · ×5 · ×10, mặc
 * định ×10 — Spec vật lý 10.3) kèm tổng thời gian thật của lượt đang xem.
 */
export function PlannerTimeline({ state, operations }: { state: LoadPlanViewerState; operations: OperationsState }) {
  const t = useT()
  const unloading = operations.kind === 'unloading'
  const scaleText = useCallback((scale: TimeScale) => t('plannerPhysics.speed.option', { scale }), [t])
  // Tổng thời gian thật không đổi theo bước: phần tử giữ nguyên nên bước phát lại không vẽ lại nó
  const { kind } = operations
  const { timing, timeScale } = state
  const extra = useMemo(() => <PlaybackEstimate kind={kind} timing={timing} timeScale={timeScale} />, [kind, timing, timeScale])
  // Dấu tích ở nhãn điểm giao: mảng giữ nguyên giữa các bước không đổi số điểm đã xong, để nhãn không vẽ lại
  const { completions, cue } = state
  const loadedStops = unloading ? 0 : stopsLoadedAt(completions, state.step).length
  const doneStops = useMemo(() => completions.slice(0, loadedStops).map(({ stopNumber }) => stopNumber), [completions, loadedStops])
  const news = cue?.kind === 'stop-loaded' ? t('viewer.hud.stopLoaded', { number: cue.stopNumber })
    : cue?.kind === 'truck-loaded' ? t('viewer.hud.truckLoaded') : null
  return <>
  <p aria-live="polite" className="sr-only">{news}</p>
  <Timeline<TimeScale>
    placements={state.placements}
    kind={operations.kind}
    orderedOverride={unloading ? operations.unload.ordered : undefined}
    suggested={!operations.unload.fromResult}
    step={unloading ? operations.unload.cursor : state.step}
    totalSteps={unloading ? operations.unload.ordered.length : state.totalSteps}
    playing={operations.playing}
    speed={state.timeScale}
    speeds={TIME_SCALES}
    speedLabel={t('plannerPhysics.speed.label')}
    speedText={scaleText}
    onSpeedChange={state.setTimeScale}
    onStepChange={unloading ? operations.unload.setCursor : state.setStep}
    onStepForward={operations.stepForward}
    onStepBackward={operations.stepBackward}
    onGoToStart={operations.goToStart}
    onTogglePlaying={operations.togglePlaying}
    extra={extra}
    doneStops={doneStops}
  />
  </>
}
