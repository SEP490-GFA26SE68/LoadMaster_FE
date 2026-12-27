import type { IsoBounds, IsoSize } from '@/lib/isometric'
import { nearness, openFaces, paintOrder } from './box-visibility'
import { RUN_VIEW } from './run-truck-shape'
import type { BestSample } from './run-best'

/** Một kiện của cách xếp, cm theo trục của phương án: x từ vách trước, y từ vách phải, z từ sàn; kích thước đã xoay. */
export type LayoutBox = {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly length: number
  readonly width: number
  readonly height: number
  readonly stop: number
}
export type RealLayout = { readonly boxes: readonly LayoutBox[]; readonly usedLengthCm: number }

/** Kiện trong hình (mét, đã lật trái phải như ảnh thu nhỏ phương án). `key` giữ nguyên khi đúng kiện đó chỉ đổi chỗ. */
export type DrawnBox = { readonly key: string; readonly index: number; readonly stop: number; readonly box: IsoBounds }
export type DrawnCargo = {
  /** Theo thứ tự vẽ: xa trước, gần sau. */
  readonly boxes: readonly DrawnBox[]
  readonly stops: readonly number[]
  /** Số kiện của cách xếp, kể cả kiện không vẽ. */
  readonly placed: number
  readonly usedLengthCm: number
}

/** Bốn phần tử SVG mỗi kiện: 260 kiện cộng xe vẫn dưới 1.100 phần tử. */
export const REAL_MAX_BOXES = 260
/** Máy chủ và cấu hình xe làm tròn khác nhau: ra ngoài lòng thùng quá 1 cm mới là sai xe. */
const TOLERANCE = 0.01

/**
 * Các hàng `[x, y, z, dài, rộng, cao, điểm giao]` (0,1 cm) máy chủ gửi. Một hàng sai dạng là bỏ cả gói: hình chỉ là "cách xếp thật" khi
 * đủ mọi kiện. Thuần.
 */
export function realLayoutOf(rows: unknown): RealLayout | null {
  if (!Array.isArray(rows) || rows.length === 0) return null
  const boxes: LayoutBox[] = []
  for (const row of rows as readonly unknown[]) {
    const box = layoutBox(row)
    if (box === null) return null
    boxes.push(box)
  }
  return { boxes, usedLengthCm: Math.max(...boxes.map((box) => box.x + box.length)) }
}

function layoutBox(row: unknown): LayoutBox | null {
  if (!Array.isArray(row) || row.length < 7 || !row.every((value) => typeof value === 'number' && Number.isFinite(value))) return null
  const [x, y, z, length, width, height, stop] = row as readonly number[]
  if (x === undefined || y === undefined || z === undefined || length === undefined || width === undefined || height === undefined || stop === undefined) return null
  if (x < 0 || y < 0 || z < 0 || length <= 0 || width <= 0 || height <= 0 || !Number.isInteger(stop) || stop < 1) return null
  return { x: x / 10, y: y / 10, z: z / 10, length: length / 10, width: width / 10, height: height / 10, stop }
}

/** Kiện để vẽ trong lòng thùng `size` (mét); `null` khi có kiện nằm ngoài lòng thùng — gói của một xe khác. Thuần. */
export function drawnCargo(layout: RealLayout, size: IsoSize, max = REAL_MAX_BOXES): DrawnCargo | null {
  const all = layout.boxes.map((box, index): DrawnBox => {
    const width = box.width / 100
    return {
      key: [index, box.stop, ...[box.length, box.width, box.height].sort((a, b) => a - b)].join('-'),
      index,
      stop: box.stop,
      box: { x: box.x / 100, y: size.width - box.y / 100 - width, z: box.z / 100, length: box.length / 100, width, height: box.height / 100 },
    }
  })
  if (all.some(({ box }) => box.x + box.length > size.length + TOLERANCE || box.y < -TOLERANCE || box.z + box.height > size.height + TOLERANCE)) return null
  return {
    boxes: paintOrder(all.length <= max ? all : nearest(all, max), RUN_VIEW),
    stops: [...new Set(all.map(({ stop }) => stop))].sort((a, b) => a - b),
    placed: all.length,
    usedLengthCm: layout.usedLengthCm,
  }
}

/** Kiện đứng nguyên chỗ, nguyên hướng giữa hai cách xếp (mỗi gói dựng lại mọi kiện nên không so được bằng tham chiếu). Thuần. */
export const samePlace = (a: IsoBounds, b: IsoBounds) =>
  a.x === b.x && a.y === b.y && a.z === b.z && a.length === b.length && a.width === b.width && a.height === b.height

/** Câu dưới hình: khối mẫu, đúng cách xếp của các số đang hiện, hay cách xếp thật trước đó (số đã đi tiếp). Thuần. */
export function cargoCaption(cargo: DrawnCargo | null, best: Pick<BestSample, 'placed' | 'usedLengthCm'>): 'sample' | 'real' | 'earlier' {
  if (cargo === null) return 'sample'
  const sameLength = best.usedLengthCm === null || Math.abs(best.usedLengthCm - cargo.usedLengthCm) <= 1
  return best.placed === cargo.placed && sameLength ? 'real' : 'earlier'
}

/** `max` kiện nên vẽ khi có quá nhiều: kiện còn mặt nào thấy được trước, rồi kiện gần người nhìn. */
function nearest(boxes: readonly DrawnBox[], max: number): DrawnBox[] {
  const open = openFaces(boxes.map(({ box }) => box))
  const seen = new Set(boxes.filter((_, index) => Object.values(open[index] ?? {}).includes(true)))
  return [...boxes]
    .sort((a, b) => Number(seen.has(b)) - Number(seen.has(a)) || nearness(b.box, RUN_VIEW) - nearness(a.box, RUN_VIEW))
    .slice(0, max)
}
