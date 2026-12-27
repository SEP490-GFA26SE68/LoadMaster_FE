import { boxFacePoints, type IsoBounds, type IsoSize, type Projector } from '@/lib/isometric'

/**
 * Khối mẫu trong thùng xe của hộp chạy tối ưu: máy chủ mới báo số kiện (và chiều dài đã dùng) của cách xếp tốt nhất, chưa báo từng kiện
 * nằm đâu. Số khối là phần **làm tròn xuống** của tỉ lệ kiện xếp được trên một lưới cố định theo tỉ lệ lòng thùng, và khối cuối dừng
 * đúng ở chiều dài đã dùng — hình không bao giờ đi trước số. Khối không phải kiện thật; câu dưới hình nói vậy. Đơn vị mét, thuần.
 */
export type SampleGrid = { readonly columns: number; readonly rows: number; readonly tiers: number }
/** Một lát cắt ngang của thùng: `count` khối cùng `x`, lấp từ vách xa sang vách gần rồi lên tầng. */
export type SampleColumn = {
  readonly x: number
  readonly length: number
  readonly count: number
  /** Số khối một hàng ngang, và bề ngang, bề cao của một khối. */
  readonly rows: number
  readonly width: number
  readonly height: number
}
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
  const { columns, rows, tiers } = sampleGrid(size)
  const section = rows * tiers
  const total = columns * section
  const shown = share === null ? 0 : Math.floor(Math.min(1, Math.max(0, share)) * total)
  if (shown === 0) return { columns: [], shown: 0, total }
  const cell = size.length / columns
  const fewest = Math.ceil(shown / section)
  const load = (count: number, length: number, boxes: (index: number) => number): SampleLoad => ({
    columns: Array.from({ length: count }, (_, index) => (
      { x: index * length, length, count: boxes(index), rows, width: size.width / rows, height: size.height / tiers }
    )),
    shown,
    total,
  })
  if (usedLength === null) return load(fewest, cell, (index) => Math.min(section, shown - index * section))
  const used = Math.min(size.length, Math.max(cell / 2, usedLength))
  // Khối giữ cỡ gần vuông: chiều dài lớn mà ít kiện thì trải thấp trên sàn, không kéo dài từng khối.
  const count = Math.min(columns, shown, Math.max(fewest, Math.round(used / cell)))
  return load(count, used / count, (index) => Math.floor(shown / count) + (index < shown % count ? 1 : 0))
}

/** Khối thứ `slot` của cột. */
export const sampleBox = ({ x, length, rows, width, height }: SampleColumn, slot: number): IsoBounds =>
  ({ x, y: (slot % rows) * width, z: Math.floor(slot / rows) * height, length, width, height })

/** Ba nét của các khối `from` → `to` (không gồm `to`), chỉ gồm mặt còn thấy trong nhóm: các mặt không đè nhau nên một màu là một nét. */
export function columnPaths(column: SampleColumn, from: number, to: number, project: Projector): { side: string; rear: string; top: string } {
  const paths = { side: '', rear: '', top: '' }
  for (let slot = from; slot < to; slot += 1) {
    const faces = boxFacePoints(sampleBox(column, slot), project)
    paths.rear += outline(faces.right)
    if (slot % column.rows === column.rows - 1 || slot === to - 1) paths.side += outline(faces.left)
    if (slot + column.rows >= to) paths.top += outline(faces.top)
  }
  return paths
}

const outline = (points: string) => `M${points.replaceAll(' ', 'L')}Z`

/** Một khối rơi vào chỗ, và cả lượt khối mới của một lần đọc. */
export const DROP_MS = 380
export const DROP_TOTAL_MS = 900
const DROP_STEP_MS = 40
/** Một lượt không quá chừng này phần tử cùng rơi: nhiều khối thì rơi từng hàng ngang, nhiều nữa thì từng cột — số lớp trình duyệt phải
 * ghép không theo số khối. */
const MAX_FALLS = 24

const dropStep = (count: number) => (count < 2 ? 0 : Math.min(DROP_STEP_MS, (DROP_TOTAL_MS - DROP_MS) / (count - 1)))

/** Các khối `from` → `to` (không gồm `to`) của một cột cùng rơi, trễ `delay` ms. */
export type Fall = { readonly from: number; readonly to: number; readonly delay: number }
/** Cột đang vẽ: `settled` khối đầu đã đứng yên, phần còn lại rơi vào chỗ. */
export type DrawnColumn = SampleColumn & { readonly settled: number; readonly falls: readonly Fall[] }

/** Các cột của lần vẽ này so với lần trước: khối đã có thì đứng yên, khối mới thì rơi; cột không đổi gì thì trả **chính object cũ**. */
export function drawColumns(previous: readonly DrawnColumn[], next: readonly SampleColumn[]): readonly DrawnColumn[] {
  const settled = next.map(({ count }, index) => Math.min(count, previous[index]?.count ?? 0))
  const split = (size: (column: SampleColumn) => number) => next.map((column, index) => fallGroups(settled[index] ?? 0, column.count, size(column)))
  const fits = (groups: readonly (readonly unknown[])[]) => groups.reduce((sum, group) => sum + group.length, 0) <= MAX_FALLS
  const byRow = split(({ rows }) => rows)
  const single = split(() => 1)
  const groups = fits(single) ? single : fits(byRow) ? byRow : split(({ count }) => count)
  const step = dropStep(groups.reduce((sum, group) => sum + group.length, 0))
  let order = 0
  return next.map((column, index) => {
    const before = previous[index]
    if (before !== undefined && sameColumn(before, column)) return before
    const falls = (groups[index] ?? []).map((group): Fall => ({ ...group, delay: Math.round(order++ * step) }))
    return { ...column, settled: settled[index] ?? 0, falls }
  })
}

const sameColumn = (a: SampleColumn, b: SampleColumn) =>
  a.x === b.x && a.length === b.length && a.count === b.count && a.rows === b.rows && a.width === b.width && a.height === b.height

/** Chia các khối mới thành nhóm liền nhau, không nhóm nào vắt sang hàng khác. */
function fallGroups(from: number, to: number, size: number): { from: number; to: number }[] {
  const groups: { from: number; to: number }[] = []
  for (let start = from; start < to;) {
    const end = Math.min(to, (Math.floor(start / size) + 1) * size)
    groups.push({ from: start, to: end })
    start = end
  }
  return groups
}

/** Độ trễ (ms) của từng kiện vừa có mặt so với lần vẽ trước, theo thứ tự trong `next`; kiện đã có thì không có mục. */
export function dropDelays(previous: readonly string[], next: readonly string[]): ReadonlyMap<string, number> {
  const known = new Set(previous)
  const added = next.filter((key) => !known.has(key))
  const step = dropStep(added.length)
  return new Map(added.map((key, index) => [key, Math.round(index * step)]))
}

/** Kiện thật vừa có mặt vào trang theo từng nhóm chừng này (ms), không cả trăm kiện trong một khung hình. */
export const WAVE_MS = 90
export const waveOf = (delay: number) => Math.floor(delay / WAVE_MS)
