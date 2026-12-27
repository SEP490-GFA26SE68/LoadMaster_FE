import type { BufferGeometry } from 'three'
import { cabOpenings, insideOpening, openingLines } from './cab-openings'
import type { CabSurface } from './cab-surface'
import { gridOf, smoothUnion } from './van-mesh'

/**
 * Mặt trong của vỏ cabin: trụ, mép nóc và ốp cửa, thấy qua kính. Vỏ sơn nhờ vậy chỉ vẽ một mặt: vật liệu vẽ hai mặt là một chương trình đổ
 * bóng riêng, còn lớp lót đi chung lưới gộp với chi tiết xe. Dưới bệ kính ở mặt trước đã có bảng điều khiển che nên không lót.
 */

/** Sàn cabin thấp hơn bệ kính chừng này. */
export const CAB_FLOOR_DROP = 0.42
/** Sát vỏ tới mức không hở khe ở mép ô kính; hai mặt quay ngược chiều nên không tranh nhau độ sâu. */
const INSET = -0.004

export function cabLining(surface: CabSurface): BufferGeometry {
  const { beltY, shoulderY, marks: [front, corner, back] } = surface
  const openings = cabOpenings(surface), lines = openingLines(openings)
  const columns = [...new Set([...lines.s, 0, ...[front, corner, back].flatMap((s) => [-s, s])])].sort((a, b) => a - b)
  const rows = [beltY - CAB_FLOOR_DROP, ...lines.y, shoulderY]
  return smoothUnion([gridOf(columns, rows, (s, y) => surface.at(s, y, INSET), true, (column, row) => {
    const s = (columns[column]! + columns[column + 1]!) / 2, y = (rows[row]! + rows[row + 1]!) / 2
    return insideOpening(openings, s, y) || (Math.abs(s) < corner && y < beltY - 0.02)
  })])
}
