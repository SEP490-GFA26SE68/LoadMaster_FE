import { Edges } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Plane, Raycaster, Vector2, Vector3, type Group, type MeshStandardMaterial } from 'three'
import { useT } from '@/lib/i18n'
import { readToken } from '@/lib/tokens'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import type { LoadPlanViewerState } from '../useLoadPlanViewer'
import { placementById } from '../placement-index'
import { holdCamera, type SceneControls } from '../scene/camera-motion'
import { LINE_PROGRAM } from '../scene/line-program'
import { boxCenter, boxSize, toScene } from '../scene/units'
import { axisDirection, draggedPosition } from './drag-math'
import { snapPosition } from './snapping'
import { PLANE_AXES, type ManualEditor } from './useManualEditor'
import type { Axis, GeometryResult } from './geometry'
import { EditorAxisHandles } from './EditorAxisHandles'
import { EditorSpatialFeedback } from './EditorSpatialFeedback'
import { RejectFlash } from './RejectFlash'
import { useReturnSlide } from './useReturnSlide'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { SceneCallout } from '../scene/SceneCallout'
import { SceneTag, type SceneTagTone } from '../scene/SceneTag'

type LabelTone = Extract<SceneTagTone, 'selected' | 'warn' | 'bad'>
const LABEL_TONES: readonly LabelTone[] = ['selected', 'warn', 'bad']
/** Quyết định 3 của V2.3: chỉ lỗi cứng đỏ, chỉ ràng buộc thật hổ phách; dời hợp lệ vẫn là kiện đang chọn bình thường. */
const toneOf = (result: GeometryResult): LabelTone => !result.valid ? 'bad' : result.advisories.length ? 'warn' : 'selected'

/** Exactly one proxy. Native captured gestures bypass instance raycasts after picking. */
export function EditorProxy({ placement, state, editor }: {
  placement: ScenePlacement; state: LoadPlanViewerState; editor: ManualEditor
}) {
  const t = useT()
  const group = useRef<Group>(null)
  const material = useRef<MeshStandardMaterial>(null)
  const cancel = useRef<(() => void) | null>(null)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const setEvents = useThree((s) => s.setEvents)
  const get = useThree((s) => s.get)
  const invalidate = useThree((s) => s.invalidate)
  const labels = useRef<Partial<Record<LabelTone, HTMLSpanElement | null>>>({})
  const reason = useRef<HTMLSpanElement>(null)
  const colorFor = (result: GeometryResult) => {
    // Nhãn neo đổi theo tư thế ngay trong lúc kéo: chỉ bật/tắt DOM, không qua React (mục 7).
    const tone = toneOf(result)
    for (const key of LABEL_TONES) { const el = labels.current[key]; if (el) el.style.display = key === tone ? '' : 'none' }
    // Lý do không đặt được nằm ngay cạnh kiện, không chỉ ở HUD góc khung: câu đầu tiên của constraint engine (đã dịch)
    const text = tone === 'bad' ? result.errors[0] ?? '' : ''
    if (reason.current && reason.current.textContent !== text) reason.current.textContent = text
    return readToken(tone === 'bad' ? '--danger' : tone === 'warn' ? '--warning' : '--success')
  }

  const { innerWidthCm } = state.sceneModel.vehicle
  const reducedMotion = usePrefersReducedMotion()
  const slide = useReturnSlide(group, reducedMotion)
  useLayoutEffect(() => {
    slide.settle(boxCenter(placement, innerWidthCm))
    material.current?.color.set(colorFor(editor.inspect(placement)))
    invalidate()
  })
  useEffect(() => () => { cancel.current?.() }, [])

  // Vị trí gốc của kiện trong phương án: kéo về gần thì hút đúng chỗ cũ (LM-108)
  const home = placementById(state.sceneModel.placements, placement.id)?.position

  /**
   * Bắt đầu kéo. `axis` vắng: kéo thân kiện trên mặt phẳng kéo đang chọn. Có `axis` (nắm mũi tên, LM-108): kiện chỉ chạy theo trục đó —
   * mặt phẳng kéo chứa trục và quay về phía camera, phần dời lấy hình chiếu lên trục.
   */
  /**
   * Mũi tên chĩa gần thẳng về camera thì kéo theo nó không dời được bao nhiêu, và vùng nắm của nó phủ lên giữa kiện: nhường cú bấm cho thân
   * kiện (không dừng lan truyền) để kéo trên mặt phẳng như cũ.
   */
  function handleGrabAxis(axis: Axis, event: ThreeEvent<PointerEvent>) {
    if (Math.abs(event.ray.direction.dot(axisDirection(axis))) > 0.85) return
    handlePointerDown(event, axis)
  }

  function handlePointerDown(event: ThreeEvent<PointerEvent>, axis?: Axis) {
    event.stopPropagation()
    if (placement.pinned || event.button !== 0 || cancel.current) return
    const object = group.current
    if (!object) return
    slide.stop()
    const canvas = gl.domElement
    const controls = get().controls as SceneControls | null
    const pointerId = event.pointerId
    const direction = axis ? axisDirection(axis) : null
    const normal = direction
      ? direction.clone().cross(event.ray.direction).cross(direction).normalize()
      : editor.plane === 'xy' ? new Vector3(0, 1, 0) : editor.plane === 'xz' ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0)
    if (normal.lengthSq() < 1e-6 || Math.abs(event.ray.direction.dot(normal)) < 0.08) {
      editor.preview.publish({ id: placement.id, position: placement.position, result: editor.inspect(placement), sources: [], dragging: false,
        message: t('viewer.editor.wrongView') }, true)
      return
    }
    // Plane passes through the picked surface to avoid a jump at gesture start.
    const plane = new Plane().setFromNormalAndCoplanarPoint(normal, event.point)
    const initialHit = event.point.clone()
    const raycaster = new Raycaster(), pointer = new Vector2(), hit = new Vector3()
    let candidate = placement
    let moved = false
    const previousEnabled = controls?.enabled
    const previousEventsEnabled = get().events.enabled
    if (controls) {
      controls.enabled = false
      // Vị trí của kiện tính từ con trỏ qua camera: camera còn lướt (vừa đổi góc nhìn) thì kiện trôi dù tay đứng yên
      holdCamera(controls)
    }
    setEvents({ enabled: false })
    canvas.setPointerCapture(pointerId)
    canvas.style.setProperty('cursor', 'grabbing')
    editor.preview.publish({ id: placement.id, position: placement.position, result: editor.inspect(placement), sources: [], dragging: true }, true)

    // Chuột báo nhiều lần di chuyển mỗi khung hình: chỉ lần mới nhất được hút, kiểm và vẽ, mỗi khung hình một lần. Thả tay xử lý ngay lần
    // còn chờ rồi mới commit, nên vị trí commit luôn là vị trí cuối của con trỏ.
    let pending: { clientX: number; clientY: number } | null = null
    let frame = 0
    function handleMove(e: PointerEvent) {
      if (e.pointerId !== pointerId) return
      e.preventDefault()
      pending = { clientX: e.clientX, clientY: e.clientY }
      if (frame === 0) frame = requestAnimationFrame(flushMove)
    }
    function flushMove() {
      frame = 0
      const e = pending
      pending = null
      if (e) applyMove(e)
    }
    function applyMove(e: { clientX: number; clientY: number }) {
      const rect = canvas.getBoundingClientRect()
      pointer.set((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1)
      raycaster.setFromCamera(pointer, camera)
      if (!raycaster.ray.intersectPlane(plane, hit)) return
      const delta = hit.clone().sub(initialHit)
      // Theo trục: chỉ giữ phần dời dọc trục, hai trục kia đứng yên
      if (direction) { const along = delta.dot(direction); delta.copy(direction).multiplyScalar(along) }
      const requested = draggedPosition(placement.position, delta)
      const axes = axis ? [axis] : PLANE_AXES[editor.plane]
      const snapped = editor.snapping ? snapPosition(placement, requested, state.placements, state.sceneModel.vehicle, axes, home)
        : { position: requested, sources: [], targets: [] }
      moved = true
      // Con trỏ chạy trong cùng một ô hút: tư thế không đổi, không kiểm lại và không vẽ lại
      const same = candidate.position.x === snapped.position.x && candidate.position.y === snapped.position.y && candidate.position.z === snapped.position.z
      if (same && candidate !== placement) return
      candidate = { ...placement, position: snapped.position }
      const result = editor.inspect(candidate)
      object!.position.set(...boxCenter(candidate, innerWidthCm))
      material.current?.color.set(colorFor(result))
      editor.preview.publish({ id: placement.id, position: candidate.position, result, sources: snapped.sources, targets: snapped.targets, dragging: true })
      invalidate()
    }
    function finish(commit: boolean) {
      cancel.current = null
      if (frame !== 0) cancelAnimationFrame(frame)
      frame = 0
      if (commit && pending) applyMove(pending)
      pending = null
      // A synthetic click follows pointerup even after a long drag. Do not let it
      // select an occluder under an invalid ghost when that ghost returns home.
      if (moved) {
        const releaseClick = () => canvas.removeEventListener('click', swallowClick, true)
        function swallowClick(e: MouseEvent) { e.stopImmediatePropagation(); releaseClick() }
        canvas.addEventListener('click', swallowClick, true)
        window.setTimeout(releaseClick, 400)
      }
      canvas.removeEventListener('pointermove', handleMove)
      canvas.removeEventListener('pointerup', handleUp)
      canvas.removeEventListener('pointercancel', handleCancel)
      canvas.removeEventListener('lostpointercapture', handleCancel)
      window.removeEventListener('blur', handleCancel)
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('pointerdown', handleSecondPointer, true)
      if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId)
      if (controls && previousEnabled !== undefined) controls.enabled = previousEnabled
      setEvents({ enabled: previousEventsEnabled })
      canvas.style.removeProperty('cursor')
      const accepted = commit && moved && editor.commitMove(placement.id, candidate.position)
      if (!accepted) {
        // Thả sai chỗ thì trượt về chỗ cũ để mắt theo được; huỷ cú kéo (Esc) hay chưa dời gì thì đứng ngay ở đó
        if (commit && moved) slide.slideTo(boxCenter(placement, innerWidthCm))
        else object!.position.set(...boxCenter(placement, innerWidthCm))
        material.current?.color.set(colorFor(editor.inspect(placement)))
      }
      if (!commit || !moved) editor.preview.publish(null, true)
      invalidate()
    }
    function handleUp(e: PointerEvent) { if (e.pointerId === pointerId) finish(true) }
    function handleCancel() { finish(false) }
    function handleKey(e: KeyboardEvent) { if (e.key === 'Escape') { e.preventDefault(); finish(false) } }
    function handleSecondPointer(e: PointerEvent) { if (e.pointerId !== pointerId) finish(false) }
    cancel.current = handleCancel
    canvas.addEventListener('pointermove', handleMove)
    canvas.addEventListener('pointerup', handleUp)
    canvas.addEventListener('pointercancel', handleCancel)
    canvas.addEventListener('lostpointercapture', handleCancel)
    window.addEventListener('blur', handleCancel)
    window.addEventListener('keydown', handleKey)
    window.addEventListener('pointerdown', handleSecondPointer, true)
  }

  return (
    <>
    <EditorSpatialFeedback placement={placement} state={state} editor={editor} />
    <RejectFlash store={editor.preview} placements={state.placements} innerWidthCm={innerWidthCm} reducedMotion={reducedMotion} />
    <group ref={group} name="editor-proxy" position={boxCenter(placement, innerWidthCm)}>
      <EditorAxisHandles size={boxSize(placement)} disabled={placement.pinned} onGrab={handleGrabAxis} />
      <mesh scale={boxSize(placement)} onPointerDown={(event) => handlePointerDown(event)} onClick={(e) => e.stopPropagation()}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial ref={material} transparent opacity={0.85} roughness={0.8} />
        <Edges color={readToken('--bg')} raycast={() => null} {...LINE_PROGRAM} />
      </mesh>
      <SceneCallout position={[0, toScene(placement.heightCm) / 2, 0]} offset={[-130, -96]} width={190} anchor>
        {LABEL_TONES.map((tone) => <span key={tone} ref={(el) => { labels.current[tone] = el }} className="inline-block" style={{ display: 'none' }}>
          <SceneTag tone={tone} code={placement.id}
            title={t(tone === 'bad' ? 'viewer.selectionLabel.cannotPlace' : 'viewer.selectionLabel.selected', { stop: placement.stop })}>
            {tone === 'bad' ? <span ref={reason} data-editor-reason className="line-clamp-3 max-w-[11rem] whitespace-normal text-red-200 empty:hidden" /> : null}
          </SceneTag>
        </span>)}
      </SceneCallout>
    </group>
    </>
  )
}
