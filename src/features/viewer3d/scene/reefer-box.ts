import type { CabKind, Range } from './cab-shape'
import type { TruckLayout } from './truck-layout'

/**
 * Dàn lạnh treo ngoài vách trước, trên nóc cabin — chỉ khi xe khai vật cản `COOLING_UNIT`. Cỡ theo hạng cabin (rộng × cao × sâu, m): xe nhẹ và
 * trung 1,13 × 0,58 × 0,24, xe nặng 1,59 × 0,46 × 0,52. Mọi mảnh ở x < 0.
 * Chỉ hình học, không Three.js: `truck-layout` (canh camera, trang giới thiệu) đọc tệp này mà không kéo Three.js theo; mảnh vẽ ở `reefer-unit.ts`.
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
