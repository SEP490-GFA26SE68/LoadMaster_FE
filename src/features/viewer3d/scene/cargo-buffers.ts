import { Box3, InstancedMesh, Object3D, Sphere, Vector3 } from 'three'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import type { CargoAppearance } from '../operations/scene-semantics'
import { boxCenter, boxCorners, boxSize } from './units'
import { entryLift, entryStartDx, type CargoInterior } from './cargo-entry'

export const HULL_PADDING = 0.012
/** Viền của kiện dễ đổ, dễ trượt lúc chạy giả định: dày gần gấp ba, để nhận ra bằng bề dày chứ không chỉ bằng màu. */
export const RESTRAINT_PADDING = 0.034

/** Bề dày vỏ viền của một kiện; 0 là không vẽ. Viền chung theo tier, hai viền nghiệp vụ (chắn lối dỡ, dễ đổ / trượt) có ở mọi tier. */
export function hullPadding(visibility: CargoAppearance['visibility'], tone: CargoAppearance['tone'] | undefined, outlines: boolean): number {
  if (visibility !== 'opaque') return 0
  if (tone === 'restraint') return RESTRAINT_PADDING
  return outlines || tone === 'blocker' ? HULL_PADDING : 0
}

export const DROP_HEIGHT = 0.22
const dummy = new Object3D()
const corner = new Vector3()

export function writeCargoMatrix(
  mesh: InstancedMesh, index: number, placement: ScenePlacement, innerWidthCm: number,
  visible: boolean, yOffset = 0, padding = 0, xOffset = 0,
) {
  if (visible) {
    const [x, y, z] = boxCenter(placement, innerWidthCm)
    const [length, height, width] = boxSize(placement)
    dummy.position.set(x + xOffset, y + yOffset, z)
    dummy.scale.set(length + padding * 2, height + padding * 2, width + padding * 2)
  } else {
    dummy.position.set(0, 0, 0)
    dummy.scale.set(0, 0, 0)
  }
  dummy.updateMatrix()
  mesh.setMatrixAt(index, dummy.matrix)
  mesh.instanceMatrix.addUpdateRange(index * 16, 16)
  mesh.instanceMatrix.needsUpdate = true
}

/**
 * Chỉ vẽ, và chỉ dò con trỏ, tới chỗ cuối còn hiện (`shownCount`); không còn chỗ nào thì lưới ra khỏi lượt vẽ. Lưới không vẽ thì không tải gì
 * lên GPU: gộp phần đổi thành cả dãy để danh sách không dài mãi và lần vẽ sau không sót chỗ nào.
 */
export function drawInstances(mesh: InstancedMesh, count: number) {
  mesh.count = count
  mesh.visible = count > 0
  if (count > 0) return
  for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
    attribute?.clearUpdateRanges()
    attribute?.addUpdateRange(0, attribute.array.length)
  }
}

/**
 * Frustum culling is disabled, but raycast still checks the mesh sphere.
 * Cover all effective boxes AND their drop path, including future cargo.
 * `interior` có (kiện vào thùng từ cửa sau, `cargo-entry.ts`) thì bao thêm hộp lúc bắt đầu — ngoài cửa sau, đã nhấc: đường đi chỉ
 * giảm dần theo X và Y nên nằm trọn giữa hộp đó và chỗ đặt.
 * Rebuild only on geometry changes; step/slice/spring never scan bounds.
 */
export function cargoBounds(placements: readonly ScenePlacement[], innerWidthCm: number, interior?: CargoInterior | null): Sphere {
  const bounds = new Box3()
  for (const p of placements) {
    const reachX = interior ? entryStartDx(p, interior) : 0
    const lift = interior ? Math.max(DROP_HEIGHT, entryLift(p, interior)) : DROP_HEIGHT
    const [min, max] = boxCorners(p, innerWidthCm)
    bounds.expandByPoint(corner.set(min[0] - HULL_PADDING, min[1] - HULL_PADDING, min[2] - HULL_PADDING))
    bounds.expandByPoint(corner.set(max[0] + reachX + HULL_PADDING, max[1] + lift + HULL_PADDING, max[2] + HULL_PADDING))
  }
  return placements.length ? bounds.getBoundingSphere(new Sphere()) : new Sphere(new Vector3(), 0)
}
