import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import type { Group } from 'three'
import { doorSwing } from './door-swing'
import { useSceneRig, type SceneRig } from './scene-rig'

type Hinge = {
  /** Nhóm quay quanh bản lề của cửa. */
  door: RefObject<Group | null>
  axis: 'y' | 'z'
  /** Góc mở hẳn (rad); đóng là 0. */
  open: number
  /** Cửa đang nghỉ ở vị trí đóng khi không ai lái nó. */
  closed: boolean
  delay?: number
}

const turn = (door: Group, axis: Hinge['axis'], angle: number) => { door.rotation[axis] = angle }

function Follower({ rig, door, axis, open, closed, delay = 0 }: Hinge & { rig: SceneRig }) {
  const driven = useRef(false)
  useFrame(() => {
    const { value } = rig.door
    if (!door.current || (value === null && !driven.current)) return
    driven.current = value !== null
    turn(door.current, axis, value === null ? (closed ? 0 : open) : open * doorSwing(value, delay))
  })
  return null
}

/** Cửa quay theo `rig.door` khi hoạt ảnh đang lái, nhả ra thì về đúng góc nghỉ của lò xo. Không có `rig` thì không gắn gì vào khung hình. */
export function DoorFollower(hinge: Hinge) {
  const rig = useSceneRig()
  return rig ? <Follower rig={rig} {...hinge} /> : null
}
