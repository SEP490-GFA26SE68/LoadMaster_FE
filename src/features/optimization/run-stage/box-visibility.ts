import type { IsoBounds } from '@/lib/isometric'

/** Ba mặt quay về phía người nhìn: vách gần (`side`), phía cửa sau (`rear`), nóc (`top`). */
export type OpenFaces = { readonly side: boolean; readonly rear: boolean; readonly top: boolean }
type Axis = 'x' | 'y' | 'z'

/** Hai mặt cách nhau không quá 2 cm thì mặt sau không thấy được. */
const TOUCH_GAP = 0.02
const COVERED = 0.98
const FLUSH = 1e-3
const SIZE_OF = { x: 'length', y: 'width', z: 'height' } as const
const ACROSS: Record<Axis, readonly [Axis, Axis]> = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] }

/**
 * Mỗi khối còn lộ mặt nào trong ba mặt người nhìn thấy: mặt có khối khác áp sát và che gần kín thì không. Chỉ hỏi các khối bắt đầu đúng
 * chỗ mặt đó (tra theo ô 2 cm) nên 1.000 kiện vẫn tính trong vài mili giây. Mét. Thuần.
 */
export function openFaces(boxes: readonly IsoBounds[]): OpenFaces[] {
  const starts = { x: startsAlong(boxes, 'x'), y: startsAlong(boxes, 'y'), z: startsAlong(boxes, 'z') }
  const open = (box: IsoBounds, axis: Axis) => !isCovered(box, axis, starts[axis])
  return boxes.map((box) => ({ side: open(box, 'y'), rear: open(box, 'x'), top: open(box, 'z') }))
}

const cellOf = (value: number) => Math.floor(value / TOUCH_GAP)

function startsAlong(boxes: readonly IsoBounds[], axis: Axis): Map<number, IsoBounds[]> {
  const cells = new Map<number, IsoBounds[]>()
  for (const box of boxes) {
    const cell = cells.get(cellOf(box[axis]))
    if (cell) cell.push(box)
    else cells.set(cellOf(box[axis]), [box])
  }
  return cells
}

/** Mặt của `box` theo `axis` bị các khối áp sát che gần kín; đủ che là dừng, không cộng tiếp. */
function isCovered(box: IsoBounds, axis: Axis, starts: ReadonlyMap<number, readonly IsoBounds[]>): boolean {
  const face = box[axis] + box[SIZE_OF[axis]]
  const [across, along] = ACROSS[axis]
  const enough = COVERED * box[SIZE_OF[across]] * box[SIZE_OF[along]]
  let area = 0
  for (let cell = cellOf(face - FLUSH); cell <= cellOf(face + TOUCH_GAP + FLUSH); cell += 1) {
    for (const other of starts.get(cell) ?? []) {
      const gap = other[axis] - face
      if (gap < -FLUSH || gap > TOUCH_GAP + FLUSH / 2) continue
      const wide = overlap(box, other, across)
      if (wide > 0) area += wide * overlap(box, other, along)
      if (area >= enough) return true
    }
  }
  return false
}

const overlap = (a: IsoBounds, b: IsoBounds, axis: Axis) =>
  Math.max(0, Math.min(a[axis] + a[SIZE_OF[axis]], b[axis] + b[SIZE_OF[axis]]) - Math.max(a[axis], b[axis]))

/** Khối gần người nhìn tới đâu theo hướng nhìn `view` (ba thành phần đều dương). */
export const nearness = (box: IsoBounds, view: readonly [number, number, number]) =>
  view[0] * (box.x + box.length) + view[1] * (box.y + box.width) + view[2] * (box.z + box.height)

/**
 * Xa trước, gần sau. Sắp theo tổng toạ độ là sai khi một kiện dài đứng cạnh kiện nhỏ, nên xếp theo quan hệ "đứng sau" của từng cặp:
 * `a` đứng sau `b` khi `a` hết trước chỗ `b` bắt đầu trên một trục, và không trục nào ngược lại (có trục ngược lại thì hai kiện không
 * che nhau từ góc nhìn này). Kiện đứng sau bắt đầu trước chỗ kiện kia kết thúc trên cả ba trục, nên độ gần của nó hơn kiện kia không
 * quá bề dày một kiện: chỉ hỏi các kiện trong khoảng đó. Thuần.
 */
export function paintOrder<Item extends { readonly box: IsoBounds }>(items: readonly Item[], view: readonly [number, number, number]): Item[] {
  const waiting: (Item | null)[] = [...items].sort((a, b) => nearness(a.box, view) - nearness(b.box, view))
  const near = waiting.map((item) => (item ? nearness(item.box, view) : 0))
  const thickest = items.reduce((most, { box }) => Math.max(most, view[0] * box.length + view[1] * box.width + view[2] * box.height), 0)
  const ordered: Item[] = []
  /** Mọi kiện trước `from` đã vẽ. */
  const visit = (index: number, from: number) => {
    const current = waiting[index]
    if (!current) return
    waiting[index] = null
    const reach = (near[index] ?? 0) + thickest
    for (let at = from; at < waiting.length && (near[at] ?? 0) < reach; at += 1) {
      const other = waiting[at]
      if (other && behind(other.box, current.box)) visit(at, from)
    }
    ordered.push(current)
  }
  waiting.forEach((_, index) => visit(index, index))
  return ordered
}

const behind = (a: IsoBounds, b: IsoBounds) => clearOf(a, b) && !clearOf(b, a)
const clearOf = (a: IsoBounds, b: IsoBounds) => a.x + a.length <= b.x + FLUSH || a.y + a.width <= b.y + FLUSH || a.z + a.height <= b.z + FLUSH
