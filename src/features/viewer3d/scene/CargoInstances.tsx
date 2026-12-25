import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BackSide, BoxGeometry, InstancedBufferAttribute, type InstancedMesh } from 'three'
import type { ColorMode } from '@/features/viewer3d/viewer-types'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'

import type { ColorContext } from '../colors'
import { createInstanceLayout } from './instance-layout'
import { useCargoMatrices } from './useCargoMatrices'
import type { AnimationQuality } from '../usePerformanceFlags'
import { useCargoColors } from './useCargoColors'
import type { SceneSemantics } from '../operations/scene-semantics'
import { CARGO_SURFACE_KEY, cargoSurfacePatch, createCargoSurface } from './cargo-surface'
import { cargoSurface } from './cargo-marks'
import { CargoFeedback } from './CargoFeedback'
import type { CargoInterior } from './cargo-entry'
import { useStopPulse } from './useStopPulse'
import type { SceneCue } from '../scene-cue'
import { animated, useSpring } from '@react-spring/three'

type Props = {
  placements: readonly ScenePlacement[]
  innerWidthCm: number
  colorMode: ColorMode
  colorContext: ColorContext
  sliceCm: number
  step: number
  selectedId: string | null
  onSelect: (id: string | null) => void
  onFocus?: (p: ScenePlacement) => void
  /** Nhận con trỏ (rê xem tên, bấm chọn, nhấn đúp tập trung). Tắt lúc chạy giả định: không dò tia trên cả nghìn kiện mỗi lần rê. */
  pickable?: boolean
  outlines: boolean
  outlineColor: string
  reducedMotion: boolean
  animationQuality?: AnimationQuality
  hiddenId?: string | null
  semantics?: SceneSemantics
  xraySelection?: boolean
  surfaceDetail?: boolean
  warningSignal?: number
  /** Lòng thùng: có thì bước phát lại ở chất lượng `full` đưa kiện vào từ cửa sau (`cargo-entry.ts`). */
  entry?: CargoInterior | null
  /** Thời lượng đường vào (ms) khi Planner đang phát; vắng là một bước 600 ms (`useCargoMatrices`). */
  entryMs?: number
  /** Điểm giao vừa xếp xong thì kiện của nó sáng một nhịp (`useStopPulse`). */
  cue?: SceneCue | null
}

/**
 * Three cargo draws at most: solid, ghost, inverted hull (general outlines and unload blockers share it). One selected outline. Cả ba lưới
 * luôn có mặt trong cảnh để shader của chúng được dịch trước khung đầu (`ShaderWarmup`); lưới không có gì để hiện thì không tốn lượt vẽ nào.
 */
export function CargoInstances({
  placements, innerWidthCm, colorMode, colorContext, sliceCm, step, selectedId, onSelect, onFocus,
  outlines, outlineColor, reducedMotion, animationQuality = 'full', hiddenId, semantics, xraySelection = false, surfaceDetail = false, warningSignal = 0,
  entry = null, entryMs, pickable = true, cue = null,
}: Props) {
  const opaque = useRef<InstancedMesh>(null)
  const dim = useRef<InstancedMesh>(null)
  const hull = useRef<InstancedMesh>(null)
  const meshes = useMemo(() => ({ opaque, dim, hull }), [])
  const layout = useMemo(() => createInstanceLayout(placements), [placements])
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const [warningSpring, warningApi] = useSpring(() => ({ opacity: 1 }))
  useEffect(() => {
    if (!warningSignal) return
    void warningApi.start({ from: { opacity: 0.25 }, to: { opacity: 1 }, config: { duration: reducedMotion ? 100 : 200 }, onChange: () => invalidate() })
  }, [warningSignal, warningApi, invalidate, reducedMotion])
  const geometry = useMemo(() => new BoxGeometry(1, 1, 1), [])
  useLayoutEffect(() => {
    geometry.setAttribute('packageStop', new InstancedBufferAttribute(new Float32Array(layout.instanceToPlacementId.map((id) =>
      layout.placementById.get(id)!.stop)), 1))
    geometry.setAttribute('packageSurface', new InstancedBufferAttribute(new Float32Array(layout.instanceToPlacementId.flatMap((id) =>
      cargoSurface(layout.placementById.get(id)!))), 4))
  }, [geometry, layout])
  const surface = useMemo(() => surfaceDetail ? createCargoSurface() : null, [surfaceDetail])
  const pulse = useStopPulse(cue, surfaceDetail && !reducedMotion)
  const patchSurface = useMemo(() => cargoSurfacePatch(pulse), [pulse])
  useEffect(() => () => surface?.dispose(), [surface])
  const selected = selectedId && selectedId !== hiddenId ? layout.placementById.get(selectedId) : undefined
  const count = layout.instanceToPlacementId.length
  const [hoverId, setHoverId] = useState<string | null>(null)
  if (!pickable && hoverId !== null) setHoverId(null)
  const current = layout.placementById.get(semantics?.currentId ?? '')
  const next = layout.placementById.get(semantics?.nextId ?? '')
  const hover = layout.placementById.get(hoverId ?? '')
  const visible = (p: ScenePlacement | undefined) => p && p.id !== hiddenId && (!semantics || semantics.appearanceById.get(p.id)?.visibility !== 'hidden')

  useCargoMatrices({ meshes, layout, placements, innerWidthCm, step, sliceCm, outlines, reducedMotion, animationQuality, hiddenId, semantics, entry, entryMs })
  useCargoColors(meshes, layout, colorMode, colorContext, outlineColor, semantics)

  useEffect(() => () => {
    geometry.dispose()
    gl.domElement.style.removeProperty('cursor')
  }, [geometry, gl])

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    const id = event.instanceId === undefined ? undefined : layout.instanceToPlacementId[event.instanceId]
    if (id) onSelect(id)
  }
  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType === 'touch' || e.buttons) return
    e.stopPropagation()
    setHoverId(e.instanceId === undefined ? null : layout.instanceToPlacementId[e.instanceId] ?? null)
    gl.domElement.style.setProperty('cursor', 'pointer')
  }
  const handleOut = () => { setHoverId(null); gl.domElement.style.removeProperty('cursor') }
  const handleFocus = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    const id = e.instanceId === undefined ? undefined : layout.instanceToPlacementId[e.instanceId]
    if (id) { onSelect(id); onFocus?.(layout.placementById.get(id)!) }
  }

  const pointer = pickable ? { onClick: handleClick, onDoubleClick: handleFocus, onPointerMove: handleOver, onPointerDown: handleOut,
    onPointerOver: handleOver, onPointerOut: handleOut } : undefined

  return (
    <group>
      <instancedMesh
        name="cargo-opaque"
        key={`opaque-${count}`}
        ref={opaque}
        args={[undefined, undefined, count]}
        geometry={geometry}
        frustumCulled={false}
        castShadow
        receiveShadow
        {...pointer}
      >
        {surfaceDetail ? <meshStandardMaterial map={surface} onBeforeCompile={patchSurface} customProgramCacheKey={() => CARGO_SURFACE_KEY} roughness={0.86} metalness={0.02} /> : <meshLambertMaterial />}
      </instancedMesh>
      <instancedMesh
        name="cargo-dim"
        key={`dim-${count}`}
        ref={dim}
        args={[undefined, undefined, count]}
        geometry={geometry}
        frustumCulled={false}
        {...pointer}
      >
        {surfaceDetail ? <meshStandardMaterial transparent opacity={0.22} depthWrite={false} roughness={0.9} />
          : <meshLambertMaterial transparent opacity={0.22} depthWrite={false} />}
      </instancedMesh>
      <instancedMesh name="cargo-hull" key={`hull-${count}`} ref={hull} args={[undefined, undefined, count]} geometry={geometry} frustumCulled={false}>
        <animated.meshBasicMaterial side={BackSide} toneMapped={false} transparent opacity={warningSpring.opacity} />
      </instancedMesh>
      {visible(selected) && selected?.id !== current?.id ? <CargoFeedback key="feedback-selected" placement={selected!} innerWidthCm={innerWidthCm} role="selected" reducedMotion={reducedMotion} xray={xraySelection} /> : null}
      {visible(current) ? <CargoFeedback key="feedback-current" placement={current!} innerWidthCm={innerWidthCm} role="current" reducedMotion={reducedMotion}
        xray={xraySelection || Boolean(semantics?.blockers.length && semantics.inspectionId === current!.id)} /> : null}
      {visible(next) && next?.id !== selected?.id ? <CargoFeedback key="feedback-next" placement={next!} innerWidthCm={innerWidthCm} role="next" reducedMotion={reducedMotion} /> : null}
      {visible(hover) && hover?.id !== selectedId && hover?.id !== current?.id && hover?.id !== next?.id ? <CargoFeedback key="feedback-hover" placement={hover!} innerWidthCm={innerWidthCm} role="hover" reducedMotion /> : null}
    </group>
  )
}
