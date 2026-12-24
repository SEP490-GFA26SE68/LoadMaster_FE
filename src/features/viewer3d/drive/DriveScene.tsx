import { useFrame, useThree } from '@react-three/fiber'
import { memo, useEffect, useMemo, useRef } from 'react'
import { Vector3, type Group } from 'three'
import type { VehicleConfig } from '@/domain/models'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { groundFootprintOf } from '../scene/ground-footprint'
import type { GroundFootprint } from '../scene/ground-plane'
import type { SceneRig } from '../scene/scene-rig'
import { SHADER_WARMUP_TIMEOUT_MS } from '../scene/ShaderWarmup'
import { truckLayout } from '../scene/truck-layout'
import { toScene } from '../scene/units'
import { useDisposeOnChange } from '../scene/useDisposeOnChange'
import type { ColorMode } from '../viewer-types'
import { DriveCamera, type DriveCameraProps } from './DriveCamera'
import { DriveOutgoing, outgoingMaterial } from './DriveOutgoing'
import type { DriveDress } from './drive-quality'
import { leaveBehind, restDrive, writeDriveFrame, writeRoadView, type DriveStage } from './drive-stage'
import type { DriveRun } from './drive-types'
import { RoadWorld } from './RoadWorld'
import { StopMarkers } from './StopMarker'
import { bodyPivot, type BodyPivot } from './suspension'
import { DriveSmoke } from './DriveSmoke'
import { VehicleLights } from './VehicleLights'

type DriveSceneProps = {
  /** Vắng khi chế độ đã đóng: phần cảnh ở lại nhưng ẩn, để lần mở sau không dịch shader lần nữa. */
  run: DriveRun | null
  /** Shader đã sẵn sàng: đường, đèn được phép hiện. */
  live: boolean
  stage: DriveStage
  vehicle: VehicleConfig
  bodyStyle: VehicleBodyStyle | undefined
  dress: DriveDress
}

/**
 * Dịch xong shader của phần mới thì báo xe được lăn bánh; quá hạn hay hỏng thì vẫn chạy, chỉ khựng một khung. Dịch khi mọi effect của lượt gắn
 * cảnh đã chạy xong: phần gắn vào thân xe là nhánh khác của cây, vật liệu nào của nó bị thay sau lần dịch thì phải dịch lại giữa lúc xe chạy.
 */
function DrivePreparation({ run }: { run: DriveRun }) {
  const get = useThree((state) => state.get)
  useEffect(() => {
    const { controls } = run
    if (controls.getSnapshot().status !== 'preparing') return
    const { gl, scene, camera } = get()
    let over = false
    const finish = () => {
      if (over) return
      over = true
      controls.ready()
    }
    const timer = window.setTimeout(finish, SHADER_WARMUP_TIMEOUT_MS)
    queueMicrotask(() => {
      if (over) return
      try { gl.compileAsync(scene, camera).then(finish, finish) } catch { finish() }
    })
    return () => { over = true; window.clearTimeout(timer) }
  }, [run, get])
  return null
}

/**
 * Vòng khung hình của lượt chạy, chạy trước mọi vòng khác của cảnh (ưu tiên −1, vẫn để R3F tự vẽ): tiến đồng hồ rồi ghi tư thế xe, đường
 * và đèn cho đúng khung sắp vẽ. Chỉ xin khung kế khi xe đang chạy — tạm dừng là cảnh nghỉ hẳn.
 */
function DriveLoop({ run, stage, rig, pivot, footprint, frozenShadows }: {
  run: DriveRun; stage: DriveStage; rig: SceneRig; pivot: BodyPivot; footprint: GroundFootprint; frozenShadows: boolean
}) {
  const { controls, sags } = run
  const get = useThree((state) => state.get)
  const origin = useRef<Group>(null)
  const eye = useRef(new Vector3())
  const seconds = useRef(0)

  useFrame(({ camera, scene, invalidate }, delta) => {
    if (!origin.current || controls.getSnapshot().status === 'preparing') return
    controls.tick(delta * 1000)
    seconds.current += Math.min(delta, 0.1)
    const { status, phase, stopIndex } = controls.getSnapshot()
    const { travelM, bend } = writeDriveFrame(rig, stage, {
      timeline: controls.timeline, ms: controls.time(), seconds: seconds.current, still: controls.still, frozenShadows, sags, pivot,
    })
    writeRoadView(stage.road.uView.value, origin.current.worldToLocal(eye.current.copy(camera.position)), pivot, footprint)
    // Mặt đất của cảnh nghỉ nhường chỗ cho mặt đường; sân bến ở lại chỗ cũ và lùi dần theo đường tới khi xe dừng ở điểm đầu
    const ground = scene.getObjectByName('ground'), yard = scene.getObjectByName('dock-yard')
    if (ground) ground.visible = stage.road.uShow.value < 1
    if (yard) {
      yard.visible = stopIndex === 0 && ['shut', 'depart', 'cruise', 'corner', 'straight', 'brake'].includes(phase)
      if (yard.visible) leaveBehind(yard, pivot, travelM, bend)
    }
    if (status === 'running') invalidate()
  }, -1)

  useEffect(() => {
    const redraw = () => get().invalidate()
    const unsubscribe = controls.subscribe(redraw)
    return () => {
      unsubscribe()
      restDrive(rig)
      const { scene } = get()
      const ground = scene.getObjectByName('ground'), yard = scene.getObjectByName('dock-yard')
      if (ground) ground.visible = true
      if (yard) { yard.visible = true; yard.position.set(0, 0, 0); yard.rotation.set(0, 0, 0) }
      redraw()
    }
  }, [controls, rig, get])

  return <group ref={origin} />
}

/** Phần đứng ngoài thân xe: đường, biển điểm giao, vòng khung hình, máy quay. Đặt vào ô `world` của `SceneCanvas`. */
export const DriveWorld = memo(function DriveWorld({ run, live, stage, rig, vehicle, bodyStyle, dress, contact, following, insets }:
  DriveSceneProps & Pick<DriveCameraProps, 'following' | 'insets'> & { rig: SceneRig; contact: number }) {
  const pivot = useMemo(() => bodyPivot(truckLayout(vehicle, bodyStyle)), [vehicle, bodyStyle])
  const footprint = useMemo(() => groundFootprintOf(vehicle, bodyStyle), [vehicle, bodyStyle])
  const stopNumbers = useMemo(() => run?.stops.map((stop) => stop.stopNumber) ?? [], [run])
  return <>
    <group visible={live}>
      <RoadWorld footprint={footprint} uniforms={stage.road} dress={dress} contact={contact} />
      {dress.smoke ? <DriveSmoke run={run} stage={stage} vehicle={vehicle} bodyStyle={bodyStyle} /> : null}
      {run ? <StopMarkers controls={run.controls} stopNumbers={stopNumbers} stage={stage} pivot={pivot} boxLength={toScene(vehicle.innerLengthCm)} /> : null}
    </group>
    {run ? <>
      <DriveLoop run={run} stage={stage} rig={rig} pivot={pivot} footprint={footprint} frozenShadows={!dress.shadows} />
      <DriveCamera run={run} live={live} vehicle={vehicle} bodyStyle={bodyStyle} following={following} insets={insets} />
      <DrivePreparation run={run} />
    </> : null}
  </>
})

/** Phần gắn vào thân xe, nghiêng và nhún cùng thùng hàng: đèn và kiện đang rời thùng. Đặt vào `children` của `SceneCanvas`. */
export const DriveBody = memo(function DriveBody({ run, live, stage, vehicle, bodyStyle, dress, colorMode }: DriveSceneProps & { colorMode: ColorMode }) {
  const layout = useMemo(() => truckLayout(vehicle, bodyStyle), [vehicle, bodyStyle])
  const material = useMemo(() => outgoingMaterial(), [])
  useDisposeOnChange(material)
  return <>
    <VehicleLights layout={layout} powers={stage.lamps} beams={dress.scenery > 0} visible={live} />
    {run ? <DriveOutgoing run={run} vehicle={vehicle} colorMode={colorMode} material={material} /> : null}
  </>
})
