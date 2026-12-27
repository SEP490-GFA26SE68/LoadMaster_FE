import { BufferAttribute, BufferGeometry, Color } from 'three'
import type { Vec3 } from './units'

/** Hình học phẳng tô màu theo đỉnh, gộp thành một lệnh vẽ: dùng chung cho sân kho trang giới thiệu và bến xếp hàng của Planner. */

export type Rgb = readonly [number, number, number]
type Footprint = readonly (readonly [number, number])[]

/** Màu token (chuỗi CSS) thành ba kênh, nhân `factor`; chuỗi rỗng (không có CSS) là đen. */
export function tokenRgb(value: string, factor = 1): Rgb {
  const color = (value ? new Color(value) : new Color(0, 0, 0)).multiplyScalar(factor)
  return [color.r, color.g, color.b]
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const UP: Vec3 = [0, 1, 0]

/** Gom tam giác không chỉ mục: vị trí, pháp tuyến phẳng, màu. */
export function createFlatBuilder() {
  const positions: number[] = [], normals: number[] = [], colors: number[] = []
  /** Đa giác lồi phẳng, quay mặt về phía `toward`. */
  const face = (points: readonly Vec3[], color: Rgb, toward: Vec3) => {
    let ring = points
    let normal = cross(sub(ring[1]!, ring[0]!), sub(ring[2]!, ring[0]!))
    if (dot(normal, toward) < 0) { ring = [...ring].reverse(); normal = [-normal[0], -normal[1], -normal[2]] }
    const length = Math.hypot(...normal) || 1
    for (let i = 1; i + 1 < ring.length; i++) {
      for (const p of [ring[0]!, ring[i]!, ring[i + 1]!]) {
        positions.push(...p)
        normals.push(normal[0] / length, normal[1] / length, normal[2] / length)
        colors.push(...color)
      }
    }
  }
  /** Lăng trụ đứng trên đa giác lồi: các mặt bên (quay ra, hoặc vào trong với `inward`) và mặt trên nếu có màu, không đáy. */
  const prism = (footprint: Footprint, bottom: number, top: number, topColor: Rgb | null, sideColor: Rgb, inward = false) => {
    if (topColor) face(footprint.map(([x, z]): Vec3 => [x, top, z]), topColor, UP)
    const cx = footprint.reduce((s, [x]) => s + x, 0) / footprint.length, cz = footprint.reduce((s, [, z]) => s + z, 0) / footprint.length
    footprint.forEach(([x, z], i) => {
      const [nx, nz] = footprint[(i + 1) % footprint.length]!, out = inward ? -1 : 1
      face([[x, bottom, z], [nx, bottom, nz], [nx, top, nz], [x, top, z]], sideColor, [out * ((x + nx) / 2 - cx), 0, out * ((z + nz) / 2 - cz)])
    })
  }
  const box = (min: Vec3, max: Vec3, topColor: Rgb, sideColor: Rgb = topColor) =>
    prism([[min[0], min[2]], [max[0], min[2]], [max[0], max[2]], [min[0], max[2]]], min[1], max[1], topColor, sideColor)
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, color: Rgb) =>
    face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], color, UP)
  /** Khối đùn theo z từ một đa giác lồi (x, y) ngược chiều kim đồng hồ: hai mặt đầu và các mặt quanh. */
  const extrudeZ = (profile: Footprint, z0: number, z1: number, color: Rgb) => {
    for (const z of [z0, z1]) face(profile.map(([x, y]): Vec3 => [x, y, z]), color, [0, 0, z === z0 ? -1 : 1])
    profile.forEach(([x, y], i) => {
      const [nx, ny] = profile[(i + 1) % profile.length]!
      face([[x, y, z0], [nx, ny, z0], [nx, ny, z1], [x, y, z1]], color, [ny - y, x - nx, 0])
    })
  }
  /** Hình nón đa giác (tán cây): đỉnh ở `top`, đáy tròn bán kính `radius` ở `base`. */
  const cone = (x: number, z: number, base: number, top: number, radius: number, sides: number, color: Rgb) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + 0.3, b = ((i + 1) / sides) * Math.PI * 2 + 0.3
      const p: Vec3 = [x + radius * Math.cos(a), base, z + radius * Math.sin(a)], q: Vec3 = [x + radius * Math.cos(b), base, z + radius * Math.sin(b)]
      face([p, [x, top, z], q], color, [(p[0] + q[0]) / 2 - x, 0.3, (p[2] + q[2]) / 2 - z])
    }
  }
  const toGeometry = () => {
    const geometry = new BufferGeometry()
    for (const [name, values] of [['position', positions], ['normal', normals], ['color', colors]] as const)
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), 3))
    geometry.computeBoundingSphere()
    return geometry
  }
  return { face, prism, box, flat, extrudeZ, cone, toGeometry }
}

export type FlatBuilder = ReturnType<typeof createFlatBuilder>
