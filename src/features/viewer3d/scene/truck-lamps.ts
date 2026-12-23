import type { Vec3 } from './body-pieces'
import { cabLampAreas } from './cab-lamps'
import { cabSurface } from './cab-surface'
import type { TruckLayout } from './truck-layout'
import type { P2 } from './van-shape'

/**
 * Chỗ đặt đèn của xe tải (AGENTS mục 7), hệ trục nhóm xe: x dọc (cửa sau = L), y cao, z ngang. Hình học (`cab-lamps.ts`,
 * `truck-geometry.ts`) vẽ đúng ở đây và điểm neo (`vehicle-anchors.ts`) đọc cùng số nên đèn sáng sau này luôn trùng chụp đèn. Thuần.
 */

/** Ô đèn: tâm mặt đèn, rộng theo z, cao theo y. */
export interface LampSpot {
  readonly center: Vec3
  readonly width: number
  readonly height: number
}
/** Một loại đèn ở hai bên: bên z nhỏ rồi bên z lớn. */
export type LampPair = readonly [LampSpot, LampSpot]

const pair = (at: (side: -1 | 1) => LampSpot): LampPair => [at(-1), at(1)]
/** Mặt kính đèn nhô khỏi mặt mang đèn chừng này. */
const LENS = 0.018

/** Đèn pha và xi-nhan trên mặt trước cabin: tâm và cỡ của ô đèn trên mặt cong, đúng chỗ `cab-lamps.ts` vẽ. */
export function cabLamps(layout: TruckLayout): { readonly head: LampPair; readonly indicator: LampPair } {
  const surface = cabSurface(layout)
  const { head, indicator, out } = cabLampAreas(surface, layout)
  const spot = (outline: readonly P2[]) => pair((side) => {
    const s = outline.map(([across]) => across), y = outline.map(([, up]) => up)
    const [inner, outer, low, high] = [Math.min(...s), Math.max(...s), Math.min(...y), Math.max(...y)]
    const middle = (low + high) / 2
    const edge = (across: number) => surface.at(side * across, middle)[2]
    return { center: surface.at(side * (inner + outer) / 2, middle, out + LENS), width: Math.abs(edge(outer) - edge(inner)), height: high - low }
  })
  return { head: spot(head.flat()), indicator: spot(indicator) }
}

/** Cụm đèn hậu trên một vỏ: từ ngoài vào là đỏ (hậu, phanh) · hổ phách (xi-nhan) · trắng (lùi). */
export function rearLamps({ rearBumperY, tailgate, box }: Pick<TruckLayout, 'rearBumperY' | 'tailgate' | 'box'>) {
  const x = box.length + 0.12
  const y = tailgate === null ? Math.max(rearBumperY + 0.2, -0.2) : rearBumperY + 0.17
  const at = (offset: number, width: number, height: number, out: number) => pair((side) => ({
    center: [x + out, y, (side < 0 ? 0 : box.width) - side * (0.25 - offset)], width, height,
  }))
  return {
    housing: at(0, 0.4, 0.16, 0),
    tail: at(0.105, 0.15, 0.11, 0.031),
    indicator: at(-0.025, 0.09, 0.11, 0.031),
    reverse: at(-0.13, 0.09, 0.11, 0.031),
  } satisfies Record<string, LampPair>
}
