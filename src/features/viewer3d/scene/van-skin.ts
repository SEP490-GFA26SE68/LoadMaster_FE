import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { gridOf, mergedFlat, smoothUnion, steps } from './van-mesh'
import type { P2, VanShape } from './van-shape'
import type { P3, Side, VanSurface } from './van-surface'

/**
 * Vỏ sơn **đặc** của van: cả cabin (mũi ôm góc, hông, nóc tới vách trước lòng thùng) và thân dưới sàn chạy suốt xe, cắt vòm trên mỗi bánh.
 * Một draw. Phần hông và nóc quanh lòng thùng không ở đây mà là vỏ mờ (`van-ghost.ts`), nên kiện luôn thấy được.
 */

/** Hốc bánh tối, sâu chừng này vào trong. */
export const WELL_DEPTH = 0.3
const WELL_STEPS = 14

/** Cao độ của các hàng lưới: mọi điểm mặt cắt mũi, chia đều và vai nóc; hàng sát nhau quá thì bỏ. */
function heights(surface: VanSurface, from: number, to: number, gap: number): number[] {
  const { profile, shoulderY } = surface
  const all = [...profile.points.map(([, y]) => y), ...steps(from, to, 8), ...steps(shoulderY, surface.shape.roofY, 10)]
    .filter((y) => y > from && y < to).sort((a, b) => a - b)
  const rows = [from]
  for (const y of all) if (y - rows[rows.length - 1]! > gap && to - y > gap / 2) rows.push(y)
  return [...rows, to]
}

/** Cột σ của mũi, dày dần về hai góc nơi mặt quay nhanh; nẹp dán trên mũi dùng cùng cột nên không bị sơn chọc xuyên. */
export const noseColumns = (detail: boolean) => sigmas(detail ? 20 : 6)
const sigmas = (half: number) => {
  const right = Array.from({ length: half + 1 }, (_, i) => Math.sin(((i / half) * Math.PI) / 2) ** 0.72)
  return [...right.slice(1).reverse().map((s) => -s), ...right]
}

function cabin(surface: VanSurface, detail: boolean): BufferGeometry[] {
  const { shape } = surface
  const rows = heights(surface, 0, shape.roofY, detail ? 0.012 : 0.07)
  const across = noseColumns(detail)
  const along = steps(0, 1, detail ? 8 : 3)
  const flank = (t: number, y: number, side: Side): P3 => {
    const x = surface.nose(y, side)[0] * (1 - t)
    return surface.sidePoint(x, y, side)
  }
  const roof = gridOf(across, along, (sigma, t) => {
    const x = surface.nose(shape.roofY, sigma)[0] * (1 - t)
    return [x, shape.roofY, surface.width / 2 + sigma * surface.halfWidth(x, shape.roofY)]
  })
  return [
    gridOf([...along].reverse(), rows, (t, y) => flank(t, y, -1)),
    gridOf(across, rows, (sigma, y) => surface.nose(y, sigma)),
    gridOf(along, rows, (t, y) => flank(t, y, 1)),
    roof,
  ]
}

/** Góc của vòm bánh từ chân thân phía mũi tới chân thân phía đuôi. */
export function archSweep({ sillY, wheelY, archRadius }: VanShape, count: number): number[] {
  const foot = Math.asin(Math.max(-1, Math.min(1, (sillY - wheelY) / archRadius)))
  return steps(Math.PI - foot, foot, count)
}

/** Hàng cao độ của thân dưới sàn, từ chân thân tới sàn; mũi và hai hông cùng hàng nên góc cản khép kín. */
export function lowerRows(surface: VanSurface, detail: boolean): number[] {
  const { sillY, wheelY } = surface.shape
  const rows = heights(surface, sillY, 0, detail ? 0.012 : 0.07)
  if (sillY >= wheelY) return rows
  return [...rows.filter((y) => Math.abs(y - wheelY) > 0.006 || y === sillY), wheelY].sort((a, b) => a - b)
}

/** Nửa bề rộng vòm ở chân vòm: dưới trục mép vòm chạy thẳng xuống chân thân. */
function archFoot({ sillY, wheelY, archRadius: R }: VanShape) {
  const bottom = Math.max(sillY, wheelY)
  return { bottom, half: Math.sqrt(Math.max(0, R * R - (bottom - wheelY) ** 2)) }
}

/** Thân dưới sàn: mũi, hai hông cắt hốc bánh. */
function lower(surface: VanSurface, length: number, detail: boolean): BufferGeometry[] {
  const { shape } = surface
  const { wheelY, archRadius: R } = shape
  const rows = lowerRows(surface, detail)
  const parts = [gridOf(noseColumns(detail), rows, (sigma, y) => surface.nose(y, sigma))]
  const { bottom, half } = archFoot(shape)
  const rise = rows.filter((y) => y >= bottom - 1e-6).map((y) => (y - bottom) / -bottom)
  const sweep = archSweep({ ...shape, sillY: bottom }, detail ? WELL_STEPS * 2 : 8)
  const arches = shape.axles.filter((x) => x + R < length)
  for (const side of [-1, 1] as const) {
    const flip = side < 0
    const panel = (from: (y: number) => number, to: number) => parts.push(gridOf(steps(0, 1, 4), rows,
      (u, y) => surface.sidePoint(from(y) + (to - from(y)) * u, y, side), flip))
    arches.forEach((axle, i) => {
      panel(i === 0 ? (y) => surface.nose(y, side)[0] : () => arches[i - 1]! + half, axle - half)
      parts.push(gridOf(sweep, rise, (angle, v) => {
        const foot = wheelY + R * Math.sin(angle)
        return surface.sidePoint(axle + R * Math.cos(angle), foot * (1 - v), side)
      }, flip))
    })
    const rear = arches.at(-1)
    panel(rear === undefined ? (y) => surface.nose(y, side)[0] : () => rear + half, length)
  }
  return parts
}

/** Lòng hốc bánh: lót tối theo vòm rồi thẳng xuống chân thân, cùng một vách tối phía trong. */
function wells(surface: VanSurface, length: number, detail: boolean): BufferGeometry[] {
  const { shape, width } = surface
  const { sillY, wheelY, archRadius: R, axles } = shape
  const { bottom, half } = archFoot(shape)
  const arc = archSweep({ ...shape, sillY: bottom }, detail ? WELL_STEPS : 6).map((a): P2 => [R * Math.cos(a), R * Math.sin(a)])
  const path = bottom > sillY ? [[-half, sillY - wheelY] as P2, ...arc, [half, sillY - wheelY] as P2] : arc
  const index = path.map((_, i) => i)
  const foot = path[0]![1]
  return axles.filter((x) => x + R < length).flatMap((axle) => ([-1, 1] as const).flatMap((side) => {
    const at = (i: number, inward: number, k = 1): P3 => [axle + path[i]![0] * k, wheelY + foot + (path[i]![1] - foot) * k,
      width / 2 + side * (surface.halfWidth(axle, wheelY) - 0.004 - inward)]
    return [
      gridOf(index, [0, WELL_DEPTH], (i, inward) => at(i, inward), side > 0),
      gridOf(index, [0.02, 1], (i, k) => at(i, WELL_DEPTH, k), side > 0),
    ]
  }))
}

export function vanSkin(surface: VanSurface, length: number, m: SceneMaterials, detail: boolean): BufferGeometry {
  const { sillY } = surface.shape
  const tail = gridOf(steps(-1, 1, 6), steps(sillY, 0, 3), (sigma, y) =>
    [length, y, surface.width / 2 + sigma * surface.halfWidth(length, y)], true)
  return mergedFlat([
    tintGeometry(smoothUnion([...cabin(surface, detail), ...lower(surface, length, detail)]), m.vanPaint),
    tintGeometry(tail, m.vanPaint),
    ...wells(surface, length, detail).map((part) => tintGeometry(part, m.wheel)),
  ])
}
