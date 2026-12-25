import { animated, useSpring } from '@react-spring/three'
import { useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { DOOR_LEAF, doorHardware, type DoorVariant } from './door-hardware'
import { DOOR_AJAR, DOOR_SWING_MS, doorSwing, leafDelay } from './door-swing'
import { DoorFollower } from './DoorFollower'
import type { SceneMaterials } from './materials'
import { TintedBox } from './TintedBox'
import { useDisposeOnChange } from './useDisposeOnChange'
import { VehiclePaint } from './VehiclePaint'

const DOOR_OPEN_RAD = (110 * Math.PI) / 180

export function FloorScale({ length, width, color }: { length: number; width: number; color: string }) {
  const positions = useMemo(() => {
    const values: number[] = []
    // Thước sàn: vạch mỗi 25 cm sát hai vách, vạch dài ở từng mét — một draw call. Vân ván sàn nằm ở màu đỉnh của vỏ thùng.
    for (let x = 0; x <= length; x += 0.25) {
      const tick = Number.isInteger(x) ? 0.16 : 0.07
      values.push(x, 0.005, 0, x, 0.005, tick, x, 0.005, width, x, 0.005, width - tick)
    }
    return new Float32Array(values)
  }, [length, width])
  return <lineSegments raycast={() => null}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
    <lineBasicMaterial color={color} transparent opacity={0.24} />
  </lineSegments>
}

/**
 * Door opening is presentation only; no state is written to the domain plan. `width` × `height` là cả ô cửa (hai cánh),
 * `hingeZ` là vị trí bản lề của cánh này theo chiều ngang thùng. `closed` (mặc định tắt) cho cánh quay về 0° — đóng kín mặt sau.
 * `variant` `reefer` (thân đông lạnh): cánh cách nhiệt dày 6 cm màu trắng, gioăng tối quanh mép, bốn bản lề (`doorHardware`).
 */
export function ContainerDoor({ length, height, width, hingeZ, side, materials, detail, reducedMotion, closed = false, variant = 'box' }: {
  length: number; height: number; width: number; hingeZ: number; side: -1 | 1
  materials: SceneMaterials; detail: boolean; reducedMotion: boolean; closed?: boolean
  variant?: DoorVariant
}) {
  const invalidate = useThree((state) => state.invalidate)
  const spring = useSpring({ from: { angle: side * DOOR_OPEN_RAD * DOOR_AJAR }, angle: closed ? 0 : side * DOOR_OPEN_RAD,
    immediate: reducedMotion, config: { duration: DOOR_SWING_MS, easing: (t) => doorSwing(t, leafDelay(side)) }, onChange: () => invalidate() })
  const hardware = useMemo(() => detail ? doorHardware(height, width, side, variant, materials) : null,
    [detail, height, width, side, variant, materials])
  useDisposeOnChange(hardware)
  const leaf = useRef<Group>(null)
  const thickness = DOOR_LEAF[variant]
  return <animated.group ref={leaf} position={[length, 0, hingeZ]} rotation-y={spring.angle}>
    <DoorFollower door={leaf} axis="y" open={side * DOOR_OPEN_RAD} closed={closed} delay={leafDelay(side)} />
    {/* Không đổ bóng: cánh mở đứng chéo ngoài cửa, bóng của nó vắt ngang hàng như một dấu hiệu nghiệp vụ */}
    <TintedBox position={[thickness / 2, height / 2, side * width / 4]} size={[thickness, height, width / 2]}
      color={variant === 'reefer' ? materials.insulated : materials.panel} roughness={0.82} />
    {hardware ? <mesh geometry={hardware}>
      <VehiclePaint roughness={0.5} metalness={0.4} />
    </mesh> : null}
  </animated.group>
}
