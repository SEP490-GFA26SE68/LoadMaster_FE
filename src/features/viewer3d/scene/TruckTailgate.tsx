import { animated, useSpring } from '@react-spring/three'
import { useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { bodyToneColors, piecesGeometry } from './body-piece-geometry'
import { TAILGATE_THICKNESS, tailgatePieces } from './body-pieces'
import { DOOR_AJAR, DOOR_SWING_MS, doorSwing } from './door-swing'
import { DoorFollower } from './DoorFollower'
import type { SceneMaterials } from './materials'
import { useDisposeOnChange } from './useDisposeOnChange'
import { useVehicleEnv } from './vehicle-env-context'

const NO_RAYCAST = () => null

/**
 * Bửng sau hạ xuống của thân mui bạt và thân lửng (thay hai cánh cửa): bản lề ngang ở mép sàn sau, mở là thõng xuống dưới sàn (−180°),
 * `closed` là dựng đứng đóng mặt sau. Nhịp mở `door-swing` như `ContainerDoor`, mỗi bước gọi `invalidate` (`frameloop="demand"`); giảm
 * chuyển động thì đặt thẳng vị trí cuối. **Một** lưới màu theo đỉnh (`tailgatePieces`): tấm, gân, nẹp, chốt và bản lề khi `detail`.
 */
export function TruckTailgate({ length, height, width, jamb, materials, detail, reducedMotion, closed }: {
  length: number; height: number; width: number; jamb: number
  materials: SceneMaterials; detail: boolean; reducedMotion: boolean; closed: boolean
}) {
  const invalidate = useThree((state) => state.invalidate)
  const env = useVehicleEnv()
  const spring = useSpring({ from: { angle: -Math.PI * DOOR_AJAR }, angle: closed ? 0 : -Math.PI,
    immediate: reducedMotion, config: { duration: DOOR_SWING_MS, easing: (t) => doorSwing(t) }, onChange: () => invalidate() })
  const geometry = useMemo(() => piecesGeometry(tailgatePieces(height, width, jamb, detail), bodyToneColors(materials), 8),
    [height, width, jamb, detail, materials])
  useDisposeOnChange(geometry)
  const gate = useRef<Group>(null)
  return <animated.group ref={gate} name="truck-tailgate" position={[length + TAILGATE_THICKNESS, 0, 0]} rotation-z={spring.angle}>
    <DoorFollower door={gate} axis="z" open={-Math.PI} closed={closed} />
    <mesh geometry={geometry} castShadow raycast={NO_RAYCAST}>
      <meshStandardMaterial vertexColors roughness={0.7} metalness={0.16} {...env(0.4)} />
    </mesh>
  </animated.group>
}
