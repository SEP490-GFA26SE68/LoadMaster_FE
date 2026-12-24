import { useCallback, useEffect, useMemo, useState } from 'react'
import { DEFAULT_TIME_SCALE, type CameraPreset, type ColorMode, type TimeScale } from '@/features/viewer3d/viewer-types'
import type { OrientationCode } from '@/domain/geometry'
import type { ViewerSceneModel } from '@/features/viewer3d/scene-input'
import { resolveEffectiveScene, type PlacementPatch } from './viewer-draft'
import { commitCommand, commitGravityMove, createDraftHistory, travelHistory, type CommandType } from './editor/draft-history'
import { createPlannerTiming, playbackDelayMs, playbackEntryMs } from './operations/handling-schedule'
import { planMetricsView } from './plan-metrics-view'
import { stopCompletions } from './operations/stop-complete'
import { useSceneCue } from './useSceneCue'

/**
 * Toàn bộ state tương tác của màn xem phương án 3D.
 * Scene chỉ nhận giá trị và callback từ đây, không tự giữ state nghiệp vụ.
 */

export type LeftTab = 'unplaced' | 'pinned' | 'placed'

/** Bước mà bộ hẹn giờ phát vừa đưa tới, kèm thời lượng kiện của bước đó bay vào thùng (ms). */
type PlaybackEntry = { step: number; ms: number }

export function useLoadPlanViewer(
  sceneModel: ViewerSceneModel,
  {
    initialSelectedId,
    autoPlay = false,
    justApproved = false,
  }: {
    initialSelectedId?: string
    /**
     * Mở phiên là phát lượt xếp từ bước 1 (phương án có hơn một bước). Nơi gọi bật khi người xem không chọn giảm chuyển động; mở
     * kèm một kiện cụ thể (liên kết tới kiện) thì không bật, để người xem thấy đúng kiện đó trong trọn phương án.
     */
    autoPlay?: boolean
    /** Phiên mở ngay sau khi duyệt: đứng ở trọn xe, không tự phát. */
    justApproved?: boolean
  } = {},
) {
  // ViewerPage keys each session by snapshot. No draft is carried to another plan.
  const totalSteps = useMemo(() => Math.max(0, ...sceneModel.placements.map((p) => p.step)), [sceneModel.placements])
  const initialSelected = initialSelectedId ? sceneModel.placementById.get(initialSelectedId) : undefined

  const [cameraPreset, setPreset] = useState<CameraPreset>('goc-cheo')
  // "Xoay một vòng": camera tự quay đúng một vòng rồi dừng (`CameraRig`); đổi góc nhìn thì thôi quay
  const [spinning, setSpinning] = useState(false)
  const setCameraPreset = useCallback((preset: CameraPreset) => { setSpinning(false); setPreset(preset) }, [])
  const stopSpin = useCallback(() => setSpinning(false), [])
  const toggleSpin = useCallback(() => setSpinning((on) => !on), [])
  const [colorMode, setColorMode] = useState<ColorMode>('diem-giao')
  // Lát cắt nhớ kèm chiều dài lòng thùng lúc đặt: đổi xe (cùng phương án, phiên không dựng lại) thì về trọn thùng mới — suy lúc vẽ, không effect
  const innerLengthCm = sceneModel.vehicle.innerLengthCm
  const [slice, setSlice] = useState({ lengthCm: innerLengthCm, cm: innerLengthCm })
  const sliceCm = slice.lengthCm === innerLengthCm ? slice.cm : innerLengthCm
  const setSliceCm = useCallback((cm: number) => setSlice({ lengthCm: innerLengthCm, cm }), [innerLengthCm])
  // Mở phiên (`autoPlay`) là phát lượt xếp từ bước 1, một lần — phiên mới chỉ có khi đổi phương án (ViewerPage key theo snapshot).
  // Không tự phát (giảm chuyển động, mở kèm một kiện, phương án một bước) thì thấy trọn phương án; timeline chỉ tua khi người dùng chủ động.
  const opensPlaying = autoPlay && !justApproved && totalSteps > 1
  const [step, setStepState] = useState(opensPlaying ? 1 : totalSteps)
  const [playing, setPlaying] = useState(opensPlaying)
  // Lượt tự phát chờ khung 3D vẽ khung hình đầu tiên (`LoadPlanViewer` báo qua `markSceneReady`): tới lúc đó đồng hồ phát đứng, nên khung
  // tới muộn vì mạng chậm vẫn mở ra ở bước 1. Chỉ tắt, không bao giờ bật lại — canvas dựng lại không phát lại từ đầu.
  const [awaitingScene, setAwaitingScene] = useState(opensPlaying)
  const markSceneReady = useCallback(() => setAwaitingScene(false), [])
  // Bước do bộ hẹn giờ phát đưa tới: kiện của bước đó bay vào gần suốt khoảng chờ tới bước sau. Bước người dùng tự đặt (bấm bước,
  // kéo thanh, ←/→) không có nó nên giữ hình một bước 600 ms.
  const [playbackEntry, setPlaybackEntry] = useState<PlaybackEntry | null>(null)
  const entry = playbackEntry?.step === step ? playbackEntry : null
  const completions = useMemo(() => stopCompletions(sceneModel.placements), [sceneModel.placements])
  const { cue, announce } = useSceneCue({ entry, completions, totalSteps, justApproved })
  // Duyệt ngay bản đang mở: dừng lượt phát dở để thấy trọn xe, rồi cửa đóng một nhịp
  const showApproved = useCallback(() => {
    setPlaying(false)
    setPlaybackEntry(null)
    setStepState(totalSteps)
    announce({ kind: 'approved' })
  }, [announce, totalSteps])
  const [timeScale, setTimeScale] = useState<TimeScale>(DEFAULT_TIME_SCALE)
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelected?.id ?? null,
  )
  const [leftTab, setLeftTab] = useState<LeftTab>('unplaced')
  const [history, setHistory] = useState(createDraftHistory)
  const draft = history.draft
  const effectiveScene = useMemo(() => resolveEffectiveScene(sceneModel, draft), [sceneModel, draft])
  const placements = effectiveScene.placements
  // Thời gian thật ước tính theo bản đang xem, kể cả bản đang chỉnh tay (quãng bê đổi theo chỗ đặt)
  const planMetrics = useMemo(() => planMetricsView(sceneModel, placements), [sceneModel, placements])
  const timing = useMemo(() => createPlannerTiming(placements, innerLengthCm), [placements, innerLengthCm])

  const setStep = useCallback((next: number) => {
    setPlaybackEntry(null)
    setStepState(Math.min(totalSteps, Math.max(totalSteps > 0 ? 1 : 0, next)))
  }, [totalSteps])

  const stepForward = useCallback(() => { setPlaybackEntry(null); setStepState((s) => Math.min(totalSteps, s + 1)) }, [totalSteps])
  const stepBackward = useCallback(() => { setPlaybackEntry(null); setStepState((s) => Math.max(1, s - 1)) }, [])
  const goToStart = useCallback(() => {
    setPlaying(false)
    setPlaybackEntry(null)
    setStepState(1)
  }, [])

  const togglePlaying = useCallback(() => {
    // Người xem tự bấm Phát hay Tạm dừng thì theo ý họ, không chờ khung 3D nữa
    setAwaitingScene(false)
    setPlaying((current) => {
      // Bấm phát khi đã ở cuối thì xem lại từ đầu.
      if (!current && step >= totalSteps) setStepState(1)
      return !current
    })
  }, [step, totalSteps])

  // Phát theo thời gian thật × hệ số (Spec vật lý 10.3): chờ đúng thời gian ước tính của kiện kế tiếp ÷ hệ số rồi mới sang bước
  // đó. Kiện của bước mới bay vào trong ~0,9 khoảng chờ tới bước sau nữa (`playbackEntryMs`; bước cuối: khoảng chờ của chính nó), nên
  // cảnh không đứng im giữa hai bước, ở mọi tier (`entryMotion="always"`; giảm chuyển động thì kiện hiện ngay chỗ)
  useEffect(() => {
    if (!playing || awaitingScene) return
    const seconds = timing.loading().secondsByStep
    const next = step + 1
    const id = window.setTimeout(() => {
      if (next <= totalSteps) {
        const following = next < totalSteps ? next + 1 : next
        setPlaybackEntry({ step: next, ms: playbackEntryMs(playbackDelayMs(seconds.get(following), timeScale)) })
        setStepState(next)
      }
      if (next >= totalSteps) setPlaying(false)
    }, playbackDelayMs(seconds.get(next), timeScale))
    return () => window.clearTimeout(id)
  }, [playing, awaitingScene, step, totalSteps, timing, timeScale])


  const commitDraft = useCallback((type: CommandType, id?: string, patch?: PlacementPatch) => {
    setHistory((current) => commitCommand(sceneModel, current, type, id, patch))
  }, [sceneModel])

  const commitGravityMoveFn = useCallback((
    primaryId: string,
    primaryPatch: PlacementPatch,
    fallenItems: Array<{ id: string; patch: PlacementPatch }>,
  ) => {
    setHistory((current) => commitGravityMove(sceneModel, current, primaryId, primaryPatch, fallenItems))
  }, [sceneModel])
  const undo = useCallback(() => setHistory((current) => travelHistory(current, 'undo')), [])
  const redo = useCallback(() => setHistory((current) => travelHistory(current, 'redo')), [])
  const stopPlaying = useCallback(() => setPlaying(false), [])

  // Programmatic commits still cross one boundary; pointer previews never call this.
  const updatePlacement = useCallback(
    (id: string, patch: PlacementPatch) => commitDraft('MOVE', id, patch),
    [commitDraft],
  )
  const setOrientation = useCallback(
    (id: string, orientation: OrientationCode) => commitDraft('ROTATE', id, { orientation }),
    [commitDraft],
  )

  const togglePinned = useCallback(
    (id: string) =>
      setHistory((current) => {
        const base = sceneModel.placementById.get(id)
        if (!base) return current
        const pinned = current.draft.patches.get(id)?.pinned ?? base.pinned
        return commitCommand(sceneModel, current, pinned ? 'UNPIN' : 'PIN', id, { pinned: !pinned })
      }),
    [sceneModel],
  )

  const selected = selectedId ? effectiveScene.placementById.get(selectedId) : undefined

  return {
    sceneModel,
    draft,
    commitDraft, commitGravityMove: commitGravityMoveFn, undo, redo, canUndo: history.past.length > 0, canRedo: history.future.length > 0, stopPlaying,
    updatePlacement,
    placements,
    totalSteps,
    cameraPreset,
    setCameraPreset,
    spinning,
    stopSpin,
    toggleSpin,
    colorMode,
    setColorMode,
    sliceCm,
    setSliceCm,
    step,
    setStep,
    stepForward,
    stepBackward,
    goToStart,
    playing,
    /** Lượt tự phát còn chờ khung hình đầu tiên của khung 3D; nơi dựng canvas gọi `markSceneReady` khi đã vẽ hoặc khi không vẽ được. */
    awaitingScene,
    markSceneReady,
    /** Thời lượng (ms) kiện của bước đang xem bay vào khi bước đó do phát lại đưa tới; vắng là một bước 600 ms. */
    entryMs: entry?.ms,
    cue, completions, showApproved,
    togglePlaying,
    timeScale,
    setTimeScale,
    timing,
    /** Bảng chỉ số và cảnh báo ổn định của bản đang xem. */
    planMetrics,
    selectedId,
    selected,
    select: setSelectedId,
    leftTab,
    setLeftTab,
    setOrientation,
    togglePinned,
  }
}

export type LoadPlanViewerState = ReturnType<typeof useLoadPlanViewer>
