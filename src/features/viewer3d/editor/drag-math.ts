import { Euler, Quaternion, Vector3 } from 'three'
import { roundCm } from '@/domain/geometry'
import type { PositionCm } from '@/features/viewer3d/scene-types'
import { AXIS_DIRECTION, fromScene, widthDeltaCm, type Vec3 } from '../scene/units'
import type { Axis } from './geometry'

/** Hướng trong scene của chiều TĂNG trên trục nghiệp vụ (cm). */
export const axisDirection = (axis: Axis) => new Vector3(...AXIS_DIRECTION[axis])

const UP = new Vector3(0, 1, 0)

/** Góc quay đưa hình trụ, hình nón (mặc định dọc trục y của scene) về đúng hướng tăng của trục nghiệp vụ. */
export function axisRotation(axis: Axis): Vec3 {
  const { x, y, z } = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(UP, axisDirection(axis)))
  return [x, y, z]
}

/** Điểm nằm ngoài mặt kiện một quãng `reach` theo chiều tăng của trục; `size` là kích thước kiện trong scene (`boxSize`). */
export function axisPoint(axis: Axis, size: Vec3, reach: number): Vec3 {
  return AXIS_DIRECTION[axis].map((direction, i) => direction * (size[i]! / 2 + reach)) as Vec3
}

/** Vị trí cm xin tới khi con trỏ kéo kiện một quãng `delta` trong scene: chưa hút, chưa kiểm ràng buộc. */
export function draggedPosition(from: PositionCm, delta: Readonly<{ x: number; y: number; z: number }>): PositionCm {
  return {
    x: roundCm(from.x + fromScene(delta.x)),
    y: roundCm(from.y + widthDeltaCm(delta.z)),
    z: roundCm(from.z + fromScene(delta.y)),
  }
}
