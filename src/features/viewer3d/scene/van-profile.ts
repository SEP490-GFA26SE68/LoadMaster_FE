import type { VanBodyStyle } from '@/types/vehicle-body-style'
import type { P2, VanShape } from './van-shape'

/**
 * Mặt cắt dọc giữa mũi xe van (thuần, mét): một đường trơn từ chân cản lên nóc, y luôn tăng nên mỗi độ cao có đúng một `x`. Các góc —
 * cản, mép nắp máy, chân kính, kính gặp nóc — bo bằng Bezier bậc hai; van lớn nóc cao có thêm trán nghiêng giữa kính và nóc.
 */
export interface VanProfile {
  readonly points: readonly P2[]
  /** Các cao độ dùng để đặt đèn, kính, ga-lăng trên mặt mũi */
  readonly bumperTop: number
  readonly hoodEdge: number
  readonly cowl: number
  readonly glassTop: number
  /** Nóc bắt đầu nằm ngang từ đây ra sau */
  readonly roofStart: number
}

interface NoseStyle {
  /** Mép nắp máy thấp hơn chân kính và lùi sau mặt trước chừng này */
  readonly drop: number
  readonly edgeSet: number
  /** Bán kính bo: mép nắp, chân kính, kính gặp nóc */
  readonly round: readonly [number, number, number]
}

const NOSE: Record<VanBodyStyle, NoseStyle> = {
  VAN_MINI_FLAT: { drop: 0.1, edgeSet: 0.02, round: [0.1, 0.16, 0.2] },
  VAN_MINI_HOOD: { drop: 0.16, edgeSet: 0.1, round: [0.14, 0.1, 0.22] },
  VAN_MID: { drop: 0.22, edgeSet: 0.1, round: [0.16, 0.12, 0.26] },
  VAN_LARGE: { drop: 0.26, edgeSet: 0.1, round: [0.16, 0.12, 0.3] },
}
/** Cản nhô trước mặt mũi; nóc gặp kính luôn ở trước vách lòng thùng chừng này. */
const BUMPER_OUT = 0.03
const ROOF_BEFORE_BOX = 0.06
/** Van lớn: kính lên tới tỷ lệ này của chiều cao xe rồi gập sang trán. */
const FOREHEAD_FROM = 0.78
const FOREHEAD_RUN = 1.1
const ROUND_STEPS = 6
/** Góc kính–nóc chia mịn hơn vì là góc gắt nhất của mặt cắt. */
const ROOF_STEPS = 8

interface Node {
  readonly at: P2
  readonly round: number
  readonly steps?: number
}

const toward = ([x, y]: P2, [tx, ty]: P2, distance: number): P2 => {
  const length = Math.hypot(tx - x, ty - y)
  return [x + ((tx - x) * distance) / length, y + ((ty - y) * distance) / length]
}

/** Đường gấp khúc có góc bo: mỗi góc thay bằng Bezier bậc hai, bán kính không quá 45 % đoạn kề. */
function rounded(nodes: readonly Node[]): P2[] {
  const points: P2[] = [nodes[0]!.at]
  for (let i = 1; i < nodes.length - 1; i++) {
    const { at, round, steps = ROUND_STEPS } = nodes[i]!
    const before = nodes[i - 1]!.at
    const after = nodes[i + 1]!.at
    const reach = Math.min(round, 0.45 * Math.hypot(at[0] - before[0], at[1] - before[1]), 0.45 * Math.hypot(after[0] - at[0], after[1] - at[1]))
    const from = toward(at, before, reach)
    const to = toward(at, after, reach)
    for (let step = 0; step <= steps; step++) {
      const t = step / steps
      const s = 1 - t
      points.push([s * s * from[0] + 2 * s * t * at[0] + t * t * to[0], s * s * from[1] + 2 * s * t * at[1] + t * t * to[1]])
    }
  }
  return points
}

export function vanProfile(shape: VanShape): VanProfile {
  const { front, sillY, roofY, groundY } = shape
  const { drop, edgeSet, round } = NOSE[shape.style]
  const [xc, yc] = shape.cowl
  const [tx, ty] = shape.windshieldTop
  const hoodEdge = Math.min(yc - 0.04, Math.max(yc - drop, sillY + 0.3))
  const bumperTop = sillY + (hoodEdge - sillY) * 0.42
  const lean = (tx - xc) / (ty - yc)
  const onGlass = (y: number): P2 => [xc + (y - yc) * lean, y]
  const nodes: Node[] = [
    { at: [front + BUMPER_OUT, sillY], round: 0 },
    { at: [front - BUMPER_OUT, sillY + 0.08], round: 0.06 },
    { at: [front - BUMPER_OUT, bumperTop - 0.03], round: 0.03 },
    { at: [front + 0.005, bumperTop + 0.02], round: 0.03 },
    { at: [front + edgeSet, hoodEdge], round: round[0] },
    { at: [xc, yc], round: round[1] },
  ]
  const large = shape.style === 'VAN_LARGE'
  const brow = onGlass(Math.max(yc + 0.2, groundY + FOREHEAD_FROM * (roofY - groundY)))
  const forehead = large && roofY - brow[1] > 0.12
  if (forehead) nodes.push({ at: brow, round: 0.14 })
  const meets = forehead ? brow[0] + (roofY - brow[1]) * FOREHEAD_RUN : onGlass(roofY)[0]
  const corner: P2 = [Math.min(meets, -ROOF_BEFORE_BOX - 0.09), roofY]
  nodes.push({ at: corner, round: Math.min(round[2], -ROOF_BEFORE_BOX - corner[0]), steps: ROOF_STEPS }, { at: [corner[0] + 1, roofY], round: 0 })
  const points = rounded(nodes)
  const glassTop = forehead ? brow[1] : points[points.length - 1 - ROOF_STEPS]![1]
  return { points, bumperTop, hoodEdge, cowl: yc, glassTop, roofStart: points[points.length - 1]![0] }
}
