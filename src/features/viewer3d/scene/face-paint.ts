import type { Face, QuadWriter, Rect, Rgb } from './container-structure'

/** Ô màu trên một mặt của vỏ trong. */
export type Paint = Rect & { readonly color: Rgb }

const EPSILON = 1e-6
const sameColor = (a: Rgb, b: Rgb) => a.every((channel, i) => channel === b[i])

/** Các mốc chia [from, to] theo mép của những ô màu: tăng dần, không trùng. */
function cuts(from: number, to: number, edges: readonly number[]): number[] {
  const inner = edges.filter((edge) => edge > from + EPSILON && edge < to - EPSILON).sort((a, b) => a - b)
  return [from, ...inner.filter((edge, i) => i === 0 || edge - inner[i - 1]! > EPSILON), to]
}

/**
 * Vẽ các ô màu lên vùng `area` của một mặt: chỗ nhiều ô phủ thì ô đứng sau trong danh sách thắng, chỗ trống mang màu `base`. Kết quả là
 * các ô rời nhau phủ kín `area` đúng một lần (ô liền nhau cùng màu gộp lại): chi tiết vẽ trên vách không nhô vào lòng thùng và không có
 * hai mặt trùng nhau tranh chỗ.
 */
export function paintArea(out: QuadWriter, face: Face, area: Rect, base: Rgb, paints: readonly Paint[]) {
  const us = cuts(area.u0, area.u1, paints.flatMap((p) => [p.u0, p.u1]))
  const vs = cuts(area.v0, area.v1, paints.flatMap((p) => [p.v0, p.v1]))
  const colorAt = (u: number, v: number) => paints.findLast((p) => u > p.u0 && u < p.u1 && v > p.v0 && v < p.v1)?.color ?? base
  type Cell = { u0: number; u1: number; v0: number; v1: number; color: Rgb }
  const cells: Cell[] = []
  let below: Cell[] = []
  for (let j = 1; j < vs.length; j++) {
    const v0 = vs[j - 1]!, v1 = vs[j]!
    const row: Cell[] = []
    for (let i = 1; i < us.length; i++) {
      const u0 = us[i - 1]!, u1 = us[i]!
      const color = colorAt((u0 + u1) / 2, (v0 + v1) / 2), last = row.at(-1)
      if (last && sameColor(last.color, color)) last.u1 = u1
      else row.push({ u0, u1, v0, v1, color })
    }
    // Đoạn cùng màu, cùng hai mép với đoạn ngay dưới thì nối dài đoạn dưới
    below = row.map((cell) => {
      const under = below.find((c) => c.u0 === cell.u0 && c.u1 === cell.u1 && sameColor(c.color, cell.color))
      if (under) under.v1 = cell.v1
      else cells.push(cell)
      return under ?? cell
    })
  }
  for (const c of cells) out.quad(face, c.u0, c.u1, c.v0, c.v1, c.color)
}
