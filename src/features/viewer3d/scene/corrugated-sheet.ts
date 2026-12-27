import type { BufferGeometry } from 'three'
import { gridOf } from './van-mesh'
import type { P3 } from './van-surface'

/** Tấm tôn dập gân (hệ góc thùng, đơn vị scene) của vỏ ngoài thân xe tải. Thuần. */

/** Gân tôn: sâu 1,8 cm, cách nhau chừng 12 cm (nóc 24 cm, thành thùng 15 cm); đáy gân cách mặt lòng thùng 1,2 cm. */
export const RIB = { depth: 0.018, pitch: 0.12, roofPitch: 0.24, boardPitch: 0.15, gap: 0.012 } as const

export type Rib = readonly [at: number, out: number]

/** Một hàng gân hình thang từ `from` tới `to`: đáy, sườn, đỉnh, sườn. */
export function ribLine(from: number, to: number, pitch: number): Rib[] {
  const count = Math.max(1, Math.round((to - from) / pitch)), step = (to - from) / count
  const line: Rib[] = []
  for (let i = 0; i < count; i++) for (const [t, up] of [[0, 0], [0.36, 0], [0.5, 1], [0.86, 1]] as const) line.push([from + (i + t) * step, RIB.gap + up * RIB.depth])
  line.push([to, RIB.gap])
  return line
}

/** Mặt có gân: mỗi mặt gấp giữ pháp tuyến phẳng của nó để sóng tôn hiện thành vạch sáng tối. */
export function ribbed(line: readonly Rib[], ends: readonly [number, number], at: (along: number, across: number, out: number) => P3, flip = false): BufferGeometry {
  const grid = gridOf(line.map((_, i) => i), ends, (i, across) => at(line[i]![0], across, line[i]![1]), flip)
  const flat = grid.toNonIndexed()
  grid.dispose()
  flat.computeVertexNormals()
  return flat
}
