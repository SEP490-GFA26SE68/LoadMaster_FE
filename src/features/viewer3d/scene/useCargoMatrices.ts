import { useSpring } from '@react-spring/three'
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { DynamicDrawUsage, type InstancedMesh } from 'three'
import { freeFallDropM } from '@/domain/handling'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import type { AnimationQuality } from '../usePerformanceFlags'
import { cargoBounds, drawInstances, HULL_PADDING, writeCargoMatrix } from './cargo-buffers'
import type { CargoInterior } from './cargo-entry'
import { REDUCED_DROP_HEIGHT, stepMotionConfig, stepMotionFor, stepMotionOffset, type StepMotion } from './cargo-step-motion'
import { toScene } from './units'
import { cargoVisibility, sameGeometry, shownCount, type InstanceLayout } from './instance-layout'
import type { SceneSemantics } from '../operations/scene-semantics'

export type CargoMeshes = {
  opaque: RefObject<InstancedMesh | null>
  dim: RefObject<InstancedMesh | null>
  hull: RefObject<InstancedMesh | null>
}
type CachedSlot = { placement: ScenePlacement; visibility: ReturnType<typeof cargoVisibility>; hullVisible: boolean }

/** Kiện đang rơi tự do sau khi mất chỗ đỡ lúc chỉnh tay: quãng rơi còn lại, đơn vị cảnh (= m). */
type FallingItem = { id: string; height: number }

/** Keep high frequency spring writes outside React. Only changed GPU slots upload. */
export function useCargoMatrices({
  meshes, layout, placements, innerWidthCm, step, sliceCm, outlines, reducedMotion, animationQuality, hiddenId, semantics, entry = null, entryMs,
}: {
  meshes: CargoMeshes
  layout: InstanceLayout
  placements: readonly ScenePlacement[]
  /** Bề rộng lòng thùng đang vẽ: phép đổi trục ngang đo từ vách trái (`units.ts`), nên đổi xe là mọi kiện đổi chỗ trong scene. */
  innerWidthCm: number
  step: number
  sliceCm: number
  outlines: boolean
  reducedMotion: boolean
  animationQuality: AnimationQuality
  hiddenId?: string | null
  semantics?: SceneSemantics
  /** Lòng thùng: có thì bước phát lại ở chất lượng `full` đưa kiện vào từ cửa sau (`cargo-entry.ts`); vắng thì rơi ngắn tại chỗ. */
  entry?: CargoInterior | null
  /**
   * Thời lượng đường vào (ms) của bước mới khi Planner đang phát (`playbackEntryMs`); vắng là 600 ms. Đọc qua ref lúc bước đổi: số này
   * đổi cùng bước nên không phải lý do để vẽ lại ma trận hay dừng hoạt ảnh đang chạy.
   */
  entryMs?: number
}) {
  const invalidate = useThree((state) => state.invalidate)
  const cache = useRef<CachedSlot[]>([])
  const previousMeshes = useRef<Array<InstancedMesh | null>>([])
  const previousStep = useRef(step)
  const animation = useRef<StepMotion | null>(null)
  const previousEntry = useRef(entry)
  const previousWidth = useRef(innerWidthCm)
  const entryMsRef = useRef(entryMs)
  useLayoutEffect(() => { entryMsRef.current = entryMs }, [entryMs])
  /** Kiện rơi theo trọng lực khi chỉnh tay và mốc buông (`performance.now()`), đặt lại mỗi lần vẽ */
  const falling = useRef<{ items: Map<string, FallingItem>; startedAt: number }>({ items: new Map(), startedAt: 0 })
  /** Drop spring: dùng cho 1 item mới (playback step forward) */
  const [spring, api] = useSpring(() => ({ t: 1 }))
  /** Snapshot position của các placement trước lần render — để detect item nào đã dịch chuyển xuống */
  const previousPositions = useRef<Map<string, { z: number }>>(new Map())
  /** Đổi phương án (layout mới) thì không coi chênh `z` giữa hai phương án là kiện rơi */
  const previousLayout = useRef(layout)
  /** Placements của lần vẽ trước: không đổi (bước phát lại, chọn kiện) thì không kiện nào rơi và ảnh chụp vị trí vẫn đúng */
  const previousPlacements = useRef<readonly ScenePlacement[] | null>(null)

  useLayoutEffect(() => {
    const opaque = meshes.opaque.current
    const dim = meshes.dim.current
    const hull = meshes.hull.current
    if (!opaque || !dim) return
    const currentMeshes = [opaque, dim, hull]
    const recreated = currentMeshes.some((mesh, index) => mesh !== previousMeshes.current[index])
    const interruptedId = animation.current?.id
    animation.current = null
    api.stop()
    api.set({ t: 1 })
    const placementCountChanged = cache.current.length !== placements.length
    // Đổi bề rộng lòng thùng mà kiện giữ nguyên hình học: mọi slot vẫn phải ghi lại
    const moved = recreated || innerWidthCm !== previousWidth.current
    let geometryChanged = moved || placementCountChanged || entry !== previousEntry.current
    previousEntry.current = entry
    previousWidth.current = innerWidthCm

    // Kiện rơi theo trọng lực khi chỉnh tay (LM-108): `z` giảm so với lần vẽ trước thì rơi từ chỗ cũ xuống chỗ mới. Kiện đang kéo
    // (`hiddenId`, proxy thay nó) đã hiện đúng chỗ nên không rơi lại; đổi phương án thì không phải rơi. Reduced motion: đặt thẳng.
    const newSettles = new Map<string, FallingItem>()
    if (layout !== previousLayout.current) previousPositions.current = new Map()
    previousLayout.current = layout
    const placementsChanged = placements !== previousPlacements.current
    previousPlacements.current = placements
    if (placementsChanged && !reducedMotion && animationQuality !== 'none' && previousPositions.current.size > 0) {
      for (const placement of placements) {
        const prev = previousPositions.current.get(placement.id)
        if (placement.id === hiddenId || !prev || placement.position.z >= prev.z - 0.5) continue
        // Chất lượng thấp chỉ rơi một quãng ngắn như kiện mới xếp, không vẽ cả quãng rơi
        const fall = toScene(prev.z - placement.position.z)
        const height = animationQuality === 'full' ? fall : Math.min(fall, REDUCED_DROP_HEIGHT)
        newSettles.set(placement.id, { id: placement.id, height })
      }
    }
    // Vẽ lại giữa lúc rơi mà không có kiện rơi mới thì để kiện đang rơi rơi tiếp; đổi phương án thì bỏ
    if (newSettles.size > 0) falling.current = { items: newSettles, startedAt: performance.now() }
    else if (previousPositions.current.size === 0) falling.current.items.clear()

    const nextCache = layout.instanceToPlacementId.map((id, index): CachedSlot => {
      const placement = layout.placementById.get(id)!
      const semantic = semantics?.appearanceById.get(id)
      let visibility = semantic?.visibility ?? cargoVisibility(placement, step, sliceCm)
      if (id === hiddenId) visibility = 'hidden'
      else if (visibility === 'opaque' && placement.position.x + placement.lengthCm > sliceCm) visibility = 'dim'
      const hullVisible = visibility === 'opaque' && (outlines || semantic?.tone === 'blocker')
      const before = cache.current[index]
      const geometryDiffers = before?.placement !== placement && (before?.placement.id !== id || !sameGeometry(before?.placement, placement))
      geometryChanged ||= geometryDiffers
      if (moved || geometryDiffers || before?.visibility !== visibility || before?.hullVisible !== hullVisible || interruptedId === id) {
        // Nếu item này đang trong settle animation, bắt đầu từ vị trí cao hơn
        const settle = newSettles.get(id)
        const yOffset = settle ? settle.height : 0
        writeCargoMatrix(opaque, index, placement, innerWidthCm, visibility === 'opaque', yOffset)
        writeCargoMatrix(dim, index, placement, innerWidthCm, visibility === 'dim', yOffset)
        if (hull) writeCargoMatrix(hull, index, placement, innerWidthCm, hullVisible, yOffset, HULL_PADDING)
      }
      // Slot không đổi giữ nguyên object cũ: bước phát lại chỉ đổi vài slot, không cấp phát lại cả nghìn slot
      if (before?.placement === placement && before.visibility === visibility && before.hullVisible === hullVisible) return before
      return { placement, visibility, hullVisible }
    })
    if (geometryChanged) {
      const bounds = cargoBounds(placements, innerWidthCm, entry)
      for (const mesh of currentMeshes) {
        if (!mesh) continue
        mesh.boundingSphere = bounds
        mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      }
    }
    cache.current = nextCache
    previousMeshes.current = currentMeshes
    drawInstances(opaque, shownCount(nextCache, (slot) => slot.visibility === 'opaque'))
    drawInstances(dim, shownCount(nextCache, (slot) => slot.visibility === 'dim'))
    if (hull) drawInstances(hull, shownCount(nextCache, (slot) => slot.hullVisible))
    // Ảnh chụp vị trí cho lần vẽ sau: chỉ dựng lại khi placements đổi (giữ nguyên thì ảnh chụp cũ vẫn đúng)
    if (placementsChanged || previousPositions.current.size === 0) {
      const nextPositions = new Map<string, { z: number }>()
      for (const p of placements) nextPositions.set(p.id, { z: p.position.z })
      previousPositions.current = nextPositions
    }

    // Restore the interrupted box before starting another. Scrubs never leave
    // a floating instance, even when 10× playback interrupts the spring.
    if (step === previousStep.current + 1 && !reducedMotion && animationQuality !== 'none') {
      const placement = placements.find((p) => p.step === step)
      if (placement && placement.id !== hiddenId && (!semantics || semantics.appearanceById.get(placement.id)?.visibility === 'opaque')) {
        const motion = stepMotionFor(placement.id, animationQuality, entry)
        animation.current = motion
        const index = layout.placementIdToInstance.get(placement.id)!
        const beyond = cargoVisibility(placement, step, sliceCm) === 'dim'
        const [dx, dy] = stepMotionOffset(motion, placement, 0)
        writeCargoMatrix(beyond ? dim : opaque, index, placement, innerWidthCm, true, dy, 0, dx)
        if (hull && !beyond && outlines) writeCargoMatrix(hull, index, placement, innerWidthCm, true, dy, HULL_PADDING, dx)
        invalidate()
        void api.start({ from: { t: 0 }, to: { t: 1 }, config: stepMotionConfig(motion, entryMsRef.current) })
      }
    }

    previousStep.current = step
    invalidate()
  }, [meshes, layout, placements, innerWidthCm, step, sliceCm, outlines, reducedMotion, animationQuality, hiddenId, semantics, entry, api, invalidate])

  useFrame(() => {
    const opaque = meshes.opaque.current
    const dim = meshes.dim.current
    if (!opaque || !dim) return
    const t = spring.t.get()
    let needsInvalidate = false

    // Drop animation: item mới được thêm vào (playback step)
    const active = animation.current
    if (active) {
      const placement = layout.placementById.get(active.id)
      const index = layout.placementIdToInstance.get(active.id)
      if (!placement || index === undefined) {
        animation.current = null
      } else {
        const [dx, dy] = stepMotionOffset(active, placement, t)
        const beyond = cargoVisibility(placement, step, sliceCm) === 'dim'
        writeCargoMatrix(beyond ? dim : opaque, index, placement, innerWidthCm, true, dy, 0, dx)
        if (meshes.hull.current && !beyond && outlines) {
          writeCargoMatrix(meshes.hull.current, index, placement, innerWidthCm, true, dy, HULL_PADDING, dx)
        }
        if (t >= 1) animation.current = null
        else needsInvalidate = true
      }
    }

    // Rơi tự do (Spec vật lý 10.1): z(t) = z₀ − ½·g·t², mỗi kiện chạm mặt đỡ ở √(2h/g) của riêng nó và dừng ngay, không nảy
    const { items: fallingItems, startedAt } = falling.current
    if (fallingItems.size > 0) {
      const dropped = freeFallDropM((performance.now() - startedAt) / 1000)
      let airborne = false
      for (const [id, item] of fallingItems) {
        const placement = layout.placementById.get(id)
        const index = layout.placementIdToInstance.get(id)
        const slot = index === undefined ? undefined : cache.current[index]
        if (!placement || index === undefined || !slot || slot.visibility === 'hidden') continue
        const offset = Math.max(0, item.height - dropped)
        airborne ||= offset > 0
        // Rơi trong đúng lưới đang vẽ kiện đó: lưới kia chỉ vẽ tới chỗ cuối còn hiện của nó, ghi sang đó là kiện biến mất
        writeCargoMatrix(slot.visibility === 'dim' ? dim : opaque, index, placement, innerWidthCm, true, offset)
        if (meshes.hull.current && slot.hullVisible) {
          writeCargoMatrix(meshes.hull.current, index, placement, innerWidthCm, true, offset, HULL_PADDING)
        }
      }
      if (airborne) needsInvalidate = true
      else fallingItems.clear()
    }

    if (needsInvalidate) invalidate()
  })
}
