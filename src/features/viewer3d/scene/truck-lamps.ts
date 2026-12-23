import type { Vec3 } from './body-pieces'
import type { TruckLayout } from './truck-layout'

/**
 * Chỗ đặt đèn của xe tải (AGENTS mục 7), hệ trục nhóm xe: x dọc (cửa sau = L), y cao, z ngang. Hình học (`truck-cab-details.ts`,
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

/** Đèn pha và xi-nhan trên mặt trước cabin. */
export function cabLamps({ cab }: Pick<TruckLayout, 'cab'>): { readonly head: LampPair; readonly indicator: LampPair } {
  const face = cab.beltY - cab.bottomY
  const width = Math.min(0.32, (cab.z[1] - cab.z[0]) * 0.16)
  const edge = (side: -1 | 1) => (side < 0 ? cab.z[0] : cab.z[1])
  const x = cab.frontX - 0.02
  return {
    head: pair((side) => ({ center: [x, cab.bottomY + face * 0.3, edge(side) - side * (width / 2 + 0.06)], width, height: face * 0.2 })),
    indicator: pair((side) => ({ center: [x, cab.bottomY + face * 0.13, edge(side) - side * 0.1], width: 0.1, height: face * 0.1 })),
  }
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
