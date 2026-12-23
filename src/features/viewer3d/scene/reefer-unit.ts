import type { BufferGeometry } from 'three'
import type { CabKind, Range } from './cab-shape'
import type { SceneMaterials } from './materials'
import { partAdders } from './truck-chassis'
import type { TruckLayout } from './truck-layout'

/**
 * Dàn lạnh treo ngoài vách trước, trên nóc cabin — chỉ khi xe khai vật cản `COOLING_UNIT`. Cỡ theo hạng cabin (rộng × cao × sâu, m): xe nhẹ và
 * trung 1,13 × 0,58 × 0,24, xe nặng 1,59 × 0,46 × 0,52. Mọi mảnh ở x < 0.
 */

export type ReeferBox = { readonly x: Range; readonly y: Range; readonly z: Range }

const SIZE: Record<'light' | 'heavy', readonly [width: number, height: number, depth: number]> = {
  light: [1.13, 0.58, 0.24],
  heavy: [1.59, 0.46, 0.52],
}
const GAP = 0.02
const MIN_HEIGHT = 0.3

export function reeferBox(kind: CabKind, box: TruckLayout['box'], cabTopY: number): ReeferBox {
  const [width, height, depth] = SIZE[kind === 'light' || kind === 'medium' ? 'light' : 'heavy']
  const half = Math.min(width, box.width - 0.2) / 2
  const top = box.height - 0.06
  // Cabin cao gần bằng thùng thì dàn lạnh thấp lại chứ không cắt vào nóc cabin
  const bottom = Math.min(top - MIN_HEIGHT, Math.max(cabTopY + 0.08, top - height))
  return { x: [-GAP - depth, -GAP], y: [bottom, top], z: [box.width / 2 - half, box.width / 2 + half] }
}

/** Hai quạt trên mặt trước dàn lạnh: tâm và bán kính. */
export function reeferFans({ x, y, z }: ReeferBox) {
  const tall = y[1] - y[0], wide = z[1] - z[0]
  const radius = Math.min(tall * 0.36, wide * 0.17)
  return [-0.23, 0.23].map((dz) => ({
    center: [x[0] - 0.012, y[0] + tall * 0.54, (z[0] + z[1]) / 2 + wide * dz] as const, radius,
  }))
}

export function addReefer(parts: BufferGeometry[], unit: ReeferBox, m: SceneMaterials) {
  const { box, cylinder } = partAdders(parts)
  const { x, y, z } = unit
  const cx = (x[0] + x[1]) / 2, cz = (z[0] + z[1]) / 2
  const sx = x[1] - x[0], sy = y[1] - y[0], sz = z[1] - z[0]
  // Vỏ hai bậc cho cạnh trên, dưới lùi vào; khay hứng nước dưới đáy
  box([sx, sy * 0.8, sz], [cx, y[0] + sy * 0.5, cz], m.insulated)
  box([sx * 0.82, sy, sz * 0.94], [cx + sx * 0.09, y[0] + sy * 0.5, cz], m.insulated)
  box([sx * 0.7, 0.03, sz * 0.8], [cx + sx * 0.12, y[0] - 0.012, cz], m.chassis)
  box([0.012, sy * 0.76, sz * 0.92], [x[0] - 0.004, y[0] + sy * 0.5, cz], m.chassis)
  for (const { center: [fx, fy, fz], radius } of reeferFans(unit)) {
    cylinder(radius * 1.12, 0.014, 'x', [fx, fy, fz], m.metal, 20)
    cylinder(radius, 0.018, 'x', [fx - 0.002, fy, fz], m.wheel, 20)
    cylinder(radius * 0.22, 0.03, 'x', [fx - 0.004, fy, fz], m.metal, 10)
    for (const [w, h] of [[radius * 1.9, 0.014], [0.014, radius * 1.9]] as const) box([0.02, h, w], [fx - 0.004, fy, fz], m.metal)
  }
  for (let i = 0; i < 3; i++) box([0.016, 0.012, sz * 0.8], [x[0] - 0.008, y[0] + sy * (0.13 + i * 0.045), cz], m.metal)
}
