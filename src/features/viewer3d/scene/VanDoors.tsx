import { animated, useSpring } from '@react-spring/three'
import { useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { DoubleSide, FrontSide, type Group } from 'three'
import { DOOR_AJAR, DOOR_SWING_MS, doorSwing, leafDelay } from './door-swing'
import { DoorFollower } from './DoorFollower'
import type { SceneMaterials } from './materials'
import { useDisposeOnChange } from './useDisposeOnChange'
import { useVehicleEnv } from './vehicle-env-context'
import { vanLiftgate, vanSwingLeaf } from './van-doors'
import type { VanRearLook } from './van-looks'
import { LIFTGATE_OPEN_RAD } from './van-shape'
import type { DoorOpening } from './vehicle-spec-marks'

const NO_RAYCAST = () => null
/** Hai cánh van lớn mở cùng góc với hai cánh thùng tải. */
const LEAF_OPEN_RAD = (110 * Math.PI) / 180

type DoorProps = {
  length: number; door: DoorOpening; rear: VanRearLook; materials: SceneMaterials; detail: boolean; reducedMotion: boolean; closed: boolean
}

/** Góc mở theo `door-swing`; giảm chuyển động thì đứng ngay. */
function useDoorAngle(from: number, to: number, immediate: boolean, delay = 0) {
  const invalidate = useThree((state) => state.invalidate)
  return useSpring({ from: { angle: from }, angle: to, immediate,
    config: { duration: DOOR_SWING_MS, easing: (t) => doorSwing(t, delay) }, onChange: () => invalidate() })
}

/**
 * Cửa hất sau (Blind Van, Towner, HiAce): bản lề ngang ở mép trên ô cửa, một draw. Mở thì vẽ mặt đơn — tấm cửa ngửa lên trời, nhìn từ
 * sau chỉ còn khung viền, không che hàng; đóng thì vẽ cả hai mặt. Cửa do hoạt ảnh lái (`DoorFollower`) giữ mặt đơn cả lúc đóng: nhìn
 * từ ngoài vẫn là mặt sơn, và đổi mặt vẽ là dịch lại shader giữa lúc xe chạy.
 */
export function VanLiftgate({ length, door, rear, materials, detail, reducedMotion, closed }: DoorProps) {
  const spring = useDoorAngle(LIFTGATE_OPEN_RAD * DOOR_AJAR, closed ? 0 : LIFTGATE_OPEN_RAD, reducedMotion)
  const env = useVehicleEnv()
  const { width, height, jamb } = door
  const geometry = useMemo(() => vanLiftgate({ width, height, jamb }, rear, materials, detail), [width, height, jamb, rear, materials, detail])
  useDisposeOnChange(geometry)
  const gate = useRef<Group>(null)
  return <animated.group ref={gate} position={[length, height, 0]} rotation-z={spring.angle}>
    <DoorFollower door={gate} axis="z" open={LIFTGATE_OPEN_RAD} closed={closed} />
    <mesh name="van-liftgate" geometry={geometry} castShadow raycast={NO_RAYCAST}>
      <meshStandardMaterial vertexColors roughness={0.36} metalness={0.18} {...env(0.55)} side={closed ? DoubleSide : FrontSide} />
    </mesh>
  </animated.group>
}

/** Một cánh mở ngang của van lớn (Transit), khối kín hai mặt; `side` là phía nó vươn ra từ bản lề (1 = z tăng). */
export function VanSwingLeaf({ length, boxWidth, door, rear, side, materials, detail, reducedMotion, closed }: DoorProps & {
  boxWidth: number; side: 1 | -1
}) {
  const spring = useDoorAngle(side * LEAF_OPEN_RAD * DOOR_AJAR, closed ? 0 : side * LEAF_OPEN_RAD, reducedMotion, leafDelay(side))
  const env = useVehicleEnv()
  const { width, height, jamb } = door
  const geometry = useMemo(() => vanSwingLeaf({ width, height }, rear, side, materials, detail), [width, height, rear, side, materials, detail])
  useDisposeOnChange(geometry)
  const leaf = useRef<Group>(null)
  return <animated.group ref={leaf} position={[length, 0, side > 0 ? jamb : boxWidth - jamb]} rotation-y={spring.angle}>
    <DoorFollower door={leaf} axis="y" open={side * LEAF_OPEN_RAD} closed={closed} delay={leafDelay(side)} />
    {/* Không đổ bóng, như cánh thùng kín: bóng cánh mở vắt chéo lên hàng */}
    <mesh name="van-door-leaf" geometry={geometry} raycast={NO_RAYCAST}>
      <meshStandardMaterial vertexColors roughness={0.36} metalness={0.18} {...env(0.55)} />
    </mesh>
  </animated.group>
}
