import { Canvas } from '@react-three/fiber'
import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { RearDoorCue } from '../operations/OperationsCues'
import { CargoMassDescription, CargoMassMarker } from '../operations/CargoMassMarker'
import { UnloadMotion } from '../operations/UnloadMotion'
import { ExtractionCorridor } from '../operations/ExtractionCorridor'
import { createColorContext } from '../colors'
import { useCanvasReload } from './useCanvasReload'
import { CameraRig } from './CameraRig'
import { CargoInstances } from './CargoInstances'
import { cargoStepQuality } from './cargo-step-motion'
import { ObstacleInstances } from './ObstacleInstances'
import { ObstacleCallout } from './ObstacleCallout'
import { ObstacleDescriptions } from '../overlays/ObstacleLegend'
import { Container } from './Container'
import { TruckCab } from './TruckCab'
import { VehicleEnvironment } from './VehicleEnvironment'
import { VehicleFrame } from './VehicleFrame'
import { DockYard } from './DockYard'
import { GroundPlane } from './GroundPlane'
import { groundFootprintOf } from './ground-footprint'
import { sceneMaterials } from './materials'
import { SceneLighting } from './SceneLighting'
import { PerfProbe, type PerfSample } from './PerfProbe'
import { RestDpr } from './RestDpr'
import { containerCenter } from './units'
import { ContextLossWatch } from './context-loss'
import { createViewerPointerEvents } from './pointer-events'
import { ContextLostOverlay } from '../overlays/ContextLostOverlay'
import { createSceneChannel, SceneChannelContent } from './SceneChannel'
import type { SceneCanvasProps } from './scene-canvas-props'

export type { SceneCanvasProps } from './scene-canvas-props'

const CANVAS_STYLE = { position: 'absolute', inset: 0 } as const
const STATIC_CANVAS_STYLE = { ...CANVAS_STYLE, pointerEvents: 'none', touchAction: 'pan-y' } as const
/**
 * Khung không nhận thao tác (trang giới thiệu) không đo lại khi trang cuộn: R3F mặc định đo cả lúc cuộn, mỗi lần cuộn dừng là `top` đổi,
 * `setSize` chạy và cảnh vẽ thêm một khung dù không có gì đổi (kể cả khi khung đã khuất). Đổi cỡ vẫn đo qua ResizeObserver như cũ; không
 * gì trong viewer3d đọc `size.top` / `size.left` (sự kiện con trỏ dùng `offsetX` / `offsetY`).
 */
const NO_SCROLL_RESIZE = { scroll: false } as const

/** Cấu hình renderer: hằng số, không tạo object mới mỗi lần khung 3D vẽ lại. */
const GL_OPTIONS = { antialias: true, alpha: true, powerPreference: 'high-performance' } as const
const CAMERA_POSITION: [number, number, number] = [8.5, 5.2, 7]

/** Độ sáng thêm của thùng ở xem trước form xe (`sceneMaterials`). */
const SPEC_VIEW_LIFT = 2.2
/** Nhịp nghỉ của `PerfProbe` khi cảnh đứng yên: chính sách chất lượng đếm quãng nghỉ để nâng thử tier. */
const REST_SAMPLE = { frameTimeMs: null, idle: true } as const

/** Shared renderer; experience wrappers own controls/workflows, not another scene engine. */
export function SceneCanvas({
  experience, model, vehicleBodyStyle, placements, flags, preset, focus, onUserControl, spinning = false, onSpinEnd, selectedId, onSelect, onFocus, warningSignal = 0,
  colorMode = 'diem-giao', sliceCm = model.vehicle.innerLengthCm, step, semantics, hiddenId, entryMs, vehicleDetail: vehicleDetailOverride,
  animateLoading = true, entryMotion = false, decoration = true, xraySelection, centerOfGravity, dock = false, unloadMotion, onPerfSample, obstaclePicking = true,
  frameVehicle, fitRequest, highlightedObstacleId, onObstacleSelect, specView = false, frameInsets, interactive = true, frameZoom = 1,
  fov = 38, framePoints, vehicleRef, vehicleChildren, doorsClosed = false, children,
}: SceneCanvasProps) {
  const materials = useMemo(() => sceneMaterials(specView ? SPEC_VIEW_LIFT : 1), [specView])
  // Màu theo kiện gốc chỉ đọc placements của phương án: giữ nguyên khi nơi gọi dựng lại object model mà placements không đổi
  const modelPlacements = model.placements
  const colorContext = useMemo(() => createColorContext({ placements: modelPlacements }), [modelPlacements])
  const camera = useMemo(() => ({ fov, near: 0.1, far: 160, position: CAMERA_POSITION }), [fov])
  const [cx, cy, cz] = containerCenter(model.vehicle)
  const visibleSelection = placements.find((p) => p.id === selectedId && p.id !== hiddenId && semantics?.appearanceById.get(p.id)?.visibility !== 'hidden')
  const selected = visibleSelection ?? placements.find((p) => p.id === semantics?.currentId && p.id !== hiddenId && semantics?.appearanceById.get(p.id)?.visibility !== 'hidden')
  const inspected = placements.find((p) => p.id === semantics?.inspectionId)
  const { onPerformanceSample } = flags
  const [obstacleId, setObstacleId] = useState<string | null>(null)
  const controlled = highlightedObstacleId !== undefined
  const obstacle = obstaclePicking && !controlled ? model.vehicle.obstacles.find((o) => o.id === obstacleId) : undefined
  const handleSelect = useCallback((id: string | null) => {
    if (controlled) onObstacleSelect?.(null)
    else setObstacleId(null)
    onSelect(id)
  }, [controlled, onObstacleSelect, onSelect])
  const handleObstacle = useCallback((id: string) => {
    if (controlled) onObstacleSelect?.(highlightedObstacleId === id ? null : id)
    else setObstacleId((current) => current === id ? null : id)
  }, [controlled, highlightedObstacleId, onObstacleSelect])
  const handleSample = useCallback((sample: PerfSample) => {
    onPerformanceSample(sample)
    onPerfSample?.(sample)
  }, [onPerformanceSample, onPerfSample])
  const handleRest = useCallback(() => onPerformanceSample(REST_SAMPLE), [onPerformanceSample])
  const handleMissed = useCallback(() => handleSelect(null), [handleSelect])
  const [channel] = useState(createSceneChannel)
  const { contextLost, canvasKey, handleContextLost, handleReloadCanvas } = useCanvasReload()
  const landing = experience === 'landing'
  // Chốt một lần lúc mở: đổi tier giữa chừng không được làm camera canh lại khung
  const [opening] = useState(() => experience === 'planner' && flags.animationQuality === 'full')
  // Phần tĩnh của cảnh (thùng, mặt đất, cabin, vật cản, cửa sau, dải vùng, camera) là element giữ nguyên qua bước phát lại và chọn kiện:
  // React bỏ qua cả nhánh khi element không đổi, R3F không đối chiếu lại các mesh, `Line` và `<Html>` của chúng mỗi lần khung 3D vẽ lại
  const { vehicle } = model
  const { decoration: detail, reducedMotion, shadows } = flags
  const vehicleDetail = vehicleDetailOverride ?? flags.vehicleDetail
  const cargoQuality = cargoStepQuality(flags.animationQuality, { animate: animateLoading, entryMotion, reducedMotion })
  const container = useMemo(() => <Container vehicle={vehicle} bodyStyle={vehicleBodyStyle} materials={materials} detail={detail} reducedMotion={reducedMotion}
    doorOpening={specView} edgeOpacity={specView ? 0.6 : undefined} doorsClosed={doorsClosed} />, [vehicle, vehicleBodyStyle, materials, detail, reducedMotion, specView, doorsClosed])
  const ground = useMemo(() => decoration && !landing ? <GroundPlane footprint={groundFootprintOf(vehicle, vehicleBodyStyle)}
    contact={shadows ? 'soft' : 'full'} /> : null, [decoration, landing, vehicle, vehicleBodyStyle, shadows])
  const dockYard = useMemo(() => dock ? <DockYard vehicle={vehicle} bodyStyle={vehicleBodyStyle} /> : null, [dock, vehicle, vehicleBodyStyle])
  const cab = useMemo(() => decoration ? <TruckCab vehicle={vehicle} bodyStyle={vehicleBodyStyle} materials={materials} shadows={shadows}
    detail={vehicleDetail} /> : null, [decoration, vehicle, vehicleBodyStyle, materials, shadows, vehicleDetail])
  const obstacleParts = useMemo(() => <ObstacleInstances obstacles={vehicle.obstacles} innerWidthCm={vehicle.innerWidthCm} picking={obstaclePicking} onSelect={handleObstacle}
    highlightedId={highlightedObstacleId ?? null} />, [vehicle.obstacles, vehicle.innerWidthCm, obstaclePicking, handleObstacle, highlightedObstacleId])
  // Form xe đã có nhãn "Cửa rộng × cao" ngay trên ô cửa; cửa đã đóng (xe rời kho ở trang giới thiệu) thì không còn hướng dỡ để chỉ
  const doorCue = useMemo(() => specView || doorsClosed ? null : <RearDoorCue vehicle={vehicle} />, [specView, doorsClosed, vehicle])
  const cameraRig = useMemo(() => <CameraRig preset={preset} reducedMotion={reducedMotion} vehicle={frameVehicle ?? vehicle} bodyStyle={vehicleBodyStyle} fit fitRequest={fitRequest}
    specFrame={specView} tightFrame={experience === 'planner'} opening={opening} frameInsets={frameInsets} focus={focus} vehicleDecoration={decoration} zoom={frameZoom} framePoints={framePoints} jumpFirst={landing}
    onUserControl={onUserControl} spinning={spinning} onSpinEnd={onSpinEnd} />, [preset, reducedMotion, frameVehicle, vehicle, vehicleBodyStyle, fitRequest, specView, experience, opening,
    frameInsets, focus, decoration, frameZoom, framePoints, landing, onUserControl, spinning, onSpinEnd])
  const otherParts = <>
    {/* Mặt đất + bóng tiếp xúc khi có xe; trang giới thiệu có sân kho riêng */}
    {ground}{dockYard}
    {cab}
    <CargoInstances placements={placements} innerWidthCm={vehicle.innerWidthCm} colorMode={colorMode} colorContext={colorContext} sliceCm={sliceCm}
      step={step} selectedId={selected?.id ?? null} onSelect={handleSelect} onFocus={onFocus} outlines={flags.outlines} outlineColor={materials.outline}
      reducedMotion={flags.reducedMotion} animationQuality={cargoQuality} hiddenId={hiddenId}
      semantics={semantics} warningSignal={warningSignal} xraySelection={xraySelection} surfaceDetail={flags.decoration}
      entry={entryMotion ? model.vehicle : null} entryMs={entryMs} />
    {obstacleParts}
    {obstacle ? <ObstacleCallout key={obstacle.id} obstacle={obstacle} innerWidthCm={vehicle.innerWidthCm} /> : null}
    {doorCue}
    {centerOfGravity ? <CargoMassMarker placements={centerOfGravity} vehicle={model.vehicle} /> : null}
    {inspected ? <ExtractionCorridor key={`${inspected.id}:${warningSignal}`} target={inspected} vehicle={model.vehicle} blockers={semantics?.blockers ?? []} reducedMotion={flags.reducedMotion} /> : null}
    {unloadMotion ? <UnloadMotion motion={unloadMotion} remaining={semantics?.massPlacements ?? placements}
      vehicle={model.vehicle} quality={flags.animationQuality} reducedMotion={flags.reducedMotion} /> : null}
    {vehicleChildren}
  </>
  // Cây cảnh đi qua kênh (`SceneChannel`): phần tử `<Canvas>` chỉ đổi theo thiết lập của khung, không theo bước phát lại hay kiện
  // đang chọn — R3F không cấu hình lại root (và không `setSize`) mỗi lần khung 3D vẽ lại
  const scene = <VehicleEnvironment enabled={experience === 'planner' && flags.environment}>
    <SceneLighting shadows={flags.shadows} />
    {cameraRig}
    {/* Trang giới thiệu có kịch bản xe riêng (nhóm `vehicleRef`, DepartMotion): không đổi cỡ mượt, cây cảnh giữ như trước */}
    {landing ? <group position={[-cx, -cy, -cz]}>
      {vehicleRef ? <group ref={vehicleRef} name="vehicle-motion">{container}{otherParts}</group> : <>{container}{otherParts}</>}
      {children}
    </group> : <VehicleFrame vehicle={model.vehicle} animate={!flags.reducedMotion && flags.animationQuality !== 'none'} container={container}>
      {otherParts}
      {children}
    </VehicleFrame>}
    <RestDpr range={flags.dpr} />
    <PerfProbe onSample={handleSample} onRest={handleRest} placementCount={placements.length} qualityTier={flags.tier} scene={model} />
    <ContextLossWatch onLost={handleContextLost} onRestored={handleReloadCanvas} />
  </VehicleEnvironment>
  useLayoutEffect(() => { channel.set(scene) })
  const canvas = useMemo(() => <Canvas key={canvasKey} data-experience={experience} frameloop="demand" dpr={flags.dpr} resize={interactive ? undefined : NO_SCROLL_RESIZE}
    shadows={flags.shadows ? 'percentage' : false} flat events={createViewerPointerEvents}
    gl={GL_OPTIONS} camera={camera}
    onPointerMissed={handleMissed} style={interactive ? CANVAS_STYLE : STATIC_CANVAS_STYLE}>
    <SceneChannelContent channel={channel} />
  </Canvas>, [canvasKey, experience, flags.dpr, interactive, flags.shadows, camera, handleMissed, channel])
  return <>{canvas}{contextLost ? <ContextLostOverlay onReload={handleReloadCanvas} /> : null}
  <ObstacleDescriptions obstacles={model.vehicle.obstacles} />
  {centerOfGravity ? <CargoMassDescription placements={centerOfGravity} vehicle={model.vehicle} /> : null}
  </>
}
