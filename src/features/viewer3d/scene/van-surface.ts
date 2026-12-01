import type { VanBodyStyle } from '@/types/vehicle-body-style'
import { vanProfile, type VanProfile } from './van-profile'
import type { VanShape } from './van-shape'

/**
 * Mặt ngoài của thân van (thuần, mét): hông cong nhẹ, vai nóc elip, mũi ôm hai góc bằng superellipse. Mọi thứ dán lên xe — kính, đèn,
 * khe cửa, nẹp — lấy điểm và pháp tuyến ở đây nên luôn bám mặt cong. Hông không bao giờ vào lòng thùng (x ≥ 0, 0 ≤ y ≤ H).
 */
export type P3 = readonly [number, number, number]
export type Side = -1 | 1

export interface VanSurface {
  readonly shape: VanShape
  readonly profile: VanProfile
  readonly width: number
  readonly height: number
  /** Vai nóc bắt đầu cong từ cao độ này */
  readonly shoulderY: number
  frontX(y: number): number
  /** Nửa bề rộng ngoài tại (x, y) */
  halfWidth(x: number, y: number): number
  /** Góc mũi sâu chừng này theo x tại cao độ y; hông bắt đầu ở `frontX(y) + cornerDepth(y)` */
  cornerDepth(y: number): number
  /** Điểm trên mặt mũi: σ từ −1 (hông z nhỏ) qua 0 (giữa xe) tới 1 (hông z lớn) */
  nose(y: number, sigma: number): P3
  frontPoint(y: number, sigma: number, offset?: number): P3
  sidePoint(x: number, y: number, side: Side, offset?: number): P3
}

type Four = readonly [number, number, number, number]

/** Góc mũi sâu theo x tại chân cản, mép nắp, chân kính, đỉnh kính. */
const CORNER: Record<VanBodyStyle, Four> = {
  VAN_MINI_FLAT: [0.22, 0.24, 0.3, 0.34],
  VAN_MINI_HOOD: [0.26, 0.32, 0.4, 0.42],
  VAN_MID: [0.34, 0.42, 0.5, 0.5],
  VAN_LARGE: [0.34, 0.44, 0.55, 0.5],
}
/** Số mũ superellipse của mũi nhìn từ trên: cản vuông vai hơn, kính tròn hơn. */
const EXPONENT: Four = [3.4, 3, 2.7, 2.5]
/** Vách mỏng dần lên nóc; phần gần nóc còn chừng này bề dày. */
const WALL_AT_ROOF = 0.75
/** Vai nóc: bán trục ngang theo bề dày vách, và phần bề dày nóc mà elip được hạ xuống ở góc lòng thùng. */
const SHOULDER_REACH = 2.6
const SHOULDER_DROP = 0.85
/** Cabin thót vào mỗi bên chừng này ở đỉnh kính, hết dần tới vách trước. */
const CABIN_TUCK = 0.05
const SILL_TUCK = 0.03
const BELT = 0.35

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const smooth = (t: number) => {
  const k = clamp(t, 0, 1)
  return k * k * (3 - 2 * k)
}

function blend(stops: readonly number[], values: readonly number[], at: number): number {
  if (at <= stops[0]!) return values[0]!
  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1]!
    const to = stops[i]!
    if (at <= to) return values[i - 1]! + (values[i]! - values[i - 1]!) * smooth((at - from) / (to - from))
  }
  return values[values.length - 1]!
}

const normalize = ([x, y, z]: P3): P3 => {
  const length = Math.hypot(x, y, z) || 1
  return [x / length, y / length, z / length]
}
const shift = (p: P3, n: P3, by: number): P3 => [p[0] + n[0] * by, p[1] + n[1] * by, p[2] + n[2] * by]

export function vanSurface(shape: VanShape, width: number, height: number): VanSurface {
  const profile = vanProfile(shape)
  const { points } = profile
  const { sillY, roofY, wall } = shape
  const mid = width / 2

  const frontX = (y: number) => {
    let low = 0
    let high = points.length - 1
    if (y <= points[low]![1]) return points[low]![0]
    if (y >= points[high]![1]) return points[high]![0]
    while (high - low > 1) {
      const at = (low + high) >> 1
      if (points[at]![1] <= y) low = at
      else high = at
    }
    const [x0, y0] = points[low]!
    const [x1, y1] = points[high]!
    return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)
  }

  // Vai elip đi phía ngoài góc trên của lòng thùng
  const roofWall = wall * WALL_AT_ROOF
  const reach = SHOULDER_REACH * roofWall
  const atBox = Math.sqrt(1 - ((reach - roofWall) / reach) ** 2)
  const shoulder = (SHOULDER_DROP * (roofY - height)) / (1 - atBox)
  const shoulderY = roofY - shoulder
  const outer = mid + wall
  const belt = height * BELT

  const bodyHalf = (y: number) => {
    if (y >= shoulderY) return mid + roofWall - reach + reach * Math.sqrt(Math.max(0, 1 - ((y - shoulderY) / shoulder) ** 2))
    if (y > belt) return outer - (wall - roofWall) * ((y - belt) / (shoulderY - belt)) ** 2
    if (y < -0.1) return outer - SILL_TUCK * smooth((-0.1 - y) / Math.max(0.05, -0.1 - sillY))
    return outer
  }
  const halfWidth = (x: number, y: number) =>
    x >= 0 ? bodyHalf(y) : bodyHalf(y) - CABIN_TUCK * clamp((y - profile.cowl) / (roofY - profile.cowl), 0, 1) * smooth(-x)

  // Góc cản nằm gọn trước hốc bánh trước
  const bumperRoom = Math.max(0.05, shape.axles[0]! - shape.archRadius - shape.front - 0.04)
  const corner = CORNER[shape.style]
  const corners = [Math.min(corner[0], bumperRoom), corner[1], corner[2], corner[3]]
  const hood = Math.max(0.02, profile.hoodEdge)
  const cornerStops = [0, hood, Math.max(hood + 0.02, profile.cowl), Math.max(hood + 0.04, profile.glassTop)]
  const cornerDepth = (y: number) => Math.max(0.01, Math.min(blend(cornerStops, corners, y), -0.05 - frontX(y)))
  const exponentStops = [sillY, profile.hoodEdge, profile.cowl, profile.glassTop]

  const nose = (y: number, sigma: number): P3 => {
    const s = Math.min(1, Math.abs(sigma))
    const p = blend(exponentStops, EXPONENT, y)
    const x = frontX(y) + cornerDepth(y) * (1 - Math.max(0, 1 - s ** p) ** (1 / p))
    return [x, y, mid + Math.sign(sigma) * s * halfWidth(x, y)]
  }
  const sidePoint = (x: number, y: number, side: Side, offset = 0): P3 => {
    const at: P3 = [x, y, mid + side * halfWidth(x, y)]
    if (!offset) return at
    const e = 1e-3
    const slopeX = (halfWidth(x + e, y) - halfWidth(x - e, y)) / (2 * e)
    const slopeY = (halfWidth(x, y + e) - halfWidth(x, y - e)) / (2 * e)
    return shift(at, normalize([-slopeX, -slopeY, side]), offset)
  }
  const frontPoint = (y: number, sigma: number, offset = 0): P3 => {
    const at = nose(y, sigma)
    if (!offset) return at
    const e = 2e-3
    const [a, b] = [nose(y, Math.max(-1, sigma - e)), nose(y, Math.min(1, sigma + e))]
    const [c, d] = [nose(Math.max(sillY, y - e), sigma), nose(Math.min(roofY, y + e), sigma)]
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const [vx, vy, vz] = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]
    return shift(at, normalize([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]), offset)
  }

  return { shape, profile, width, height, shoulderY, frontX, halfWidth, cornerDepth, nose, frontPoint, sidePoint }
}
