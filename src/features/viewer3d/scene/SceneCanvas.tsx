import { Canvas } from '@react-three/fiber'
import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { CargoMassDescription, CargoMassMarker } from '../operations/CargoMassMarker'
import { UnloadMotion } from '../operations/UnloadMotion'
import { ExtractionCorridor } from '../operations/ExtractionCorridor'
import { createColorContext } from '../colors'
import { placementById } from '../placement-index'
import { useCanvasReload } from './useCanvasReload'
import { CAMERA_POSITION, CANVAS_STYLE, GL_OPTIONS, NO_SCROLL_RESIZE, REST_SAMPLE, SPEC_VIEW_LIFT, STATIC_CANVAS_STYLE } from './canvas-options'
import { useSceneParts } from './useSceneParts'
import { CameraRig } from './CameraRig'
import { CargoInstances } from './CargoInstances'
import { cargoStepQuality } from './cargo-step-motion'
import { ObstacleCallout } from './ObstacleCallout'
import { ObstacleDescriptions } from '../overlays/ObstacleLegend'
import { VehicleEnvironment } from './VehicleEnvironment'
import { VehicleFrame } from './VehicleFrame'
import { sceneMaterials } from './materials'
import { SceneLighting } from './SceneLighting'
import { PerfProbe, type PerfSample } from './PerfProbe'
import { RestDpr } from './RestDpr'
import { AfterWarmup } from './ShaderWarmup'
import { WarmupMaterials } from './WarmupMaterials'
import { containerCenter } from './units'
import { SceneRigContext } from './scene-rig'
import { ContextLossWatch } from './context-loss'
import { createViewerPointerEvents } from './pointer-events'
import { ContextLostOverlay } from '../overlays/ContextLostOverlay'
import { createSceneChannel, SceneChannelContent } from './SceneChannel'
import type { SceneCanvasProps } from './scene-canvas-props'
import { SceneCues } from './SceneCues'

export type { SceneCanvasProps } from './scene-canvas-props'

/** Shared renderer; experience wrappers own controls/workflows, not another scene engine. */
export function SceneCanvas({
  experience, model, vehicleBodyStyle, placements, flags, preset, focus, onUserControl, spinning = false, onSpinEnd, selectedId, onSelect, onFocus, warningSignal = 0,
  colorMode = 'diem-giao', sliceCm = model.vehicle.innerLengthCm, step, semantics, hiddenId, entryMs, vehicleDetail: vehicleDetailOverride,
  animateLoading = true, entryMotion = false, decoration = true, xraySelection, centerOfGravity, dock = false, unloadMotion, onPerfSample, obstaclePicking = true,
  frameVehicle, fitRequest, highlightedObstacleId, onObstacleSelect, specView = false, frameInsets, environmentUrl, onShadersSent, interactive = true, frameZoom = 1,
  fov = 38, framePoints, vehicleRef, vehicleChildren, doorsClosed = false, rig, world, driving = false, cue = null, children,
}: SceneCanvasProps) {
  const materials = useMemo(() => sceneMaterials(specView ? SPEC_VIEW_LIFT : 1), [specView])
  // Màu theo kiện gốc chỉ đọc placements của phương án: giữ nguyên khi nơi gọi dựng lại object model mà placements không đổi
  const modelPlacements = model.placements
  const colorContext = useMemo(() => createColorContext({ placements: modelPlacements }), [modelPlacements])
  const camera = useMemo(() => ({ fov, near: 0.1, far: 160, position: CAMERA_POSITION }), [fov])
  const [cx, cy, cz] = containerCenter(model.vehicle)
  // Kiện đang hiện trong cảnh: không phải kiện proxy đang kéo, không bị ẩn ở bước này
  const shown = (id: string | null | undefined) => id === hiddenId || (id != null && semantics?.appearanceById.get(id)?.visibility === 'hidden')
    ? undefined : placementById(placements, id)
  const visibleSelection = shown(selectedId)
  const selected = visibleSelection ?? shown(semantics?.currentId)
  const inspected = placementById(placements, semantics?.inspectionId)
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
  const { vehicle } = model
  const { reducedMotion } = flags
  const cargoQuality = cargoStepQuality(flags.animationQuality, { animate: animateLoading, entryMotion, reducedMotion })
  const parts = useSceneParts({ vehicle, bodyStyle: vehicleBodyStyle, materials, flags, vehicleDetail: vehicleDetailOverride ?? flags.vehicleDetail, decoration, landing, dock,
    specView, doorsClosed, driving, obstaclePicking, onObstacle: handleObstacle, highlightedObstacleId })
  const cameraRig = useMemo(() => <CameraRig preset={preset} reducedMotion={reducedMotion} vehicle={frameVehicle ?? vehicle} bodyStyle={vehicleBodyStyle} fit fitRequest={fitRequest}
    specFrame={specView} tightFrame={experience === 'planner'} opening={opening} frameInsets={frameInsets} focus={focus} vehicleDecoration={decoration} zoom={frameZoom} framePoints={framePoints} jumpFirst={landing}
    onUserControl={onUserControl} spinning={spinning} onSpinEnd={onSpinEnd} />, [preset, reducedMotion, frameVehicle, vehicle, vehicleBodyStyle, fitRequest, specView, experience, opening,
    frameInsets, focus, decoration, frameZoom, framePoints, landing, onUserControl, spinning, onSpinEnd])
  const underParts = <>{parts.ground}{parts.dockYard}{parts.runningGear}{world}</>
  const bodyParts = <>
    {parts.vehicle}
    <CargoInstances cue={cue} pickable={!driving} placements={placements} innerWidthCm={vehicle.innerWidthCm} colorMode={colorMode} colorContext={colorContext} sliceCm={sliceCm}
      step={step} selectedId={selected?.id ?? null} onSelect={handleSelect} onFocus={onFocus} outlines={flags.outlines} outlineColor={materials.outline}
      reducedMotion={flags.reducedMotion} animationQuality={cargoQuality} hiddenId={hiddenId}
      semantics={semantics} warningSignal={warningSignal} xraySelection={xraySelection} surfaceDetail={flags.decoration}
      entry={entryMotion ? model.vehicle : null} entryMs={entryMs} />
    {parts.obstacles}
    {obstacle ? <ObstacleCallout key={obstacle.id} obstacle={obstacle} innerWidthCm={vehicle.innerWidthCm} /> : null}
    {parts.doorCue}
    {centerOfGravity ? <CargoMassMarker placements={centerOfGravity} vehicle={model.vehicle} /> : null}
    {inspected ? <ExtractionCorridor key={`${inspected.id}:${warningSignal}`} target={inspected} vehicle={model.vehicle} blockers={semantics?.blockers ?? []} reducedMotion={flags.reducedMotion} /> : null}
    {unloadMotion ? <UnloadMotion motion={unloadMotion} remaining={semantics?.massPlacements ?? placements}
      vehicle={model.vehicle} quality={flags.animationQuality} reducedMotion={flags.reducedMotion} /> : null}
    {vehicleChildren}
  </>
  // Cây cảnh đi qua kênh (`SceneChannel`): phần tử `<Canvas>` chỉ đổi theo thiết lập của khung, không theo bước phát lại hay kiện
  // đang chọn — R3F không cấu hình lại root (và không `setSize`) mỗi lần khung 3D vẽ lại
  const scene = <SceneRigContext value={rig ?? null}><VehicleEnvironment enabled={environmentUrl !== undefined && flags.environment} url={environmentUrl} matte={flags.matteVehicle}>
    <SceneLighting shadows={flags.shadows} />
    {/* Trang giới thiệu có kịch bản xe riêng (nhóm `vehicleRef`, DepartMotion): không đổi cỡ mượt, cây cảnh giữ như trước */}
    {landing ? <group position={[-cx, -cy, -cz]}>
      {vehicleRef ? <group ref={vehicleRef} name="vehicle-motion">{parts.container}{underParts}{bodyParts}</group> : <>{parts.container}{underParts}{bodyParts}</>}
      {children}
    </group> : <VehicleFrame vehicle={model.vehicle} animate={!flags.reducedMotion && flags.animationQuality !== 'none'} container={parts.container} outside={underParts} body={rig?.body}>
      {bodyParts}
      {children}
    </VehicleFrame>}
    {rig ? <SceneCues cue={cue} still={flags.reducedMotion || driving} atDefaultView={preset === 'goc-cheo' && !spinning && !focus} /> : null}
    <RestDpr range={flags.dpr} maxPixels={flags.maxPixels} />
    <PerfProbe onSample={handleSample} onRest={handleRest} placementCount={placements.length} qualityTier={flags.tier} scene={driving ? modelPlacements : model} />
    <ContextLossWatch onLost={handleContextLost} onRestored={handleReloadCanvas} />
    {experience === 'planner' || experience === 'driver' ? <WarmupMaterials unloading={flags.animationQuality !== 'none'} /> : null}
    {/* Cuối cảnh: dịch shader khi mọi vật đã có mặt, rồi mới gắn camera và cho vẽ khung đầu */}
    <AfterWarmup onSent={onShadersSent}>{cameraRig}</AfterWarmup>
  </VehicleEnvironment></SceneRigContext>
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
