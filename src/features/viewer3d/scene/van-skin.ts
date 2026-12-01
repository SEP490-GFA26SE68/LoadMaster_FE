import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { gridOf, mergedFlat, smoothUnion, steps } from './van-mesh'
import type { VanShape } from './van-shape'
import type { P3, Side, VanSurface } from './van-surface'

/**
 * Vỏ sơn **đặc** của van: cả cabin (mũi ôm góc, hông, nóc tới vách trước lòng thùng) và thân dưới sàn chạy suốt xe, cắt vòm trên mỗi bánh.
 * Một draw. Phần hông và nóc quanh lòng thùng không ở đây mà là vỏ mờ (`van-ghost.ts`), nên kiện luôn thấy được.
 */

/** Hốc bánh tối, sâu chừng này vào trong. */
const WELL_DEPTH = 0.3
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

/** σ dày dần về hai góc mũi, nơi mặt quay nhanh. */
const sigmas = (half: number) => {
  const right = Array.from({ length: half + 1 }, (_, i) => Math.sin(((i / half) * Math.PI) / 2) ** 0.72)
  return [...right.slice(1).reverse().map((s) => -s), ...right]
}

function cabin(surface: VanSurface, detail: boolean): BufferGeometry[] {
  const { shape } = surface
  const rows = heights(surface, 0, shape.roofY, detail ? 0.012 : 0.07)
  const across = sigmas(detail ? 20 : 6)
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

/** Thân dưới sàn: mũi, hai hông cắt hốc bánh, mặt đuôi. */
function lower(surface: VanSurface, length: number, detail: boolean): BufferGeometry[] {
  const { shape } = surface
  const { sillY, wheelY, archRadius: R } = shape
  const parts = [gridOf(sigmas(detail ? 20 : 6), heights(surface, sillY, 0, detail ? 0.012 : 0.07), (sigma, y) => surface.nose(y, sigma))]
  const rise = steps(0, 1, detail ? 5 : 2)
  // Mép panen quanh vòm: dưới trục theo đường tròn, từ trục trở lên thẳng đứng ở ±R (vòm tự lấp phần trên)
  const edge = (y: number) => (sillY < wheelY && y >= wheelY ? R : Math.sqrt(Math.max(0, R * R - (Math.min(y, Math.max(sillY, wheelY)) - wheelY) ** 2)))
  const arches = shape.axles.filter((x) => x + R < length)
  for (const side of [-1, 1] as const) {
    const flip = side < 0
    arches.forEach((axle, i) => {
      const before = i === 0 ? null : arches[i - 1]!
      parts.push(gridOf(steps(0, 1, 4), rise, (u, v) => {
        const y = sillY * (1 - v)
        const from = before === null ? surface.nose(y, side)[0] : before + edge(y)
        return surface.sidePoint(from + (axle - edge(y) - from) * u, y, side)
      }, flip))
      const sweep = archSweep({ ...shape, sillY: Math.max(sillY, wheelY) }, detail ? WELL_STEPS * 2 : 8)
      parts.push(gridOf(sweep, rise, (angle, v) => {
        const bottom = wheelY + R * Math.sin(angle)
        return surface.sidePoint(axle + R * Math.cos(angle), bottom * (1 - v), side)
      }, flip))
    })
    const rear = arches.length ? arches[arches.length - 1]! : null
    parts.push(gridOf(steps(0, 1, 4), rise, (u, v) => {
      const y = sillY * (1 - v)
      const from = rear === null ? surface.nose(y, side)[0] : rear + edge(y)
      return surface.sidePoint(from + (length - from) * u, y, side)
    }, flip))
  }
  return parts
}

/** Lòng hốc bánh: nửa trụ tối cùng một vách tối phía trong. */
function wells(surface: VanSurface, length: number, detail: boolean): BufferGeometry[] {
  const { shape, width } = surface
  const { wheelY, archRadius: R, axles } = shape
  const sweep = archSweep(shape, detail ? WELL_STEPS : 6)
  return axles.filter((x) => x + R < length).flatMap((axle) => ([-1, 1] as const).flatMap((side) => {
    const arc = (angle: number, inward: number, k = 1): P3 => [axle + R * k * Math.cos(angle), wheelY + R * k * Math.sin(angle),
      width / 2 + side * (surface.halfWidth(axle, wheelY) - 0.004 - inward)]
    return [
      gridOf(sweep, [0, WELL_DEPTH], (angle, inward) => arc(angle, inward), side > 0),
      gridOf(sweep, [0.02, 1], (angle, k) => arc(angle, WELL_DEPTH, k), side > 0),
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
