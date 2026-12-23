import type { BufferGeometry } from 'three'
import { cabOpenings, insideOpening, openingLines } from './cab-openings'
import { ROOF_CROWN, type CabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { gridOf, mergedFlat, patchOf, smoothUnion, steps } from './van-mesh'
import type { P2 } from './van-shape'
import type { P3 } from './van-surface'

/**
 * Vỏ sơn của cabin xe tải: mặt trước, hai góc bo, hai hông và nóc là một lưới liền theo `CabSurface`, chừa trống kính gió và hai cửa
 * sổ (kính ở `cab-glass.ts`); lưng và đáy khép kín. Bản gọn (tier low ngoài Planner) là lưới thưa không chừa ô.
 */

/** Hàng của lưới: cao độ, thu vào theo góc bo nóc, rồi khép dần về sống nóc. */
interface Row { readonly y: number; readonly out: number; readonly close: number }

function rowsOf({ bottomY, beltY, topY, shoulderY, look: { roofEdge } }: CabSurface, lines: readonly number[], detail: boolean): Row[] {
  const wall = [...new Set([bottomY, (bottomY + beltY) / 2, beltY, ...(detail ? [beltY + 0.05, beltY + 0.1] : []), ...lines, shoulderY])]
    .sort((a, b) => a - b).map((y) => ({ y, out: 0, close: 0 }))
  const edge = topY - ROOF_CROWN
  const round = steps(0, Math.PI / 2, detail ? 4 : 2).slice(1)
    .map((t) => ({ y: shoulderY + (edge - shoulderY) * Math.sin(t), out: -roofEdge * (1 - Math.cos(t)), close: 0 }))
  const roof = (detail ? [0.5, 1] : [1]).map((close) => ({ y: topY - ROOF_CROWN * (1 - close) ** 2, out: -roofEdge, close }))
  return [...wall, ...round, ...roof]
}

function columnsOf({ marks: [front, corner, back] }: CabSurface, lines: readonly number[], detail: boolean): number[] {
  const right = detail
    ? [...steps(0, front, 4), ...steps(front, corner, 5).slice(1), corner + (back - corner) * 0.5, back]
    : [0, front * 0.6, front, (front + corner) / 2, corner, back]
  const all = [...right.flatMap((s) => [s, -s]), ...lines]
  return [...new Set(all.map((s) => (s === 0 ? 0 : s)))].sort((a, b) => a - b)
}

export function cabSkin(surface: CabSurface, m: SceneMaterials, detail: boolean): BufferGeometry {
  const { backX, bottomY, mid, marks } = surface
  const openings = cabOpenings(surface)
  const lines = detail ? openingLines(openings) : { s: [], y: [] }
  const rows = rowsOf(surface, lines.y, detail), columns = columnsOf(surface, lines.s, detail)
  const spine = Math.min(backX - 0.05, surface.at(0, surface.shoulderY)[0] + surface.half * 0.7)

  const point = (s: number, r: number): P3 => {
    const { y, out, close } = rows[r]!
    const [x, , z] = surface.at(s, Math.min(y, surface.topY), out)
    return [x + (Math.max(x, spine) - x) * close, y, z + (mid - z) * close]
  }
  const hole = detail
    ? (c: number, r: number) => rows[r + 1]!.close === 0 && rows[r + 1]!.out === 0
      && insideOpening(openings, (columns[c]! + columns[c + 1]!) / 2, (rows[r]!.y + rows[r + 1]!.y) / 2)
    : undefined
  const shell = smoothUnion([gridOf(columns, rows.map((_, r) => r), point, false, hole)])

  // Lưng cabin theo đúng mép sau của lưới, và đáy
  const back = marks[2]
  const rim: P2[] = [...rows.map((_, r): P2 => { const [, y, z] = point(back, r); return [z, y] }), ...rows.slice(0, -1).map((_, i, all): P2 => {
    const [, y, z] = point(-back, all.length - 1 - i)
    return [z, y]
  })]
  const floor: P2[] = columns.map((s) => { const [x, , z] = surface.at(s, bottomY); return [x, z] })
  return mergedFlat([
    tintGeometry(shell, m.cab),
    tintGeometry(patchOf(rim, 5, ([z, y]) => [backX, y, z], true), m.cab),
    tintGeometry(patchOf(floor, 5, ([x, z]) => [x, bottomY, z], true), m.chassis),
  ])
}
