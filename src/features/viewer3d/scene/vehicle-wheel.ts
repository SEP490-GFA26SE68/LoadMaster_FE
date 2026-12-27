import type { VanBodyStyle } from '@/types/vehicle-body-style'
import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, LatheGeometry, Matrix4, Vector2, type BufferGeometry } from 'three'
import type { VehicleDetail } from '../usePerformanceFlags'
import type { CabKind } from './cab-shape'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import type { TruckLayout, TruckWheel } from './truck-layout'
import { mergedFlat } from './van-mesh'

/**
 * Bánh xe theo loại xe: lốp tròn vai, mâm khác nhau theo cabin (6 lỗ 5 ốc → 10 lỗ 10 ốc) hay dáng van (8 lỗ tròn, 5 lỗ dài, 10 nan, 6 lỗ
 * lớn). Trục bánh là y, +y là mặt ngoài: chỉ mặt ngoài có mâm chi tiết, mặt trong là một đĩa — `wheelMatrix` quay mỗi bên cho mặt ngoài
 * hướng ra khỏi xe. Mọi bánh của xe dùng chung một hình trong một InstancedMesh.
 */

type Rim = {
  /** Bán kính mâm so với bán kính lốp */
  readonly ratio: number
  readonly holes: number
  readonly opening: 'round' | 'long' | 'spoke'
  readonly nuts: number
  /** Mâm lõm vào và moay-ơ nhô ra, theo nửa bề rộng lốp */
  readonly dish: number
  readonly hub: number
}

const TRUCK_RIMS: Record<CabKind, Rim> = {
  light: { ratio: 0.6, holes: 6, opening: 'round', nuts: 5, dish: 0.34, hub: 0.1 },
  medium: { ratio: 0.6, holes: 6, opening: 'long', nuts: 6, dish: 0.4, hub: 0.16 },
  heavy: { ratio: 0.6, holes: 8, opening: 'round', nuts: 8, dish: 0.46, hub: 0.2 },
  'heavy-tandem': { ratio: 0.62, holes: 10, opening: 'round', nuts: 10, dish: 0.5, hub: 0.26 },
}

const VAN_RIMS: Record<VanBodyStyle, Rim> = {
  VAN_MINI_FLAT: { ratio: 0.64, holes: 8, opening: 'round', nuts: 4, dish: 0.16, hub: 0.02 },
  VAN_MINI_HOOD: { ratio: 0.66, holes: 5, opening: 'long', nuts: 5, dish: 0.14, hub: 0.02 },
  VAN_MID: { ratio: 0.7, holes: 10, opening: 'spoke', nuts: 0, dish: 0.08, hub: 0.04 },
  VAN_LARGE: { ratio: 0.64, holes: 6, opening: 'round', nuts: 5, dish: 0.2, hub: 0.24 },
}

const TREADS = 20

export function rimOf(layout: Pick<TruckLayout, 'van' | 'cabKind'>): Rim {
  return layout.van ? VAN_RIMS[layout.van.style] : TRUCK_RIMS[layout.cabKind ?? 'light']
}

/** Đĩa tròn quay mặt ra ngoài (+y); `inward` quay vào gầm. */
const disc = (radius: number, segments: number, inward = false) =>
  new CircleGeometry(radius, segments).rotateX(inward ? Math.PI / 2 : -Math.PI / 2)

/** LatheGeometry để nguyên độ dài đoạn cuối làm pháp tuyến của mép cuối: không chuẩn hoá thì mép vành bị lệch sáng. */
const withUnitNormals = (geometry: BufferGeometry) => {
  geometry.normalizeNormals()
  return geometry
}

const lathe = (points: readonly (readonly [number, number])[], segments: number) =>
  withUnitNormals(new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), segments))

function openings(rim: Rim, radius: number, y: number): BufferGeometry[] {
  const pitch = (2 * Math.PI * radius * 0.68) / rim.holes
  return Array.from({ length: rim.holes }, (_, i) => {
    const shape = rim.opening === 'round'
      ? disc(Math.min(radius * 0.15, pitch * 0.36), 8)
      : rim.opening === 'long'
        ? disc(1, 10).scale(radius * 0.13, 1, pitch * 0.33)
        : disc(1, 8).scale(radius * 0.27, 1, pitch * 0.24)
    return shape.translate(radius * 0.68, y, 0).rotateY((-(i + 0.5) * 2 * Math.PI) / rim.holes)
  })
}

export function vehicleWheel(layout: TruckLayout, m: SceneMaterials, detail: VehicleDetail): BufferGeometry {
  const R = layout.wheelRadius, half = layout.tireWidth / 2
  const rim = rimOf(layout), rimR = R * rim.ratio
  const parts: BufferGeometry[] = []
  const add = (part: BufferGeometry, color: string) => parts.push(tintGeometry(part, color))
  if (detail === 'simple') {
    add(new CylinderGeometry(R, R, half * 2, 16), m.wheel)
    add(disc(rimR, 12).translate(0, half + 0.004, 0), m.metal)
    add(disc(rimR * 0.36, 8).translate(0, half + 0.008, 0), m.chassis)
    return mergedFlat(parts)
  }
  // Gai lốp xe tải nhô 8 mm khỏi thân lốp, đỉnh gai đúng bán kính bánh
  const body = layout.van ? R : R - 0.008
  add(lathe([
    [rimR, -half * 0.9], [R * 0.86, -half], [R * 0.97, -half * 0.86], [body, -half * 0.6],
    [body, half * 0.6], [R * 0.97, half * 0.86], [R * 0.86, half], [rimR, half * 0.9],
  ], 28), m.wheel)
  if (!layout.van) {
    for (let i = 0; i < TREADS; i++) {
      add(new BoxGeometry(0.018, half * 1.5, R * 0.16).translate(R * 0.9968 - 0.009, 0, 0).rotateY((-i * 2 * Math.PI) / TREADS), m.chassis)
    }
  }
  // Mâm: vành ngoài → lòng lõm → đĩa mâm → chân moay-ơ
  const deep = half * (0.9 - rim.dish), face = deep + half * 0.05
  const hubR = rimR * 0.3, hubY = Math.min(half, deep + half * rim.hub + 0.012)
  add(lathe([[rimR * 1.03, half * 0.9], [rimR * 0.97, half * 0.98], [rimR * 0.9, half * 0.9], [rimR * 0.86, deep]], 24), m.light)
  add(lathe([[rimR * 0.86, deep], [rimR * 0.5, face], [hubR, face]], 24), m.metal)
  for (const opening of openings(rim, rimR, face + 0.004)) add(opening, m.chassis)
  add(new CylinderGeometry(hubR * 0.82, hubR, hubY - deep, 14, 1, true).translate(0, (hubY + deep) / 2, 0), m.chassis)
  add(disc(hubR * 0.82, 14).translate(0, hubY, 0), m.metal)
  for (let i = 0; i < rim.nuts; i++) {
    add(new ConeGeometry(rimR * 0.045, half * 0.12, 6, 1, true)
      .translate(hubR * 1.32, deep + half * 0.11, 0).rotateY((-i * 2 * Math.PI) / rim.nuts), m.light)
  }
  add(disc(rimR * 1.02, 24, true).translate(0, -half * 0.6, 0), m.chassis)
  return mergedFlat(parts)
}

const roll = new Matrix4(), stand = new Matrix4()

/**
 * Chỗ của một bánh: mặt ngoài (+y của hình) hướng ra khỏi xe ở cả hai bên. `travel` (m) là quãng xe đã đi về phía đầu xe (−x): bánh lăn
 * quanh z đúng quãng đó, cả hai bên cùng chiều.
 */
export function wheelMatrix(target: Matrix4, wheel: TruckWheel, layout: Pick<TruckLayout, 'wheelY' | 'wheelRadius' | 'box'>, travel = 0): Matrix4 {
  const outward = wheel.z > layout.box.width / 2 ? 1 : -1
  roll.makeRotationZ(travel / layout.wheelRadius)
  stand.makeRotationX((outward * Math.PI) / 2)
  return target.makeTranslation(wheel.x, layout.wheelY, wheel.z).multiply(roll).multiply(stand)
}
