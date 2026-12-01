import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { PILLAR_OUT } from './van-ghost'
import { gridOf, smoothUnion, steps } from './van-mesh'
import type { P3, Side, VanSurface } from './van-surface'

/** Đuôi van: cản liền thân bo góc, đèn hậu dựng đứng ôm trụ D. Mọi đỉnh sau cửa (x ≥ L), dưới sàn hoặc ngoài vách. */

/** Cản sau nhô sau cửa chừng này; biển số van dán lên mặt cản (`LicensePlate`). */
export const VAN_BUMPER_OUT = 0.07
/** Góc cản ôm ra hông: sâu theo x và nhô khỏi hông; mép trên, dưới thụt vào cho tròn cạnh. */
const WRAP = 0.1
const PROUD = 0.012
const ROUND = 0.022
const LIP = 0.05
const LAMP_LIFT = 0.006

export function addRearBumper(parts: BufferGeometry[], surface: VanSurface, length: number, m: SceneMaterials, detail: boolean) {
  const { shape, width } = surface
  const [bottom, top] = shape.rearBumper
  const half = width / 2 + shape.wall + PROUD
  const depth = VAN_BUMPER_OUT + WRAP
  const across = detail
    ? [...steps(0, 1, 12).map((t) => -1 + 0.14 * t), ...steps(-0.86, 0.86, 4).slice(1), ...steps(0, 1, 12).slice(1).map((t) => 0.86 + 0.14 * t)]
    : [-1, -0.985, -0.93, 0, 0.93, 0.985, 1]
  const rim = (sigma: number, y: number, inset: number): P3 => {
    const s = Math.abs(sigma)
    const x = length + VAN_BUMPER_OUT - inset - depth * (1 - Math.max(0, 1 - s ** 9) ** (1 / 9))
    return [x, y, width / 2 + sigma * (half - inset * 0.5)]
  }
  const inward = (y: number, low: number, high: number) => {
    const near = Math.min(y - low, high - y)
    return near >= ROUND ? 0 : ROUND - Math.sqrt(Math.max(0, ROUND * ROUND - (ROUND - near) ** 2))
  }
  const rows = detail ? [bottom, bottom + ROUND * 0.4, bottom + ROUND, bottom + LIP, top - ROUND, top - ROUND * 0.4, top] : [bottom, bottom + LIP, top]
  const skin = (from: number, to: number) => gridOf(across, rows.filter((y) => y >= from - 1e-9 && y <= to + 1e-9), (sigma, y) => rim(sigma, y, inward(y, bottom, top)), true)
  const split = bottom + LIP
  parts.push(tintGeometry(smoothUnion([skin(split, top)]), m.vanPaint))
  parts.push(tintGeometry(smoothUnion([skin(bottom, split)]), m.chassis))
  // Nắp trên và đáy: từ mép cản về mặt đuôi
  const cap = (y: number, flip: boolean) => gridOf(across, [0, 1], (sigma, v) => {
    const [x, , z] = rim(sigma, y, inward(y, bottom, top))
    return [v === 0 ? x : Math.min(x, length), y, z]
  }, flip)
  parts.push(tintGeometry(cap(top, true), m.chassis), tintGeometry(cap(bottom, false), m.chassis))
}

/** Đèn hậu đứng trên trụ D, ôm từ hông ra mặt sau: lùi (trắng) · xi-nhan (hổ phách) · phanh (đỏ). */
export function addTailLamps(parts: BufferGeometry[], surface: VanSurface, length: number, m: SceneMaterials, detail: boolean) {
  const { shape, width, height, shoulderY } = surface
  const back = length + PILLAR_OUT
  const bottom = Math.max(0.05, shape.rearBumper[1] + 0.05)
  const tall = Math.min(0.62, Math.max(0.3, height * 0.36))
  const top = Math.min(bottom + tall, shoulderY - 0.02)
  if (top - bottom < 0.1) return
  const at = (t: number) => bottom + (top - bottom) * t
  const bands: readonly (readonly [number, number, string])[] = [[0, 0.16, m.light], [0.17, 0.36, m.marker], [0.37, 1, m.tailLight]]
  const inner = (side: Side) => (side < 0 ? -0.004 : width + 0.004)
  for (const side of [-1, 1] as const) {
    const lamp = (from: number, to: number, lift: number, grow: number) => gridOf([0, 1, 2, 3], steps(at(from) - grow, at(to) + grow, detail ? 4 : 1), (i, y) => {
      if (i === 0) return surface.sidePoint(length - 0.055 - grow, y, side, lift)
      const [, , z] = surface.sidePoint(back, y, side, lift)
      // Cạnh vát nhỏ ở góc để đèn không có gờ nhọn
      if (i === 1) return [back - 0.012, y, z]
      if (i === 2) return [back + lift, y, z - side * 0.018]
      return [back + lift, y, inner(side)]
    }, side < 0)
    if (detail) parts.push(tintGeometry(lamp(0, 1, LAMP_LIFT * 0.5, 0.01), m.outline))
    for (const [from, to, color] of bands) parts.push(tintGeometry(lamp(from, to, LAMP_LIFT, 0), color))
  }
}
