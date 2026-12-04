import { Canvas } from '@react-three/fiber'
import { useCallback, useLayoutEffect, useMemo, useState, type ReactNode, type Ref } from 'react'
import type { Group } from 'three'
import type { CameraPreset, ColorMode } from '@/features/viewer3d/viewer-types'
import type { ScenePlacement, SceneZone, ViewerSceneModel } from '@/features/viewer3d/scene-input'
import type { VehicleConfig } from '@/domain/models'
import type { ExperienceMode, PerformanceFlags, VehicleDetail } from '../usePerformanceFlags'
import type { SceneSemantics } from '../operations/scene-semantics'
import { RearDoorCue } from '../operations/OperationsCues'
import { CargoMassDescription, CargoMassMarker } from '../operations/CargoMassMarker'
import { ZoneStrips } from '../operations/ZoneStrips'
import { UnloadMotion, type UnloadMotionStep } from '../operations/UnloadMotion'
import { ExtractionCorridor } from '../operations/ExtractionCorridor'
import { createColorContext } from '../colors'
import { CameraRig } from './CameraRig'
import { CargoInstances } from './CargoInstances'
import { cargoStepQuality, type EntryMotion } from './cargo-step-motion'
import { ObstacleInstances } from './ObstacleInstances'
import { ObstacleCallout } from './ObstacleCallout'
import { ObstacleDescriptions } from '../overlays/ObstacleLegend'
import { Container } from './Container'
import { TruckCab } from './TruckCab'
import { VehicleFrame } from './VehicleFrame'
import { GroundPlane } from './GroundPlane'
import { groundFootprintOf } from './ground-footprint'
import { sceneMaterials } from './materials'
import { SceneLighting } from './SceneLighting'
import { PerfProbe, type PerfSample } from './PerfProbe'
import { RestDpr } from './RestDpr'
import { containerCenter } from './units'
import type { FramePoints, Insets } from './frame-fit'
import { ContextLossWatch } from './context-loss'
import { createViewerPointerEvents } from './pointer-events'
import { ContextLostOverlay } from '../overlays/ContextLostOverlay'
import { createSceneChannel, SceneChannelContent } from './SceneChannel'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'

export type SceneCanvasProps = {
  experience: ExperienceMode
  model: Pick<ViewerSceneModel, 'vehicle' | 'stops' | 'placements'>
  /** Kiểu thân xe của loại xe đang gắn (chỉ đổi hình xe); vắng là tự chọn theo kích thước. */
  vehicleBodyStyle?: VehicleBodyStyle
  placements: readonly ScenePlacement[]
  flags: PerformanceFlags
  preset: CameraPreset
  focus?: { placement: ScenePlacement; request: number; follow?: boolean } | null
  onUserControl?: () => void
  /** Planner: camera đang "Xoay một vòng" (`CameraRig`); `onSpinEnd` khi quay xong hoặc bị dừng (người dùng tự điều khiển, Esc). */
  spinning?: boolean
  onSpinEnd?: () => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  onFocus?: (p: ScenePlacement) => void
  warningSignal?: number
  colorMode?: ColorMode
  sliceCm?: number
  step: number
  semantics?: SceneSemantics
  hiddenId?: string | null
  animateLoading?: boolean
  /** Kiện vào từ cửa sau theo đường cong: `true` ở chất lượng `full` (phương án mẫu), `always` ở mọi tier trừ giảm chuyển động (Planner). */
  entryMotion?: EntryMotion
  /** Đường vào (ms) khi Planner đang phát (`playbackEntryMs`), đổi cùng bước; vắng (bấm bước tay, mọi màn khác) là một bước 600 ms. */
  entryMs?: number
  /** Ghi đè mức chi tiết xe của tier (`flags.vehicleDetail`): Planner truyền `full` để hạ tier lúc phát không đổi xe sang bản gọn. */
  vehicleDetail?: VehicleDetail
  /** `false`: không vẽ cabin, bánh (kho, tài xế). Có xe thì xe được vẽ ở mọi tier — tier chỉ đổi mức chi tiết (`vehicleDetail`). */
  decoration?: boolean
  xraySelection?: boolean
  /**
   * Trọng tâm hàng G (Spec vật lý 10.3) của đúng các kiện này: điểm đánh dấu, đường chiếu xuống sàn và nhãn — hai draw call cố
   * định — kèm câu `sr-only` ngoài canvas. Chỉ Planner truyền (hàng trên xe ở bước đang xem); vắng là không vẽ.
   */
  centerOfGravity?: readonly ScenePlacement[]
  /**
   * Vùng theo điểm giao của phương án (FE-5b-07). Có và không rỗng thì vẽ dải vùng trên sàn (một draw call, mọi tier) và viền
   * trắng dày quanh kiện nằm ngoài vùng của điểm mình; Planner bật / tắt ở hộp Hiển thị. Kho và tài xế không truyền.
   */
  zones?: readonly SceneZone[]
  unloadMotion?: UnloadMotionStep
  onPerfSample?: (sample: PerfSample) => void
  /** Bấm vật cản để xem thông tin; Planner tắt ở chế độ chỉnh sửa để vật cản không nhận raycast (LM-033). */
  obstaclePicking?: boolean
  /** Xe để canh khung camera, mặc định `model.vehicle`. Xem trước ở form xe giữ tham chiếu khi chỉ vật cản đổi (LM-042). */
  frameVehicle?: VehicleConfig
  /** Tăng lên để camera về lại đúng `preset` dù preset không đổi (xem `CameraRig`). */
  fitRequest?: number
  /**
   * Vật cản đang làm nổi do bên ngoài giữ (LM-042). Có prop này thì bấm vật cản gọi `onObstacleSelect` thay cho callout,
   * và vật cản đó được tô `--highlight` qua `setColorAt`, không thêm draw call.
   */
  highlightedObstacleId?: string | null
  onObstacleSelect?: (id: string | null) => void
  /** Xem trước ở form xe: vách sau có ô cửa đúng kích thước cửa của xe và viền thùng rõ hơn; mặc định cánh cửa phủ cả mặt sau. */
  specView?: boolean
  /** Lề (px) của thanh nút nổi trên khung khi `specView`: camera canh xe vào phần còn lại. */
  frameInsets?: Insets
  /**
   * `false`: khung hình không nhận con trỏ, chạm hay lăn chuột (trang giới thiệu) — cuộn trang đi xuyên qua, camera chỉ đổi theo
   * `preset`. R3F đặt `pointer-events` ngay trên phần tử bọc canvas nên CSS của phần tử cha không ghi đè được: phải đặt ở `style`.
   */
  interactive?: boolean
  /** Phóng camera gần hơn khung vừa khít của mọi góc nhìn (mặc định 1) — trang giới thiệu, nơi khung hình không có HUD. */
  frameZoom?: number
  /** Góc nhìn dọc của camera (độ), đọc lúc tạo canvas; mặc định 38. Trang giới thiệu dùng 26. */
  fov?: number
  /** Canh camera theo các điểm này (hệ góc thùng) trong khung đã trừ lề, thay cho hộp bao của xe (góc Toàn cảnh trang giới thiệu). */
  framePoints?: FramePoints
  /** `false`: dải vùng điểm giao không kèm nhãn (mặc định có nhãn). */
  zoneLabels?: boolean
  /**
   * Trang giới thiệu (xe rời kho): mọi thứ thuộc về xe — thùng, cabin, bánh, kiện, vật cản, dải vùng, nhãn neo — nằm trong **một** group
   * nhận ref này, để nơi gọi dời / chúi cả xe bằng ma trận của group đó (không qua React). Vắng (mặc định): không có group thêm, cây cảnh
   * đúng như trước.
   */
  vehicleRef?: Ref<Group>
  /** Vẽ cùng nhóm xe (đi theo xe khi xe được dời), sau kiện và trước `children` — trang giới thiệu: khối xe giản lược của tier thấp. */
  vehicleChildren?: ReactNode
  /**
   * Hai cánh cửa sau quay về đóng kín (lò xo 500 ms, giảm chuyển động thì đặt thẳng) và bỏ mũi tên "Cửa sau · Hướng dỡ"; mặc định mở
   * 110° như mọi màn.
   */
  doorsClosed?: boolean
  children?: ReactNode
}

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
  animateLoading = true, entryMotion = false, decoration = true, xraySelection, centerOfGravity, zones, unloadMotion, onPerfSample, obstaclePicking = true,
  frameVehicle, fitRequest, highlightedObstacleId, onObstacleSelect, specView = false, frameInsets, interactive = true, frameZoom = 1,
  fov = 38, framePoints, zoneLabels = true, vehicleRef, vehicleChildren, doorsClosed = false, children,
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
  // Mất ngữ cảnh WebGL: lớp phủ có câu + nút dựng lại khung; ngữ cảnh tự về cũng dựng lại canvas (three không nạp lại hết bộ đệm)
  const [contextLost, setContextLost] = useState(false)
  const [canvasKey, setCanvasKey] = useState(0)
  const handleContextLost = useCallback(() => setContextLost(true), [])
  const handleReloadCanvas = useCallback(() => { setContextLost(false); setCanvasKey((key) => key + 1) }, [])
  const landing = experience === 'landing'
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
  const cab = useMemo(() => decoration ? <TruckCab vehicle={vehicle} bodyStyle={vehicleBodyStyle} materials={materials} shadows={shadows}
    detail={vehicleDetail} /> : null, [decoration, vehicle, vehicleBodyStyle, materials, shadows, vehicleDetail])
  const obstacleParts = useMemo(() => <ObstacleInstances obstacles={vehicle.obstacles} picking={obstaclePicking} onSelect={handleObstacle}
    highlightedId={highlightedObstacleId ?? null} />, [vehicle.obstacles, obstaclePicking, handleObstacle, highlightedObstacleId])
  // Form xe đã có nhãn "Cửa rộng × cao" ngay trên ô cửa; cửa đã đóng (xe rời kho ở trang giới thiệu) thì không còn hướng dỡ để chỉ
  const doorCue = useMemo(() => specView || doorsClosed ? null : <RearDoorCue vehicle={vehicle} />, [specView, doorsClosed, vehicle])
  const zoneParts = useMemo(() => zones?.length
    ? <ZoneStrips zones={zones} vehicle={vehicle} reducedMotion={reducedMotion} labels={zoneLabels} /> : null, [zones, vehicle, reducedMotion, zoneLabels])
  const cameraRig = useMemo(() => <CameraRig preset={preset} reducedMotion={reducedMotion} vehicle={frameVehicle ?? vehicle} bodyStyle={vehicleBodyStyle} fit fitRequest={fitRequest}
    specFrame={specView} frameInsets={frameInsets} focus={focus} vehicleDecoration={decoration} zoom={frameZoom} framePoints={framePoints} jumpFirst={landing}
    onUserControl={onUserControl} spinning={spinning} onSpinEnd={onSpinEnd} />, [preset, reducedMotion, frameVehicle, vehicle, vehicleBodyStyle, fitRequest, specView,
    frameInsets, focus, decoration, frameZoom, framePoints, landing, onUserControl, spinning, onSpinEnd])
  const otherParts = <>
    {/* Mặt đất + bóng tiếp xúc khi có xe; trang giới thiệu có sân kho riêng */}
    {ground}
    {cab}
    <CargoInstances placements={placements} colorMode={colorMode} colorContext={colorContext} sliceCm={sliceCm}
      step={step} selectedId={selected?.id ?? null} onSelect={handleSelect} onFocus={onFocus} outlines={flags.outlines} outlineColor={materials.outline}
      reducedMotion={flags.reducedMotion} animationQuality={cargoQuality} hiddenId={hiddenId}
      semantics={semantics} warningSignal={warningSignal} xraySelection={xraySelection} surfaceDetail={flags.decoration}
      zoneMarks={Boolean(zones?.length)} entry={entryMotion ? model.vehicle : null} entryMs={entryMs} />
    {obstacleParts}
    {obstacle ? <ObstacleCallout key={obstacle.id} obstacle={obstacle} /> : null}
    {doorCue}
    {zoneParts}
    {centerOfGravity ? <CargoMassMarker placements={centerOfGravity} vehicle={model.vehicle} /> : null}
    {inspected ? <ExtractionCorridor key={`${inspected.id}:${warningSignal}`} target={inspected} vehicle={model.vehicle} blockers={semantics?.blockers ?? []} reducedMotion={flags.reducedMotion} /> : null}
    {unloadMotion ? <UnloadMotion motion={unloadMotion} remaining={semantics?.massPlacements ?? placements}
      vehicle={model.vehicle} quality={flags.animationQuality} reducedMotion={flags.reducedMotion} /> : null}
    {vehicleChildren}
  </>
  // Cây cảnh đi qua kênh (`SceneChannel`): phần tử `<Canvas>` chỉ đổi theo thiết lập của khung, không theo bước phát lại hay kiện
  // đang chọn — R3F không cấu hình lại root (và không `setSize`) mỗi lần khung 3D vẽ lại
  const scene = <>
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
  </>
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
