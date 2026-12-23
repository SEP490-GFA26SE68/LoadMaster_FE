import type { IsoSize } from '@/lib/isometric'

/**
 * Khối mẫu trong thùng xe của hộp chạy tối ưu: máy chủ mới báo số kiện (và chiều dài đã dùng) của cách xếp tốt nhất, chưa báo từng kiện
 * nằm đâu. Số khối là phần **làm tròn xuống** của tỉ lệ kiện xếp được trên một lưới cố định theo tỉ lệ lòng thùng, và khối cuối dừng
 * đúng ở chiều dài đã dùng — hình không bao giờ đi trước số. Khối không phải kiện thật; câu dưới hình nói vậy. Đơn vị mét, thuần.
 */
export type SampleGrid = { readonly columns: number; readonly rows: number; readonly tiers: number }
export type SampleBox = { readonly y: number; readonly z: number; readonly width: number; readonly height: number }
/** Một lát cắt ngang của thùng: các khối cùng `x`. */
export type SampleColumn = { readonly x: number; readonly length: number; readonly boxes: readonly SampleBox[] }
export type SampleLoad = { readonly columns: readonly SampleColumn[]; readonly shown: number; readonly total: number }

const MIN_BOXES = 96
const MAX_BOXES = 144

/** Lưới có khối gần vuông nhất với 96–144 khối: đủ mịn để thấy từng bước, đủ thưa để vẽ nhẹ. */
export function sampleGrid(size: IsoSize): SampleGrid {
  let best: SampleGrid = { columns: 8, rows: 3, tiers: 4 }
  let bestRatio = Infinity
  for (let columns = 4; columns <= 24; columns += 1) {
    for (let rows = 2; rows <= 6; rows += 1) {
      for (let tiers = 2; tiers <= 6; tiers += 1) {
        const total = columns * rows * tiers
        if (total < MIN_BOXES || total > MAX_BOXES) continue
        const sides = [size.length / columns, size.width / rows, size.height / tiers]
        const ratio = Math.max(...sides) / Math.min(...sides)
        if (ratio < bestRatio) {
          best = { columns, rows, tiers }
          bestRatio = ratio
        }
      }
    }
  }
  return best
}

/** `share`: kiện xếp được / tổng kiện (0–1), `null` khi máy chủ chưa báo. `usedLength`: chiều dài đã dùng, `null` khi máy chủ chưa báo. */
export function sampleLoad(size: IsoSize, share: number | null, usedLength: number | null): SampleLoad {
  const grid = sampleGrid(size)
  const section = grid.rows * grid.tiers
  const total = grid.columns * section
  const shown = share === null ? 0 : Math.floor(Math.min(1, Math.max(0, share)) * total)
  if (shown === 0) return { columns: [], shown: 0, total }
  const cell = size.length / grid.columns
  const fewest = Math.ceil(shown / section)
  if (usedLength === null) {
    return { columns: Array.from({ length: fewest }, (_, index) => column(size, grid, index * cell, cell, Math.min(section, shown - index * section))), shown, total }
  }
  const used = Math.min(size.length, Math.max(cell / 2, usedLength))
  // Khối giữ cỡ gần vuông: chiều dài lớn mà ít kiện thì trải thấp trên sàn, không kéo dài từng khối.
  const count = Math.min(grid.columns, shown, Math.max(fewest, Math.round(used / cell)))
  const length = used / count
  const base = Math.floor(shown / count)
  const extra = shown % count
  return { columns: Array.from({ length: count }, (_, index) => column(size, grid, index * length, length, base + (index < extra ? 1 : 0))), shown, total }
}

function column(size: IsoSize, { rows, tiers }: SampleGrid, x: number, length: number, count: number): SampleColumn {
  const width = size.width / rows
  const height = size.height / tiers
  return {
    x,
    length,
    boxes: Array.from({ length: count }, (_, index) => ({ y: (index % rows) * width, z: Math.floor(index / rows) * height, width, height })),
  }
}

/** Một khối rơi vào chỗ, và cả lượt khối mới của một lần đọc. */
export const DROP_MS = 380
export const DROP_TOTAL_MS = 900
const DROP_STEP_MS = 40

/** Độ trễ (ms) của từng khối vừa thêm so với lần vẽ trước, theo thứ tự trong `next`; khối đã có thì không có mục. */
export function dropDelays(previous: readonly string[], next: readonly string[]): ReadonlyMap<string, number> {
  const known = new Set(previous)
  const added = next.filter((key) => !known.has(key))
  const step = added.length < 2 ? 0 : Math.min(DROP_STEP_MS, (DROP_TOTAL_MS - DROP_MS) / (added.length - 1))
  return new Map(added.map((key, index) => [key, Math.round(index * step)]))
}
