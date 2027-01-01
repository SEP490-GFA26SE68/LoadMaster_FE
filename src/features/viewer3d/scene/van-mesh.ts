import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { P2 } from './van-shape'
import type { P3 } from './van-surface'

/**
 * Dựng lưới cho thân van cong (thuần, không React): lưới (u, v), miếng có viền tự do và dải mảnh — mọi miếng nhận hàm đưa tham số lên mặt
 * cong nên bám đúng thân. Mặt trước của lưới là phía `du × dv`; `flip` lật lại (hông z nhỏ, đuôi xe).
 */

const indexed = (positions: number[], index: number[]) => {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setIndex(index)
  return geometry
}

/** Đa giác phẳng (lồi hay lõm) khai ngược chiều kim đồng hồ, chỉ dùng đúng các đỉnh đã cho: nắp bịt đầu một dải nổi. */
export function polygonOf(outline: readonly P2[], at: (p: P2) => P3, flip = false): BufferGeometry {
  const faces = ShapeUtils.triangulateShape(outline.map(([x, y]) => new Vector2(x, y)), [])
  return indexed(outline.flatMap((p) => at(p)), faces.flatMap(([a, b, c]) => (flip ? [a!, c!, b!] : [a!, b!, c!])))
}

const quad = (index: number[], a: number, b: number, c: number, d: number, flip: boolean) =>
  flip ? index.push(a, c, b, b, c, d) : index.push(a, b, c, b, d, c)

/** Lưới trên hai dãy tham số; hàng kề nhau theo `vs`, cột theo `us`. `skip` để trống ô (cột, hàng) — ô cửa kính. */
export function gridOf(us: readonly number[], vs: readonly number[], at: (u: number, v: number) => P3, flip = false,
  skip?: (column: number, row: number) => boolean): BufferGeometry {
  const positions: number[] = []
  const index: number[] = []
  vs.forEach((v) => us.forEach((u) => positions.push(...at(u, v))))
  for (let r = 0; r < vs.length - 1; r++) {
    for (let c = 0; c < us.length - 1; c++) {
      if (skip?.(c, r)) continue
      const a = r * us.length + c
      quad(index, a, a + 1, a + us.length, a + us.length + 1, flip)
    }
  }
  return indexed(positions, index)
}

const squareGap = (a: P3, b: P3) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

/**
 * Mặt giữa hai đường cùng số điểm: `outer[i]` nối `inner[i]`. Mỗi ô chia theo đường chéo ngắn hơn: chia một chiều cho mọi ô thì trên mặt
 * cong, góc này của viền bám mặt còn góc đối xứng võng xuống dưới lớp sau.
 */
export function bandOf(outer: readonly P3[], inner: readonly P3[], flip = false): BufferGeometry {
  const index: number[] = []
  const n = outer.length
  for (let i = 0; i < n - 1; i++) {
    if (squareGap(outer[i]!, inner[i + 1]!) < squareGap(outer[i + 1]!, inner[i]!) - 1e-9) quad(index, i + 1, n + i + 1, i, n + i, flip)
    else quad(index, i, i + 1, n + i, n + i + 1, flip)
  }
  return indexed([...outer, ...inner].flat(), index)
}

/** Khung kín giữa hai viền cùng số đỉnh (ngược chiều kim đồng hồ); cạnh dài chia theo viền ngoài để bám mặt cong. */
export function frameOf(outer: readonly P2[], inner: readonly P2[], step: number, at: (p: P2) => P3, flip = false): BufferGeometry {
  const rings: [P3[], P3[]] = [[], []]
  outer.forEach((p, i) => {
    const next = (i + 1) % outer.length
    const parts = Math.max(1, Math.ceil(Math.hypot(outer[next]![0] - p[0], outer[next]![1] - p[1]) / step))
    for (let k = 0; k < parts; k++) {
      const between = ([x0, y0]: P2, [x1, y1]: P2) => at([x0 + ((x1 - x0) * k) / parts, y0 + ((y1 - y0) * k) / parts])
      rings[0].push(between(p, outer[next]!))
      rings[1].push(between(inner[i]!, inner[next]!))
    }
  })
  rings.forEach((ring) => ring.push(ring[0]!))
  return bandOf(rings[0], rings[1], flip)
}

/** Miếng có viền lồi bất kỳ: các vòng thu dần về tâm, mịn chừng `step` để bám mặt cong. */
export function patchOf(outline: readonly P2[], step: number, at: (p: P2) => P3, flip = false): BufferGeometry {
  const ring = densify(outline, step)
  const n = ring.length
  const cx = ring.reduce((sum, [x]) => sum + x, 0) / n
  const cy = ring.reduce((sum, [, y]) => sum + y, 0) / n
  const rings = Math.max(1, Math.ceil(Math.max(...ring.map(([x, y]) => Math.hypot(x - cx, y - cy))) / step))
  const positions: number[] = [...at([cx, cy])]
  const index: number[] = []
  for (let r = 1; r <= rings; r++) {
    for (const [x, y] of ring) positions.push(...at([cx + ((x - cx) * r) / rings, cy + ((y - cy) * r) / rings]))
  }
  const id = (r: number, i: number) => 1 + (r - 1) * n + (i % n)
  for (let i = 0; i < n; i++) {
    if (flip) index.push(0, id(1, i + 1), id(1, i))
    else index.push(0, id(1, i), id(1, i + 1))
    for (let r = 1; r < rings; r++) quad(index, id(r, i + 1), id(r, i), id(r + 1, i + 1), id(r + 1, i), flip)
  }
  return indexed(positions, index)
}

/** Dải rộng `width` chạy theo `path` trên mặt tham số; `closed` thì nối vòng. */
export function ribbonOf(path: readonly P2[], width: number, step: number, at: (p: P2) => P3, flip = false, closed = false): BufferGeometry {
  const line = closed ? densify(path, step) : densifyOpen(path, step)
  const n = line.length
  const left: P3[] = []
  const right: P3[] = []
  const last = closed ? n : n - 1
  for (let i = 0; i <= last; i++) {
    const [x, y] = line[i % n]!
    const before = closed ? line[(i + n - 1) % n]! : line[Math.max(0, i - 1)]!
    const after = closed ? line[(i + 1) % n]! : line[Math.min(n - 1, i + 1)]!
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1
    const [nx, ny] = [((before[1] - after[1]) / length) * (width / 2), ((after[0] - before[0]) / length) * (width / 2)]
    left.push(at([x + nx, y + ny]))
    right.push(at([x - nx, y - ny]))
  }
  return bandOf(right, left, flip)
}

function densifyOpen(path: readonly P2[], step: number): P2[] {
  const points: P2[] = [path[0]!]
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1]!
    const [x1, y1] = path[i]!
    const parts = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step))
    for (let k = 1; k <= parts; k++) points.push([x0 + ((x1 - x0) * k) / parts, y0 + ((y1 - y0) * k) / parts])
  }
  return points
}

/** Chia nhỏ các cạnh của vòng kín để mỗi đoạn không dài quá `step`. */
export const densify = (ring: readonly P2[], step: number): P2[] => densifyOpen([...ring, ring[0]!], step).slice(0, -1)

/** Đa giác lồi (ngược chiều kim đồng hồ) có góc bo bán kính `radius`. */
export function roundedOutline(corners: readonly P2[], radius: number, steps = 5): P2[] {
  return corners.flatMap((at, i) => {
    const before = corners[(i + corners.length - 1) % corners.length]!
    const after = corners[(i + 1) % corners.length]!
    const towards = (to: P2): P2 => {
      const length = Math.hypot(to[0] - at[0], to[1] - at[1])
      const k = Math.min(radius, length * 0.45) / length
      return [at[0] + (to[0] - at[0]) * k, at[1] + (to[1] - at[1]) * k]
    }
    const [from, to] = [towards(before), towards(after)]
    return Array.from({ length: steps + 1 }, (_, k): P2 => {
      const t = k / steps
      const s = 1 - t
      return [s * s * from[0] + 2 * s * t * at[0] + t * t * to[0], s * s * from[1] + 2 * s * t * at[1] + t * t * to[1]]
    })
  })
}

/** Đa giác lồi (ngược chiều kim đồng hồ) thu vào `by` từ mọi cạnh; `by` âm thì nở ra. */
export function insetOutline(corners: readonly P2[], by: number): P2[] {
  const unit = ([x0, y0]: P2, [x1, y1]: P2): P2 => {
    const length = Math.hypot(x1 - x0, y1 - y0)
    return [(x1 - x0) / length, (y1 - y0) / length]
  }
  return corners.map((at, i) => {
    const [ax, ay] = unit(corners[(i + corners.length - 1) % corners.length]!, at)
    const [bx, by2] = unit(at, corners[(i + 1) % corners.length]!)
    const k = by / (1 + ax * bx + ay * by2)
    return [at[0] - (ay + by2) * k, at[1] + (ax + bx) * k]
  })
}

export const steps = (from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count)

/**
 * Nhiều miếng thành một mặt trơn: gộp đỉnh trùng rồi mới tính pháp tuyến, nên chỗ nối không thấy gờ. Ô của lưới khép về một điểm
 * (sống nóc, đỉnh vòm) để lại tam giác dẹt có hai đỉnh trùng nhau — bỏ chúng.
 */
export function smoothUnion(parts: readonly BufferGeometry[]): BufferGeometry {
  const joined = mergeGeometries([...parts])
  parts.forEach((part) => part.dispose())
  const welded = mergeVertices(joined, 1e-4)
  joined.dispose()
  const index = welded.index!.array, kept: number[] = []
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!]
    if (a !== b && b !== c && c !== a) kept.push(a, b, c)
  }
  if (kept.length < index.length) welded.setIndex(kept)
  welded.computeVertexNormals()
  return welded
}

/** Gộp mọi phần thành một hình không chỉ mục; phần nào chưa có pháp tuyến thì tính. Bỏ `uv` vì không phần nào dùng. */
export function mergedFlat(parts: readonly BufferGeometry[]): BufferGeometry {
  const flat = parts.map((part) => {
    if (!part.getAttribute('normal')) part.computeVertexNormals()
    part.deleteAttribute('uv')
    if (!part.index) return part
    const plain = part.toNonIndexed()
    part.dispose()
    return plain
  })
  const geometry = mergeGeometries(flat)
  flat.forEach((part) => part.dispose())
  return geometry
}
