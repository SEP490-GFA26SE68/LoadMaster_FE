import { BEAM, DECK, POST, sidePair, type BodyPiece } from './body-pieces'
import { scale, type ContainerBox, type Rgb } from './container-structure'
import type { Paint } from './face-paint'

/**
 * Bửng hông chia đoạn của thân mui bạt và thân lửng (hệ góc thùng, đơn vị scene): các tấm đều nhau, trụ giữa hai tấm, bản lề ở chân, chốt
 * khoá ở đầu trụ; thân mui bạt thêm dây chằng từ mép dưới của bạt xuống móc ở gầm sàn. Thuần, không Three.js.
 *
 * - `sideBoardPaints`: màu đỉnh trên mặt trong của vách — biến mất cùng vách gần camera.
 * - `sideBoardPieces`: mảnh đặc ngoài lòng thùng, thấy từ cả hai phía: chỉ trụ, nẹp mép thành và chốt nằm gọn trong trụ là cao hơn sàn (như
 *   cọc thành và nẹp trên trước đây); bản lề, móc và đoạn dây ngoài vách đều thấp hơn sàn, nên không dây nào lơ lửng trước hàng.
 */
export type Panel = { readonly from: number; readonly to: number }
export type SideBoardColors = { readonly wall: Rgb; readonly trim: Rgb; readonly metal: Rgb; readonly rope: Rgb }

/** Một tấm bửng dài khoảng này; thùng từ 2,4 m luôn ra tấm 1,2–2 m, ngắn hơn thì một tấm liền. */
const PANEL_LENGTH = 1.6
const ROPE_PITCH = 0.5
/** Nửa bề rộng trụ giữa hai tấm, khe mí mỗi bên trụ, bề rộng trụ góc sau. */
const POST_HALF = 0.03
/** Trụ dày hơn dầm mép sàn một chút để mặt ngoài của nó đứng trước mặt dầm, không trùng. */
const POST_DEPTH = BEAM + 0.005
const SEAM = 0.015
const REAR_POST = 0.06
const ROPE_HALF = 0.011

export function sidePanels(length: number): Panel[] {
  // Cộng một chút để thùng đúng 2,4 m (2.4 / 1.6 = 1.4999…) vẫn ra hai tấm
  const count = Math.max(1, Math.round(length / PANEL_LENGTH + 1e-9))
  return Array.from({ length: count }, (_, i) => ({ from: (length * i) / count, to: (length * (i + 1)) / count }))
}

/** Trụ đứng ở chỗ hai tấm gặp nhau. */
export const sidePosts = (length: number): number[] => sidePanels(length).slice(1).map((panel) => panel.from)

const along = ({ from, to }: Panel, k: number) => from + (to - from) * k

/** Phần tấm thấy được giữa hai trụ, tấm cuối dừng trước trụ góc sau. */
export const boardSpans = (length: number): Panel[] => sidePanels(length).map(({ from, to }, i, all) => (
  { from: i ? from + POST_HALF : from, to: i < all.length - 1 ? to - POST_HALF : to - REAR_POST }))

/** Hai bản lề mỗi tấm. */
export const hingePositions = (length: number): number[] => sidePanels(length).flatMap((panel) => [along(panel, 1 / 3), along(panel, 2 / 3)])

/** Dây chằng cách đều suốt thùng, không trùng trụ và bản lề. */
export function ropePositions(length: number): number[] {
  return sidePanels(length).flatMap((panel) => {
    const count = Math.max(2, Math.round((panel.to - panel.from) / ROPE_PITCH))
    return Array.from({ length: count }, (_, i) => along(panel, (i + 0.5) / count))
  })
}

export function sideBoardPieces({ length: L, width: W }: ContainerBox, board: number, ropes: boolean): BodyPiece[] {
  const posts = sidePosts(L), latch = [board - 0.13, board - 0.05] as const
  return [
    ...posts.flatMap((x) => [
      ...sidePair(W, [x - POST_HALF, x + POST_HALF], [-DECK + 0.005, board + 0.02], [0, POST_DEPTH], 'beam'),
      ...sidePair(W, [x - 0.026, x + 0.026], latch, [POST_DEPTH, POST_DEPTH + 0.016], 'metal'),
    ]),
    // Nẹp mép trên từng tấm, hở ở trụ
    ...sidePanels(L).flatMap(({ from, to }, i, all) => sidePair(W,
      [i ? from + POST_HALF + 0.01 : 0, i < all.length - 1 ? to - POST_HALF - 0.01 : L - REAR_POST - 0.01], [board - 0.025, board + 0.015], [0, 0.04], 'metal')),
    // Chốt ở trụ góc trước và trụ góc sau
    ...sidePair(W, [-POST + 0.005, -0.005], latch, [POST, POST + 0.016], 'metal'),
    ...sidePair(W, [L - REAR_POST + 0.006, L - 0.006], latch, [POST, POST + 0.016], 'metal'),
    ...hingePositions(L).flatMap((x) => sidePair(W, [x - 0.04, x + 0.04], [-0.085, -0.01], [BEAM, BEAM + 0.014], 'metal')),
    ...(ropes ? ropePositions(L).flatMap((x) => sidePair(W, [x - ROPE_HALF, x + ROPE_HALF], [-0.1, 0], [BEAM, BEAM + 0.012], 'insulated')) : []),
  ]
}

/** Trụ, đường mí, bản lề, chốt và dây chằng vẽ đè lên ván của mặt trong vách bên (u dọc thùng, v từ sàn). */
export function sideBoardPaints(length: number, board: number, { wall, trim, metal, rope }: SideBoardColors, ropes: boolean): Paint[] {
  const strip = (x: number, half: number, v0: number, v1: number, color: Rgb): Paint => ({ u0: x - half, u1: x + half, v0, v1, color })
  const seam = scale(wall, 0.5), post = scale(trim, 0.9), posts = sidePosts(length), rear = length - REAR_POST
  return [
    ...posts.map((x) => strip(x, POST_HALF + SEAM, 0, board, seam)),
    ...posts.map((x) => strip(x, POST_HALF, 0, board, post)),
    { u0: rear - SEAM, u1: rear, v0: 0, v1: board, color: seam },
    { u0: rear, u1: length, v0: 0, v1: board, color: post },
    ...posts.map((x) => strip(x, 0.02, board - 0.13, board - 0.05, metal)),
    ...hingePositions(length).map((x) => strip(x, 0.04, 0, 0.07, metal)),
    ...(ropes ? ropePositions(length).map((x) => strip(x, ROPE_HALF, 0, board + 0.04, rope)) : []),
  ]
}
