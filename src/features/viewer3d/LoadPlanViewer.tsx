import { startTransition, useCallback, useState } from 'react'
import studioMapUrl from '@/assets/studio/vehicle-studio.bin?url'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { ScenePlacement } from './scene-input'
import type { LoadPlanViewerState } from './useLoadPlanViewer'
import type { PerformanceFlags } from './usePerformanceFlags'
import type { PerfSample } from './scene/PerfProbe'
import type { ManualEditor } from './editor/useManualEditor'
import type { OperationsState } from './operations/useOperations'
import { HudKeepOut } from './operations/HudKeepOut'
import type { Insets } from './scene/frame-fit'
import { useFirstFrameLimit } from './useFirstFrameLimit'
import { ViewerSkeleton } from './ViewerSkeleton'
import { useRevealChrome } from './planner-shell-context'
import { FirstFrame } from './landing/frame-watch'
import { SceneCanvas } from './scene/SceneCanvas'
import { createSceneRig } from './scene/scene-rig'
import { IDLE_DRIVE, type DriveMode } from './drive/useDrive'
import { useDriveView } from './drive/useDriveView'
import { EditorCameraSettle } from './editor/EditorCameraSettle'
import { EditorProxy } from './editor/EditorProxy'
import { EditorFloorGrid } from './editor/EditorGuides'

/** Hình một kiện rời thùng khi dỡ: cố định trong khoảng 400–700 ms của mục 8, không theo hệ số thời gian thật. */
const UNLOAD_MOTION_MS = 700

const ignoreSelection = () => {}

/**
 * Planner composes the shared renderer with its one edit proxy. Kiện bay vào từ cửa sau ở mọi tier (`entryMotion="always"`, trừ giảm
 * chuyển động). Xe luôn bản đủ (`vehicleDetail="full"`): hạ tier lúc phát không đổi
 * cabin, khung gầm sang bản gọn. `entryMs`: kiện của bước do phát lại đưa tới bay vào theo khoảng chờ tới bước sau.
 * Khung chờ (`ViewerSkeleton`) phủ lên tới khung hình đầu tiên (`FirstFrame`) — lúc dịch shader canvas chưa vẽ gì —, và lượt tự phát
 * cũng chờ khung đó; không vẽ được khung hình nào thì `useFirstFrameLimit` thôi chờ.
 */
export function LoadPlanViewer({ state, flags, editor, operations, onPerfSample, vehicleBodyStyle, frameInsets, drive = IDLE_DRIVE }: {
  state: LoadPlanViewerState; flags: PerformanceFlags; editor: ManualEditor; operations: OperationsState
  onPerfSample?: (sample: PerfSample) => void
  /** Kiểu thân của loại đang gắn với xe; vắng thì khung 3D tự chọn dáng theo kích thước. */
  vehicleBodyStyle?: VehicleBodyStyle
  /** Phần khung HUD đang che (`useHudInsets`): camera canh xe vào phần còn trống. */
  frameInsets?: Insets
  /** "Chạy giả định": đang mở thì cảnh theo lượt chạy, không theo mô phỏng xếp / dỡ. */
  drive?: DriveMode
}) {
  const editing = editor.mode === 'edit'
  const [drawn, setDrawn] = useState(false)
  const [rig] = useState(createSceneRig)
  const revealChrome = useRevealChrome()
  const { markSceneReady } = state
  const handleFirstFrame = useCallback(() => { setDrawn(true); markSceneReady() }, [markSceneReady])
  useFirstFrameLimit(!drawn, handleFirstFrame)
  const { pauseFollow } = operations
  const { focusPlacement } = editor
  const handleFocus = useCallback((p: ScenePlacement) => { pauseFollow(); focusPlacement(p) }, [pauseFollow, focusPlacement])
  // Chế độ Xem: bấm chọn kiện trên khung vẽ lại trong một transition, để lượt bấm (dò tia) không gánh cả phần vẽ thẻ kiện và cảnh.
  // Chế độ Chỉnh sửa giữ chọn ngay: tay kéo và proxy của kiện mới chọn phải có trước cú kéo kế tiếp
  const { select } = state
  const handleSelect = useCallback((id: string | null) => startTransition(() => select(id)), [select])
  const { vehicle } = state.sceneModel
  const view = useDriveView({ mode: drive, flags, rig, vehicle, bodyStyle: vehicleBodyStyle, colorMode: state.colorMode, insets: frameInsets, mass: operations.showMass })
  const driving = view.semantics !== undefined
  // Đang chạy giả định: cả xe hàng, không chọn được kiện, không phát lại — mọi trạng thái mô phỏng giữ nguyên để thoát ra là thấy lại
  const whole = editing || driving
  // Hoạt ảnh phát lúc đang chỉnh sửa hay chạy giả định thì bỏ hẳn, không để dành tới lúc quay lại
  const [skippedCue, setSkippedCue] = useState(state.cue && whole ? state.cue : null)
  if (whole && skippedCue !== state.cue) setSkippedCue(state.cue)
  return <><SceneCanvas experience="planner" model={state.sceneModel} placements={state.placements} flags={view.flags}
    preset={state.cameraPreset} focus={editor.focus} selectedId={driving ? null : state.selectedId} onSelect={editing ? select : driving ? ignoreSelection : handleSelect}
    onUserControl={driving ? drive.takeCamera : pauseFollow} onFocus={handleFocus} spinning={state.spinning && !whole} onSpinEnd={state.stopSpin}
    warningSignal={operations.unload.warning}
    colorMode={state.colorMode} sliceCm={whole ? vehicle.innerLengthCm : state.sliceCm}
    step={whole ? state.totalSteps : state.step} semantics={editing ? undefined : view.semantics ?? operations.semantics}
    hiddenId={editing ? state.selectedId : null} obstaclePicking={!whole} animateLoading={!whole && operations.kind === 'loading' && operations.focusStop === null} entryMotion="always"
    entryMs={state.entryMs} vehicleDetail="full"
    centerOfGravity={driving ? view.aboard : operations.showMass ? editing ? state.placements : operations.cargo.placements : undefined}
    dock={operations.showDock && !editing && state.cameraPreset !== 'gam-xe'}
    onPerfSample={onPerfSample} vehicleBodyStyle={vehicleBodyStyle} frameInsets={frameInsets} environmentUrl={studioMapUrl} onShadersSent={revealChrome} rig={rig}
    world={view.world} driving={driving} cue={drawn && !whole && state.cue !== skippedCue ? state.cue : null} unloadMotion={!whole && operations.kind === 'unloading' ? { cursor: operations.unload.cursor,
      placement: operations.unload.ordered[operations.unload.cursor - 1], durationMs: UNLOAD_MOTION_MS } : undefined}>
    {view.body}
    <HudKeepOut />
    {editing ? <EditorCameraSettle /> : null}
    {editing ? <EditorFloorGrid vehicle={vehicle} /> : null}
    {editing && state.selected ? <EditorProxy key={`${state.selected.id}:${editor.plane}`} placement={state.selected} state={state} editor={editor} /> : null}
    {drawn ? null : <FirstFrame onFrame={handleFirstFrame} />}
  </SceneCanvas>
  {drawn ? null : <ViewerSkeleton packageCount={state.sceneModel.placements.length} stopCount={state.sceneModel.stops.length} />}
  </>
}
