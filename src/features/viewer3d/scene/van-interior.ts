import { BoxGeometry, TorusGeometry, type BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { gridOf, patchOf } from './van-mesh'
import { flankGuide, screenArea } from './van-openings'
import type { P2 } from './van-shape'
import type { P3, VanSurface } from './van-surface'

/**
 * Trong cabin van, thấy qua kính trong: lót tối quay vào trong, bảng điều khiển, vô lăng bên trái (Việt Nam lái bên trái), hai ghế trước và vách
 * ngăn với lòng thùng. Gộp vào chi tiết của xe (vật liệu một mặt), nên lót phía gần camera tự biến mất.
 */

/** Lót nằm phía trong vỏ sơn chừng này. */
const INSET = 0.02
/** Mặt sau cabin, ngay trước vách trước của lòng thùng. */
const BULKHEAD_X = -0.02
const SEAT_TILT = 0.2

export function addInterior(parts: BufferGeometry[], surface: VanSurface, m: SceneMaterials) {
  const add = (part: BufferGeometry, color: string) => parts.push(tintGeometry(part, color))
  const { width, shape, shoulderY } = surface
  const mid = width / 2
  const { low } = screenArea(surface)
  const roof = shape.roofY - INSET

  // Lót hai hông, chừa đúng ô cửa sổ; và lót nóc
  const guide = flankGuide(surface, true)
  const rows = [0.01, ...new Set([low, ...liningRows(surface)]), roof].sort((a, b) => a - b)
  const table = rows.map((y) => {
    const [front = 0, ...rest] = guide.at(y)
    return [front, ...rest.map((x) => front + (x - front) * (1 - BULKHEAD_X / front))]
  })
  const index = table[0]!.map((_, i) => i)
  const row = rows.map((_, r) => r)
  const cell = (c: number, r: number) => guide.open(c, rows[r]!, rows[r + 1]!)
  add(gridOf(index, row, (c, r) => surface.sidePoint(table[r]![c]!, rows[r]!, 1, -INSET), true, cell), m.chassis)
  add(gridOf(index, row, (c, r) => surface.sidePoint(table[r]![c]!, rows[r]!, -1, -INSET), false, cell), m.chassis)
  const front = surface.nose(roof, 1)[0]
  add(gridOf([-1, -0.5, 0, 0.5, 1], [front, front / 2, BULKHEAD_X], (sigma, x) => [x, roof, mid + sigma * surface.halfWidth(x, roof) * 0.98], true), m.chassis)

  // Bảng điều khiển từ chân kính gió vào trong, sàn cabin
  const sill = surface.frontPoint(low, 0)[0]
  const dash = sill + 0.42
  const across = [-0.94, -0.5, 0, 0.5, 0.94]
  const lip = (sigma: number): P3 => surface.frontPoint(low - 0.03, sigma, -INSET)
  const edge = (sigma: number, y: number): P3 => {
    const x = Math.max(dash, lip(sigma)[0] + 0.12)
    return [x, y, mid + sigma * (surface.halfWidth(x, y) - 0.03)]
  }
  add(gridOf(across, [0, 1, 2], (sigma, k) => (k === 0 ? edge(sigma, 0.02) : k === 1 ? edge(sigma, low - 0.05) : lip(sigma)), true), m.wheel)
  add(gridOf([-0.94, 0.94], [dash, BULKHEAD_X], (sigma, x) => [x, 0.02, mid + sigma * (surface.halfWidth(x, 0.02) - 0.03)]), m.wheel)

  // Vách ngăn cabin với lòng thùng
  const half = surface.halfWidth(BULKHEAD_X, low) - 0.03
  const wall: P2[] = [[mid - half, 0.01], [mid + half, 0.01], [mid + half, shoulderY], [mid + half * 0.86, roof - 0.03], [mid - half * 0.86, roof - 0.03], [mid - half, shoulderY]]
  add(patchOf(wall, 5, ([z, y]) => [BULKHEAD_X, y, z]), m.trim)

  const seat = Math.min(-0.4, dash + 0.72)
  for (const side of [-1, 1]) addSeat(add, [seat, 0, mid + side * width * 0.25], Math.min(0.5, width * 0.34), low, m)
  const wheel = new TorusGeometry(0.17, 0.015, 5, 16).rotateY(Math.PI / 2).rotateZ(0.65)
  add(wheel.translate(dash + 0.12, low + 0.04, mid + width * 0.25), m.chassis)
}

const liningRows = (surface: VanSurface) => {
  const top = Math.min(surface.shoulderY - 0.02, surface.profile.glassTop - 0.03)
  return [top, (top + surface.shape.roofY) / 2]
}

/** Một ghế: đệm, lưng ngả, tựa đầu nhô khỏi mép dưới cửa sổ. */
function addSeat(add: (part: BufferGeometry, color: string) => void, [x, , z]: P3, wide: number, sill: number, m: SceneMaterials) {
  const back = sill + 0.22
  add(new BoxGeometry(0.46, 0.14, wide).translate(x - 0.2, 0.12, z), m.wheel)
  add(new BoxGeometry(0.12, back, wide).translate(0, back / 2, 0).rotateZ(-SEAT_TILT).translate(x, 0.12, z), m.wheel)
  add(new BoxGeometry(0.09, 0.17, wide * 0.5).translate(0, back + 0.13, 0).rotateZ(-SEAT_TILT).translate(x, 0.12, z), m.wheel)
}
