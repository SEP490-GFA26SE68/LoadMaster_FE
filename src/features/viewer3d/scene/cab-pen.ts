import { CylinderGeometry, Quaternion, Vector3, type BufferGeometry } from 'three'
import type { CabSurface } from './cab-surface'
import { tintGeometry } from './tint-geometry'
import { bandOf, gridOf, polygonOf, ribbonOf, steps } from './van-mesh'
import type { P2 } from './van-shape'
import type { P3, Side } from './van-surface'

/**
 * Bút vẽ trên mặt cabin (thuần): đèn, ga-lăng, cản, khe cửa đều lấy toạ độ (s, y) của `CabSurface` nên bám đúng mặt cong. Dưới đáy
 * cabin (cản, chỗ đặt bậc) mặt vỏ coi như đứng thẳng xuống. Mọi viền khai ngược chiều kim đồng hồ nhìn từ ngoài vào.
 */
export const SIDES: readonly Side[] = [-1, 1]
const UP = new Vector3(0, 1, 0)

/** Viền khai cho bên z lớn; bên kia lật lại mà vẫn ngược chiều kim đồng hồ. */
export const onSide = (outline: readonly P2[], side: Side): P2[] =>
  side > 0 ? [...outline] : outline.map(([s, y]): P2 => [-s, y]).reverse()

/** Điểm (s, y) trên mặt cabin, nhô ra `out`. */
export const onCab = (surface: CabSurface, out = 0) => ([s, y]: P2): P3 => {
  const [x, , z] = surface.at(s, Math.max(y, surface.bottomY), out)
  return [x, y, z]
}

/** Vòng tròn 12 cạnh trên mặt cabin. */
export const discOutline = (s: number, y: number, radius: number, sides = 12): P2[] =>
  Array.from({ length: sides }, (_, i): P2 => [s + radius * Math.cos((i / sides) * Math.PI * 2), y + radius * Math.sin((i / sides) * Math.PI * 2)])

/** Viền lồi thu về tâm theo tỉ lệ. */
export function shrink(outline: readonly P2[], by: number): P2[] {
  const [cs, cy] = [0, 1].map((axis) => outline.reduce((sum, p) => sum + p[axis]!, 0) / outline.length) as [number, number]
  return outline.map(([s, y]): P2 => [cs + (s - cs) * by, cy + (y - cy) * by])
}

/** Cột của dải chạy ngang mặt trước từ `from` tới `to`: thưa ở mặt trước, đủ mịn ở góc bo, thẳng ở hông. */
export function columnsOf({ marks: [front, corner] }: CabSurface, from: number, to: number, detail: boolean): number[] {
  const flat = steps(-front, front, detail ? 8 : 4)
  const bends = steps(front, corner, detail ? 4 : 2)
  const inside = [...bends.map((s) => -s), ...flat, ...bends].filter((s) => s > from + 0.01 && s < to - 0.01)
  return [from, ...new Set(inside.sort((a, b) => a - b)), to]
}

/** Hai đầu viền thu vào chừng này để cột ngoài cùng vẫn có chiều cao; hai cột cách nhau ít nhất chừng kia. */
const TIP = 0.002, COLUMN_GAP = 0.004

/**
 * Lát đứng của viền lồi, trái sang phải: `[s, đáy, đỉnh]`. Cột là cột của cản và vỏ (`columnsOf`) cộng các đỉnh của viền, nên những lớp
 * chồng nhau (cản, hốc đèn, kính đèn) gãy ở cùng một chỗ khi vòng qua góc bo và lớp sau không lấn ra trước lớp trước.
 */
function slicesOf(surface: CabSurface, outline: readonly P2[], detail: boolean): (readonly [s: number, low: number, high: number])[] {
  const across = outline.map(([s]) => s)
  const [from, to] = [Math.min(...across) + TIP, Math.max(...across) - TIP]
  const columns = [from]
  for (const s of [...columnsOf(surface, from, to, detail), ...across].sort((a, b) => a - b)) {
    if (s > columns.at(-1)! + COLUMN_GAP && s < to - COLUMN_GAP) columns.push(s)
  }
  return [...columns, to].map((s) => {
    const cuts = outline.flatMap(([s0, y0], i) => {
      const [s1, y1] = outline[(i + 1) % outline.length]!
      return s0 !== s1 && (s0 - s) * (s1 - s) <= 0 ? [y0 + ((y1 - y0) * (s - s0)) / (s1 - s0)] : []
    })
    return [s, Math.min(...cuts), Math.max(...cuts)] as const
  })
}

/** Một điểm của tiết diện dải nổi: cao độ và phần nhô khỏi vỏ. */
export type Section = readonly (readonly [y: number, out: number])[]

export function cabPen(parts: BufferGeometry[], surface: CabSurface, detail: boolean) {
  const step = detail ? 0.12 : 0.3
  const add = (part: BufferGeometry, color: string) => { parts.push(tintGeometry(part, color)) }
  const at = (out: number) => onCab(surface, out)
  const face = (slices: ReturnType<typeof slicesOf>, out: number) =>
    gridOf(slices.map((_, i) => i), [1, 2], (i, edge) => at(out)([slices[i]![0], slices[i]![edge]!]))
  return {
    detail,
    surface,
    add,
    /** Miếng mỏng viền lồi bám mặt cabin. */
    slab(outline: readonly P2[], out: number, color: string) {
      add(face(slicesOf(surface, outline, detail), out), color)
    },
    /** Khối nổi: mặt ở `out`, thành quanh mép xuống tới `from`; bản gọn chỉ còn mặt. */
    pad(outline: readonly P2[], out: number, color: string, from = 0) {
      const slices = slicesOf(surface, outline, detail)
      add(face(slices, out), color)
      if (!detail) return
      const ring = [...slices.map(([s, low]): P2 => [s, low]), ...slices.toReversed().map(([s, , high]): P2 => [s, high])]
      const loop = [...ring, ring[0]!]
      add(bandOf(loop.map(at(from)), loop.map(at(out))), color)
    },
    /** Dải mảnh chạy theo đường gấp khúc. */
    line(path: readonly P2[], width: number, out: number, color: string, closed = false) {
      add(ribbonOf(path, width, step, at(out), false, closed), color)
    },
    /** Mảng đối xứng quanh giữa mặt trước, đáy và đỉnh rộng khác nhau. */
    trapezoid(low: P2, high: P2, out: number, color: string) {
      const [[lowHalf, bottom], [highHalf, top]] = [low, high]
      add(gridOf(steps(-1, 1, detail ? 8 : 4), [0, 1], (u, v) => at(out)([u * (lowHalf + (highHalf - lowHalf) * v), bottom + (top - bottom) * v])), color)
    },
    /** Dải nổi có tiết diện `section` (từ dưới lên) chạy từ `from` tới `to`, bịt kín hai đầu. */
    sweep(section: Section, from: number, to: number, color: string) {
      const rows = section.map((_, i) => i)
      add(gridOf(columnsOf(surface, from, to, detail), rows, (s, i) => at(section[i]![1])([s, section[i]![0]])), color)
      // Nắp hai đầu: tiết diện khép lại dọc mặt vỏ; (nhô, cao) đi từ dưới lên là ngược chiều kim đồng hồ khi nhìn về phía s tăng
      const [low, high] = [section[0]!, section.at(-1)!]
      const rim = [...section, ...[high, low].filter(([, by]) => by > 1e-4).map(([y]) => [y, 0] as const)].map(([y, by]): P2 => [by, y])
      for (const [s, flip] of [[from, false], [to, true]] as const) add(polygonOf(rim, ([by, y]) => at(by)([s, y]), flip), color)
    },
    /** Ống tròn nối hai điểm, hở hai đầu. */
    tube(from: P3, to: P3, radius: number, color: string) {
      const [a, b] = [new Vector3(...from), new Vector3(...to)]
      const way = b.clone().sub(a), turn = new Quaternion().setFromUnitVectors(UP, way.clone().normalize())
      const middle = a.add(b).multiplyScalar(0.5)
      add(new CylinderGeometry(radius, radius, way.length(), 6, 1, true).applyQuaternion(turn).translate(middle.x, middle.y, middle.z), color)
    },
  }
}
export type CabPen = ReturnType<typeof cabPen>
