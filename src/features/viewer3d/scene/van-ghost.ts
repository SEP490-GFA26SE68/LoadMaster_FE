import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { bandOf, gridOf, mergedFlat, smoothUnion, steps } from './van-mesh'
import type { P2 } from './van-shape'
import type { P3, VanSurface } from './van-surface'

/**
 * Thân van quanh lòng thùng: **vỏ mờ** (hông, vai, nóc — một draw trong suốt, mặt đơn, vẽ đậm ở mép nhìn nghiêng) và **khung đặc** hai
 * đầu (trụ B sau cabin, trụ D và xà cửa ở x = L); gân, dầm mép nóc và khung cửa lùa nối hai đầu ở `van-ribs.ts`. Nhìn ra đúng dáng xe
 * mà không che kiện.
 */

/** Trụ D rộng chừng này theo chiều dài xe, và nhô sau cửa chừng này; trụ B ngay sau cabin rộng `PILLAR_B`. */
export const PILLAR = 0.1
export const PILLAR_B = 0.07
export const PILLAR_OUT = 0.015

/** Đường bao ngoài của mặt cắt ngang (z, y) từ sàn hông z nhỏ, qua nóc, tới sàn hông z lớn. */
export function vanOutline(surface: VanSurface, detail: boolean): P2[] {
  const { shape, width, shoulderY } = surface
  const rise = [...steps(0, shoulderY, detail ? 6 : 2), ...steps(0, 1, detail ? 8 : 3).slice(1)
    .map((t) => shoulderY + (shape.roofY - shoulderY) * Math.sin((t * Math.PI) / 2))]
  const half = rise.map((y) => [surface.halfWidth(0.5, y), y] as const)
  const top = half[half.length - 1]![0]
  const across = steps(-1, 1, 6).slice(1, -1).map((s): P2 => [width / 2 + s * top, shape.roofY])
  return [...half.map(([w, y]): P2 => [width / 2 - w, y]), ...across, ...half.reverse().map(([w, y]): P2 => [width / 2 + w, y])]
}

const along = (outline: readonly P2[], x0: number, x1: number, columns: number) =>
  gridOf(outline.map((_, i) => i), steps(x0, x1, columns), (i, x): P3 => [x, outline[i]![1], outline[i]![0]])

export const vanGhost = (surface: VanSurface, length: number, detail: boolean): BufferGeometry =>
  smoothUnion([along(vanOutline(surface, detail), PILLAR_B, length - PILLAR, 1)])

export function vanFrame(surface: VanSurface, length: number, m: SceneMaterials, detail: boolean): BufferGeometry {
  const { width, height } = surface
  const outline = vanOutline(surface, detail)
  const at = (x: number) => outline.map(([z, y]): P3 => [x, y, z])
  const inner = (x: number) => outline.map(([z, y]): P3 => [x, Math.min(height, Math.max(0, y)), Math.min(width, Math.max(0, z))])
  const end = length + PILLAR_OUT
  return mergedFlat([
    smoothUnion([along(outline, 0, PILLAR_B, 1)]),
    smoothUnion([along(outline, length - PILLAR, end, 1)]),
    bandOf(at(end), inner(end), true),
    bandOf(at(0), inner(0), true),
    bandOf(inner(length), inner(end), true),
  ].map((part) => tintGeometry(part, m.vanPaint)))
}
