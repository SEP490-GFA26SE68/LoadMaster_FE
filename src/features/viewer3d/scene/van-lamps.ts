import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import type { LampPair, LampSpot } from './truck-lamps'
import { VAN_LOOKS, type VanLook } from './van-looks'
import { bandOf, patchOf, ribbonOf, roundedOutline } from './van-mesh'
import { PILLAR_OUT } from './van-ghost'
import type { P2 } from './van-shape'
import type { P3, VanSurface } from './van-surface'

/**
 * Đèn của xe van bám mặt cong: đèn pha theo từng kiểu (`VAN_LOOKS`) — hai đèn tròn trong khung chữ nhật, giọt nước ôm góc, dẹt dài kéo sang
 * hông, trụ đứng có dải sáng — và đèn hậu trên trụ D. Mọi mảnh gộp màu theo đỉnh vào lưới chi tiết. Điểm neo (`vehicle-anchors.ts`) đọc
 * cùng các ô này. Thuần, không React.
 */

/** Ô đèn pha bên z lớn: khoảng σ trên mặt mũi (1 = góc xe) và khoảng cao. */
export interface HeadlampArea { readonly inner: number; readonly outer: number; readonly bottom: number; readonly top: number }

type Kind = VanLook['headlamp']['kind']
/** Viền lồi trong ô đèn: u từ trong ra ngoài, v từ dưới lên. */
const OUTLINE: Record<Kind, readonly P2[]> = {
  round: [[0, 0], [1, 0], [1, 1], [0, 1]],
  drop: [[0, 0.14], [0.7, 0], [1, 0.42], [0.97, 1], [0.62, 0.93], [0, 0.58]],
  slim: [[0, 0.12], [0.55, 0], [1, 0.16], [1, 1], [0.8, 1], [0, 0.62]],
  tower: [[0.1, 0], [0.9, 0], [1, 0.5], [0.95, 1], [0.12, 1], [0, 0.55]],
}
/** Bóng chính (u, v, bán kính theo chiều cao ô) và chỗ xi-nhan. */
const BULBS: Record<Kind, readonly (readonly [number, number, number])[]> = {
  round: [[0.64, 0.5, 0.4]],
  drop: [[0.4, 0.42, 0.27]],
  slim: [[0.44, 0.42, 0.24], [0.7, 0.48, 0.27]],
  tower: [[0.56, 0.72, 0.15], [0.56, 0.4, 0.15]],
}
const TURN: Record<Kind, P2> = { round: [0.2, 0.5], drop: [0.83, 0.52], slim: [0.9, 0.76], tower: [0.52, 0.11] }

export function headlampArea({ profile, width, shape }: VanSurface): HeadlampArea {
  const look = VAN_LOOKS[shape.style].headlamp
  const low = profile.bumperTop + 0.015, high = profile.hoodEdge - 0.02
  const tall = Math.min(look.height, high - low)
  const top = look.kind === 'round' ? Math.min(high, (low + high + tall) / 2 + 0.03) : high
  return { inner: look.outer - look.width / (width / 2), outer: look.outer, bottom: top - tall, top }
}

/** Đổi (u, v) của ô đèn sang (q, y) trên mặt mũi, `side` là bên. */
const placer = (area: HeadlampArea, half: number, side: -1 | 1) => ([u, v]: P2): P2 =>
  [side * half * (area.inner + (area.outer - area.inner) * u), area.bottom + (area.top - area.bottom) * v]

const disc = ([cx, cy]: P2, r: number, segments = 14): P2[] =>
  Array.from({ length: segments }, (_, i) => [cx + r * Math.cos((i * 2 * Math.PI) / segments), cy + r * Math.sin((i * 2 * Math.PI) / segments)])

/** Đèn pha và xi-nhan trước: tâm mặt đèn trên thân, hai bên. */
export function vanHeadSpots(surface: VanSurface): { readonly head: LampPair; readonly indicator: LampPair } {
  const { kind } = VAN_LOOKS[surface.shape.style].headlamp
  const area = headlampArea(surface), half = surface.width / 2, tall = area.top - area.bottom
  const spot = (uv: P2, width: number, height: number) => (side: -1 | 1): LampSpot => {
    const [q, y] = placer(area, half, side)(uv)
    return { center: surface.frontPoint(y, q / half, 0.01), width, height }
  }
  const pair = (at: (side: -1 | 1) => LampSpot): LampPair => [at(-1), at(1)]
  const [bulb] = BULBS[kind]
  return {
    head: pair(spot([bulb![0], bulb![1]], (area.outer - area.inner) * half, tall)),
    indicator: pair(spot(TURN[kind], tall * 0.4, tall * 0.4)),
  }
}

export function addHeadlamps(parts: BufferGeometry[], surface: VanSurface, m: SceneMaterials, detail: boolean) {
  const { kind } = VAN_LOOKS[surface.shape.style].headlamp
  const area = headlampArea(surface), half = surface.width / 2, tall = area.top - area.bottom
  const lift = detail ? 1 : 2.5
  for (const side of [-1, 1] as const) {
    const flip = side < 0, place = placer(area, half, side)
    const on = (by: number) => ([q, y]: P2) => surface.frontPoint(y, q / half, by * lift)
    const add = (part: BufferGeometry, color: string) => parts.push(tintGeometry(part, color))
    // Viền ngược chiều khi sang bên kia: đảo lại để luôn ngược kim đồng hồ rồi bo góc
    const shape = (grow: number) => {
      const corners = OUTLINE[kind].map(place)
      const ring = roundedOutline(flip ? corners.reverse() : corners, tall * (kind === 'round' ? 0.22 : 0.16), detail ? 4 : 2)
      const cx = ring.reduce((sum, [x]) => sum + x, 0) / ring.length, cy = ring.reduce((sum, [, y]) => sum + y, 0) / ring.length
      return ring.map(([x, y]): P2 => {
        const d = Math.hypot(x - cx, y - cy) || 1
        return [x + ((x - cx) / d) * grow, y + ((y - cy) / d) * grow]
      })
    }
    const step = detail ? 0.07 : 0.16
    add(patchOf(shape(0.012), step, on(0.004)), m.chassis)
    add(patchOf(shape(0), step, on(0.008)), detail ? (kind === 'round' || kind === 'drop' ? m.metal : m.outline) : m.light)
    if (!detail) continue
    for (const [u, v, r] of BULBS[kind]) {
      const at = place([u, v]), radius = r * tall
      const ring = (size: number) => { const p = disc(at, size, 16); return [...p, p[0]!].map(on(0.013)) }
      add(patchOf(disc(at, radius), 0.09, on(0.012)), m.light)
      add(bandOf(ring(radius * 1.24), ring(radius)), kind === 'round' ? m.chassis : m.metal)
    }
    const turn = place(TURN[kind])
    if (kind === 'round') {
      add(patchOf(disc(turn, tall * 0.23, 12), 0.09, on(0.012)), m.marker)
    } else if (kind === 'drop') {
      add(ribbonOf([place([0.8, 0.24]), place([0.87, 0.84])], 0.036, 0.05, on(0.012), flip), m.marker)
    } else if (kind === 'slim') {
      add(ribbonOf([place([0.05, 0.24]), place([0.55, 0.14]), place([0.95, 0.28])], 0.016, 0.06, on(0.013), !flip), m.light)
      add(ribbonOf([place([0.84, 0.78]), place([0.96, 0.8])], 0.028, 0.05, on(0.012), !flip), m.marker)
    } else {
      add(ribbonOf([place([0.17, 0.12]), place([0.13, 0.55]), place([0.22, 0.92])], 0.02, 0.05, on(0.013), flip), m.light)
      add(ribbonOf([place([0.28, 0.11]), place([0.84, 0.11])], tall * 0.13, 0.05, on(0.012), !flip), m.marker)
    }
  }
}

/** Đèn hậu trên trụ D: khoảng cao. */
export function tailLampArea({ shape, height, shoulderY }: VanSurface): readonly [bottom: number, top: number] {
  const { height: tall, from } = VAN_LOOKS[shape.style].tailLamp
  const bottom = from === null ? 0.05 : Math.max(0.05, height * from)
  return [bottom, Math.max(bottom + 0.1, Math.min(bottom + tall, shoulderY - 0.06))]
}

/** Dải màu từ dưới lên, theo phần chiều cao đèn hậu: trắng (lùi) · hổ phách (xi-nhan) · đỏ (hậu, phanh). */
export const TAIL_BANDS = [['light', 0, 0.17], ['marker', 0.19, 0.38], ['tailLight', 0.4, 1]] as const

export function vanTailSpots(surface: VanSurface, length: number) {
  const [bottom, top] = tailLampArea(surface)
  const wall = surface.shape.wall
  const at = (from: number, to: number): LampPair => {
    const spot = (z: number): LampSpot => ({
      center: [length + PILLAR_OUT + 0.01, bottom + ((from + to) / 2) * (top - bottom), z] satisfies P3, width: wall, height: (to - from) * (top - bottom),
    })
    return [spot(-wall / 2), spot(surface.width + wall / 2)]
  }
  const [reverse, indicator, tail] = TAIL_BANDS
  return { tail: at(tail[1], tail[2]), indicator: at(indicator[1], indicator[2]), reverse: at(reverse[1], reverse[2]) }
}
