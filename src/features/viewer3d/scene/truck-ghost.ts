import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { TruckBodyStyle } from '@/types/vehicle-body-style'
import { boardHeight, evenCenters } from './body-pieces'
import type { ContainerBox } from './container-structure'
import { RIB, ribbed, ribLine } from './corrugated-sheet'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { BOW_PITCH } from './truck-body-shells'
import { boardSpans } from './truck-side-boards'
import { gridOf, smoothUnion, steps } from './van-mesh'
import type { P3 } from './van-surface'

/**
 * Vỏ ngoài mờ của thân xe tải (hệ góc thùng, đơn vị scene): hình dáng thật của vách và nóc đứng ngay ngoài lòng thùng, mặt đơn quay ra
 * ngoài nên chỉ vách phía người xem hiện, hàng luôn thấy qua nó. Thuần — vật liệu (`RimMaterial`) và màu ở `TruckBody`.
 *
 * - Thùng kín: tôn sóng — gân hình thang đứng ở hai vách và vách trước, gân ngang trên nóc.
 * - Mui bạt: bạt căng ở khung mui, võng vào giữa hai khung, gợn ở mép dưới chỗ buộc dây; bắt đầu từ mép trên của thành.
 * - Đông lạnh: vách phẳng, cạnh trên và hai cạnh đứng phía trước lượn tròn.
 * - Lửng: thùng hở, chỉ có thành.
 * - Thành của mui bạt và lửng: từng tấm thép dập gân ngang giữa hai trụ, đậm hơn bạt vì là phần thân rõ nhất của hai xe này.
 */
export type GhostPart = {
  /** Màu của phần này trong bộ màu của thân (`bodyMaterials`) */
  readonly tone: 'panel' | 'tarp' | 'insulated' | 'skirt'
  /** Nhân vào độ đậm của vỏ (kênh thứ tư của màu đỉnh) */
  readonly weight: number
  readonly geometry: BufferGeometry
}

/** Vách dừng trước khung cửa sau của thùng kín / đông lạnh. */
const REAR_FRAME = { TRUCK_BOX: 0.06, TRUCK_REEFER: 0.1 } as const
/** Bạt cách lòng thùng 5,5 cm ở khung mui, 3 cm ở giữa hai khung; mép dưới gợn theo dây buộc mỗi nửa mét. */
const CLOTH = { slack: 0.03, tight: 0.025, ripple: 0.007, tie: 0.5 } as const

function corrugated({ length: L, width: W, height: H }: ContainerBox, detail: boolean): BufferGeometry {
  const sparse = detail ? 1 : 3, end = L - REAR_FRAME.TRUCK_BOX
  const side = ribLine(0, end, RIB.pitch * sparse), front = ribLine(0, W, RIB.pitch * sparse), roof = ribLine(0, end, RIB.roofPitch * sparse)
  const parts = [
    ribbed(side, [0, H], (x, y, out) => [x, y, W + out]),
    ribbed(side, [0, H], (x, y, out) => [x, y, -out], true),
    ribbed(front, [0, H], (z, y, out) => [-out, y, z]),
    ribbed(roof, [W, 0], (x, z, out) => [x, H + out, z]),
  ]
  const joined = mergeGeometries(parts)!
  parts.forEach((part) => part.dispose())
  return joined
}

/** Vỏ trùm bo góc: vách từ `bottom` lên, lượn `fillet` vào nóc, hai cạnh đứng phía trước lượn `corner`; hở phía sau. */
type Cover = {
  /** Các cột dọc thùng từ sau ra trước, cột cuối là chỗ bắt đầu lượn góc trước */
  xs: readonly number[]; bottom: number; front: number; corner: number; fillet: number; rows: number; arc: number
  /** Khoảng cách từ mặt lòng thùng tới vách tại `x`, `lift` từ 0 (mép dưới) tới 1 (sát nóc) */
  wall: (x: number, lift: number) => number
  roof: (x: number) => number
}

function covered({ width: W, height: H }: ContainerBox, { xs, bottom, front, corner, fillet, rows, arc, wall, roof }: Cover): BufferGeometry {
  const path = [...xs.map((x) => ({ x, turn: 0 })), ...steps(0, Math.PI / 2, arc).slice(1).map((turn) => ({ x: xs.at(-1)!, turn }))]
  const last = rows + arc
  /** Điểm thứ `i` dọc đường viền phía phải, hàng `j` từ mép dưới lên tới mép nóc. */
  const right = (i: number, j: number): P3 => {
    const { x, turn } = path[i]!, lift = Math.min(1, j / rows), bend = (Math.max(0, j - rows) / arc) * (Math.PI / 2)
    const out = wall(x, lift), inset = fillet * (1 - Math.cos(bend))
    const y = bottom + (H + roof(x) - fillet - bottom) * lift + fillet * Math.sin(bend)
    return [turn ? corner - front - (corner - inset) * Math.sin(turn) : x, y, corner - out - (corner - inset) * Math.cos(turn)]
  }
  const left = (i: number, j: number): P3 => { const [x, y, z] = right(i, j); return [x, y, W - z] }
  const along = path.map((_, i) => i), up = steps(0, last, last), nose = path.length - 1
  return smoothUnion([
    gridOf(along, up, right), gridOf(along, up, left, true),
    gridOf([0, 1], up, (side, j) => (side ? left : right)(nose, j)),
    gridOf(along, [0, 1], (i, side) => (side ? left : right)(i, last)),
  ])
}

function tarp(box: ContainerBox, detail: boolean): BufferGeometry {
  const { length: L, height: H } = box, corner = 0.07, front = CLOTH.slack + CLOTH.tight
  const bows = [0, ...evenCenters(L, BOW_PITCH), L], start = corner - front
  /** 1 ở khung mui, 0 ở giữa hai khung. */
  const tension = (x: number) => {
    const next = Math.max(1, bows.findIndex((bow) => bow >= x - 1e-9)), from = bows[next - 1]!, to = bows[next]!
    return 1 - Math.sin((Math.PI * Math.min(1, Math.max(0, (x - from) / (to - from)))))
  }
  const columns = bows.slice(1).flatMap((to, i) => steps(bows[i]!, to, detail ? 8 : 2).slice(1)).filter((x) => x > start + 0.02)
  const reach = (x: number) => CLOTH.slack + CLOTH.tight * tension(x)
  return covered(box, {
    xs: [...columns.reverse(), start], bottom: Math.min(boardHeight(H), H - 0.1), front, corner, fillet: 0.03, rows: 2, arc: detail ? 3 : 2,
    wall: (x, lift) => reach(x) + (detail ? CLOTH.ripple * Math.cos((2 * Math.PI * x) / CLOTH.tie) * (1 - lift) : 0), roof: reach,
  })
}

function insulated(box: ContainerBox, detail: boolean): BufferGeometry {
  const corner = 0.07, wall = 0.055
  return covered(box, {
    xs: [box.length - REAR_FRAME.TRUCK_REEFER, corner - wall], bottom: Math.min(0.1, box.height / 2), front: wall, corner, fillet: 0.05,
    rows: 1, arc: detail ? 4 : 2, wall: () => wall, roof: () => 0.075,
  })
}

/** Hai thành bên: tấm dập gân ngang, hở ở trụ, thấp hơn nẹp mép trên. */
function boards({ length: L, width: W, height: H }: ContainerBox, detail: boolean): BufferGeometry {
  const line = ribLine(0.005, boardHeight(H) - 0.025, RIB.boardPitch * (detail ? 1 : 2))
  const parts = boardSpans(L).flatMap(({ from, to }) => [
    ribbed(line, [from, to], (y, x, out) => [x, y, W + out], true),
    ribbed(line, [from, to], (y, x, out) => [x, y, -out]),
  ])
  const joined = mergeGeometries(parts)!
  parts.forEach((part) => part.dispose())
  return joined
}

export function truckGhost(body: TruckBodyStyle, box: ContainerBox, detail: boolean): GhostPart[] {
  switch (body) {
    case 'TRUCK_BOX': return [{ tone: 'panel', weight: 1, geometry: corrugated(box, detail) }]
    case 'TRUCK_CANVAS': return [{ tone: 'tarp', weight: 1, geometry: tarp(box, detail) }, { tone: 'skirt', weight: 2.2, geometry: boards(box, detail) }]
    case 'TRUCK_FLATBED': return [{ tone: 'skirt', weight: 1, geometry: boards(box, detail) }]
    case 'TRUCK_REEFER': return [{ tone: 'insulated', weight: 1, geometry: insulated(box, detail) }]
  }
}

/** Cả vỏ trong **một** lưới: màu và độ đậm từng phần nằm ở màu đỉnh. */
export function truckGhostMesh(body: TruckBodyStyle, box: ContainerBox, detail: boolean, m: SceneMaterials): BufferGeometry {
  const parts = truckGhost(body, box, detail).map(({ tone, weight, geometry }) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry
    if (flat !== geometry) geometry.dispose()
    return tintGeometry(flat, m[tone], weight)
  })
  const mesh = mergeGeometries(parts)!
  parts.forEach((part) => part.dispose())
  return mesh
}
