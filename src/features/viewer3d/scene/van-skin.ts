import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { gridOf, mergedFlat, smoothUnion, steps } from './van-mesh'
import { flankGuide, noseGuide, openingRows, type GridGuide } from './van-openings'
import type { P2, VanShape } from './van-shape'
import type { P3, VanSurface } from './van-surface'

/**
 * Vỏ sơn **đặc** của van: cả cabin (mũi ôm góc, hông, nóc tới vách trước lòng thùng) và thân dưới sàn chạy suốt xe, cắt vòm trên mỗi bánh.
 * Một draw. Phần hông và nóc quanh lòng thùng không ở đây mà là vỏ mờ (`van-ghost.ts`), nên kiện luôn thấy được.
 */

/** Hốc bánh tối, sâu chừng này vào trong. */
export const WELL_DEPTH = 0.3
const WELL_STEPS = 14

/**
 * Cao độ các hàng lưới: thêm hàng khi mặt mũi hoặc mặt hông đã đi đủ xa hay quay đủ góc, nên chỗ phẳng thưa và chỗ cong dày. Luôn có các hàng
 * `must` (mép ô kính, tâm bánh); hàng tự chọn sát chúng thì bỏ.
 */
function rowsOf(surface: VanSurface, from: number, to: number, must: readonly number[], detail: boolean): number[] {
  const [stride, turn, gap] = detail ? [0.11, 0.18, 0.03] : [0.36, 0.6, 0.09]
  const fine = 240
  const h = (to - from) / fine
  const curves = [surface.frontX, (y: number) => surface.halfWidth(0, y)]
  const rows: number[] = []
  let spent = 0
  for (let i = 1; i < fine; i++) {
    const y = from + h * i
    spent += Math.max(...curves.map((x) => {
      const [before, after] = [(x(y) - x(y - h)) / h, (x(y + h) - x(y)) / h]
      return (Math.hypot(1, before) * h) / stride + Math.abs(Math.atan(after) - Math.atan(before)) / turn
    }))
    if (spent < 1) continue
    rows.push(y)
    spent = 0
  }
  const fixed = [from, ...must.filter((y) => y > from + 0.004 && y < to - 0.004).sort((a, b) => a - b), to]
    .filter((y, i, all) => i === 0 || y - all[i - 1]! > 1e-6)
  return [...rows.filter((y) => fixed.every((at) => Math.abs(at - y) > gap)), ...fixed].sort((a, b) => a - b)
}

/** Cột σ của mũi, dày dần về hai góc nơi mặt quay nhanh; nẹp dán trên mũi dùng cùng cột nên không bị sơn chọc xuyên. */
export const noseColumns = (detail: boolean) => sigmas(detail ? 12 : 4)
const sigmas = (half: number) => {
  const right = Array.from({ length: half + 1 }, (_, i) => Math.sin(((i / half) * Math.PI) / 2) ** 0.72)
  return [...right.slice(1).reverse().map((s) => -s), ...right]
}

/** Mũi, hai hông và nóc của cabin; bản đủ chừa ô kính gió và cửa sổ hông. */
function cabin(surface: VanSurface, detail: boolean): BufferGeometry[] {
  const { roofY } = surface.shape
  const rows = rowsOf(surface, 0, roofY, detail ? openingRows(surface) : [], detail)
  const across = noseGuide(surface, noseColumns(detail), detail)
  const along = flankGuide(surface, detail)
  const columns = (guide: GridGuide) => {
    const table = rows.map((y) => guide.at(y))
    return { index: table[0]!.map((_, i) => i), row: rows.map((_, r) => r), of: (c: number, r: number) => table[r]![c]! }
  }
  const [nose, flank] = [columns(across), columns(along)]
  const open = (guide: GridGuide) => (c: number, r: number) => guide.open(c, rows[r]!, rows[r + 1]!)
  const last = flank.index.length - 1
  const top = rows.length - 1
  return [
    gridOf(nose.index, nose.row, (c, r) => surface.nose(rows[r]!, nose.of(c, r)), false, open(across)),
    gridOf(flank.index, flank.row, (c, r) => surface.sidePoint(flank.of(c, r), rows[r]!, 1), false, open(along)),
    gridOf([...flank.index].reverse(), flank.row, (c, r) => surface.sidePoint(flank.of(c, r), rows[r]!, -1), false,
      (c, r) => open(along)(last - 1 - c, r)),
    gridOf(nose.index, flank.index, (c, i) => {
      const sigma = nose.of(c, top)
      const x = surface.nose(roofY, sigma)[0] * (flank.of(i, top) / flank.of(0, top))
      return [x, roofY, surface.width / 2 + sigma * surface.halfWidth(x, roofY)]
    }),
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
  return rowsOf(surface, sillY, 0, sillY < wheelY ? [wheelY] : [], detail)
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
  const sweep = archSweep({ ...shape, sillY: bottom }, detail ? 18 : 6)
  const arches = shape.axles.filter((x) => x + R < length)
  for (const side of [-1, 1] as const) {
    const flip = side < 0
    const panel = (from: (y: number) => number, to: number) => parts.push(gridOf(steps(0, 1, detail ? 4 : 2), rows,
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
