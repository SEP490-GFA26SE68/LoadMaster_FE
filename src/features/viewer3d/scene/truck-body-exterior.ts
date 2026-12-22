import type { TruckBodyStyle } from '@/types/vehicle-body-style'
import {
  BEAM, boardHeight, boxPiece, DECK, evenCenters, headboardHeight, offWall, POST, rodPiece, sidePair, type BodyPiece, type BodyTone,
} from './body-pieces'
import { containerFrame, type ContainerBox } from './container-structure'
import { clearanceLights } from './truck-clearance-lights'
import { sideBoardPieces, sidePosts } from './truck-side-boards'

/**
 * Mảnh đặc **ngoài** lòng thùng của bốn thân xe tải (hệ góc thùng): mọi mảnh nằm hẳn ở x ≤ 0, x ≥ L, y ≤ 0, y ≥ H, z ≤ 0 hoặc z ≥ W,
 * nên kiện xếp sát vách không xuyên gì (`tests/viewer-truck-bodies.test.ts`). Component gộp tất cả vào một lưới màu theo đỉnh.
 * `detail` tắt (tier low) chỉ giữ dầm sàn và các trụ chính; cue nghiệp vụ (12 cạnh lòng thùng, cửa) không nằm ở đây.
 *
 * - Thùng kín: khung của `containerFrame`.
 * - Đông lạnh: trụ góc trước và xà nóc tròn bằng nhôm (góc bo), khung cửa sau dày, ray nhôm chân vách.
 * - Mui bạt: dầm mép sàn, bửng hông chia đoạn, trụ góc, khung mui cong qua nóc và thả xuống hai bên, bạt sau cuộn trên nóc.
 * - Lửng: dầm mép sàn, bửng hông chia đoạn, trụ góc sau thấp, tấm chắn đầu có khung trên và song chắn.
 * - Cả bốn: đèn kích thước ở góc trên (`truck-clearance-lights.ts`), đèn hông.
 */
const ROD = 0.045
/** Bạt sau cuộn tròn trên mép nóc sau. */
export const ROLLED_TARP_RADIUS = 0.09

/** Đèn hông hổ phách ở `amber` và đỏ ở `red` (dọc thùng), dày từ `out[0]` tới `out[1]` ngoài vách, tâm ở độ cao `y`. */
function sideMarkers(W: number, amber: number, red: number, out: readonly [number, number], y: number): BodyPiece[] {
  const lamps = (x: number, tone: BodyTone) => sidePair(W, [x - 0.04, x + 0.04], [y - 0.025, y + 0.025], out, tone)
  return [...lamps(amber, 'marker'), ...lamps(red, 'tailLight')]
}

function closedBox(box: ContainerBox, detail: boolean): BodyPiece[] {
  const frame: BodyPiece[] = containerFrame(box, detail).map(({ min, max, tone }) => boxPiece(min, max, tone))
  return detail ? [...frame, ...sideMarkers(box.width, box.length / 2, box.length - 0.25, [0.03, 0.042], 0.14)] : frame
}

function reefer(box: ContainerBox, detail: boolean): BodyPiece[] {
  const { length: L, width: W, height: H } = box, r = ROD
  const pieces: BodyPiece[] = [
    // Khung cửa sau dày (bề dày vách cách nhiệt), ray nhôm chân hai vách
    boxPiece([L - 0.1, -0.05, -0.06], [L, H + 0.05, 0], 'insulated'),
    boxPiece([L - 0.1, -0.05, W], [L, H + 0.05, W + 0.06], 'insulated'),
    boxPiece([L - 0.1, H, 0], [L, H + 0.1, W], 'insulated'),
    boxPiece([0, -0.08, -BEAM], [L, 0.1, 0], 'metal'),
    boxPiece([0, -0.08, W], [L, 0.1, W + BEAM], 'metal'),
  ]
  if (!detail) return pieces
  pieces.push(
    // Góc bo: trụ góc trước, xà nóc hai bên và xà trên / dưới mặt trước là thanh nhôm tròn
    rodPiece('y', [-r, H / 2, -r], r, H, 'metal'),
    rodPiece('y', [-r, H / 2, W + r], r, H, 'metal'),
    rodPiece('x', [(L - 0.1 - r) / 2, H, -r], r, L - 0.1 + r, 'metal'),
    rodPiece('x', [(L - 0.1 - r) / 2, H, W + r], r, L - 0.1 + r, 'metal'),
    rodPiece('z', [-r, H, W / 2], r, W + 2 * r, 'metal'),
    rodPiece('z', [-r, 0, W / 2], r, W + 2 * r, 'metal'),
    // Nẹp nhôm khung cửa
    boxPiece([L - 0.015, -0.05, -0.065], [L + 0.005, H + 0.055, -0.045], 'metal'),
    boxPiece([L - 0.015, -0.05, W + 0.045], [L + 0.005, H + 0.055, W + 0.065], 'metal'),
    ...sideMarkers(W, L / 2, L - 0.25, [BEAM, BEAM + 0.012], 0.02),
  )
  return pieces
}

/** Dầm mép sàn hai bên và đầu sàn (thân có sàn hở: mui bạt, lửng). */
function deckBeams({ length: L, width: W }: ContainerBox): BodyPiece[] {
  return [
    boxPiece([0, -DECK, -BEAM], [L, 0, 0], 'skirt'),
    boxPiece([0, -DECK, W], [L, 0, W + BEAM], 'skirt'),
    boxPiece([-BEAM, -DECK, -BEAM], [0, 0, W + BEAM], 'skirt'),
  ]
}

/** Trụ đứng ở hai góc tại `x0..x1`, cao tới `top`, bám mặt ngoài hai vách. */
function cornerPosts(x0: number, x1: number, top: number, W: number): BodyPiece[] {
  return [boxPiece([x0, -DECK, -POST], [x1, top, 0], 'skirt'), boxPiece([x0, -DECK, W], [x1, top, W + POST], 'skirt')]
}

/** Bửng hông chia đoạn; đèn hông hổ phách ở chân trụ gần giữa thùng, đèn đỏ sát trụ góc sau. */
function boardSides(box: ContainerBox, board: number, ropes: boolean): BodyPiece[] {
  const { length: L, width: W } = box, posts = sidePosts(L)
  return [...sideBoardPieces(box, board, ropes), ...sideMarkers(W, posts[Math.floor(posts.length / 2)] ?? 0.11, L - 0.11, [BEAM, BEAM + 0.017], -DECK / 2)]
}

function canvas(box: ContainerBox, detail: boolean): BodyPiece[] {
  const { length: L, width: W, height: H } = box
  const pieces = [...deckBeams(box), ...cornerPosts(L - 0.06, L, H, W), ...cornerPosts(-POST, 0, H, W)]
  if (!detail) return pieces
  const board = boardHeight(H), tarp = ROLLED_TARP_RADIUS
  pieces.push(...boardSides(box, board, true), boxPiece([-POST, H - 0.05, 0], [0, H, W], 'skirt'))
  for (const x of evenCenters(L, 1)) {
    // Khung mui: thanh cong qua nóc, hai chân thả xuống tới thành
    pieces.push(rodPiece('z', [x, H + 0.02, W / 2], 0.02, W + 0.08, 'metal'))
    for (const z of [-0.02, W + 0.02]) pieces.push(rodPiece('y', [x, (board + H) / 2, z], 0.02, H - board, 'metal'))
  }
  pieces.push(rodPiece('x', [L / 2, H, -0.02], 0.02, L, 'metal'), rodPiece('x', [L / 2, H, W + 0.02], 0.02, L, 'metal'))
  // Bạt sau cuộn trên mép nóc sau, hai dây buộc
  const cx = L + 0.03 + tarp, cy = H - tarp
  pieces.push(rodPiece('z', [cx, cy, W / 2], tarp, W, 'tarp'))
  for (const z of [W * 0.25, W * 0.75]) pieces.push(rodPiece('z', [cx, cy, z], tarp + 0.006, 0.04, 'chassis'))
  return pieces
}

function flatbed(box: ContainerBox, detail: boolean): BodyPiece[] {
  const { length: L, width: W, height: H } = box
  const board = boardHeight(H), head = headboardHeight(H)
  const pieces = [...deckBeams(box), ...cornerPosts(L - 0.06, L, Math.min(H, board + 0.06), W), ...cornerPosts(-POST, 0, head, W)]
  if (!detail) return pieces
  pieces.push(...boardSides(box, board, false), boxPiece([-POST, head - 0.05, 0], [0, head, W], 'skirt'))
  if (head > board + 0.1) for (const z of evenCenters(W, 0.25)) pieces.push(boxPiece([-0.03, board, z - 0.012], [0, head - 0.05, z + 0.012], 'metal'))
  return pieces
}

function framePieces(body: TruckBodyStyle, box: ContainerBox, detail: boolean): BodyPiece[] {
  if (body === 'TRUCK_CANVAS') return canvas(box, detail)
  if (body === 'TRUCK_FLATBED') return flatbed(box, detail)
  if (body === 'TRUCK_REEFER') return reefer(box, detail)
  return closedBox(box, detail)
}

export function truckBodyExterior(body: TruckBodyStyle, box: ContainerBox, detail: boolean): BodyPiece[] {
  const pieces = framePieces(body, box, detail)
  return (detail ? [...pieces, ...clearanceLights(body, box)] : pieces).map((piece) => offWall(piece, box))
}
