import type { IsoBox, IsoSize } from '@/lib/isometric'
import { STOP_COLORS } from '@/lib/stops'
import { truckTop } from './truck-parts'

/** Bố cục của cảnh soi: các phương án xếp chồng thành làn, cửa sau của mọi xe thẳng hàng để một vạch soi chạy chung. Thuần. */

export type StageBox = IsoBox

/**
 * Thứ tự vẽ: kiện xa người xem trước, kiện đỡ trước kiện nằm trên. Chỉ hai kiện chồng nhau theo chiều dọc xe mới che được nhau. Còn vòng
 * (dữ liệu chồng lấn) thì phần còn lại vẽ theo thứ tự của phương án.
 */
export function paintOrder(boxes: readonly StageBox[]): StageBox[] {
  const after: number[][] = boxes.map(() => [])
  const waits = boxes.map(() => 0)
  const along = boxes.map((_, index) => index).sort((a, b) => (boxes[a]?.x ?? 0) - (boxes[b]?.x ?? 0))
  const paintsFirst = (a: StageBox, b: StageBox) =>
    a.y >= b.y + b.width || (a.z + a.height <= b.z && a.y < b.y + b.width && b.y < a.y + a.width)

  along.forEach((first, place) => {
    const a = boxes[first]
    if (!a) return
    for (const second of along.slice(place + 1)) {
      const b = boxes[second]
      if (!b || b.x >= a.x + a.length) break
      const [from, to] = paintsFirst(a, b) ? [first, second] : paintsFirst(b, a) ? [second, first] : []
      if (from === undefined || to === undefined) continue
      after[from]?.push(to)
      waits[to] = (waits[to] ?? 0) + 1
    }
  })

  const order = boxes.flatMap((_, index) => (waits[index] === 0 ? [index] : []))
  for (let next = 0; next < order.length; next += 1) {
    for (const index of after[order[next] ?? -1] ?? []) {
      waits[index] = (waits[index] ?? 0) - 1
      if (waits[index] === 0) order.push(index)
    }
  }
  const painted = new Set(order)
  return [...order, ...boxes.flatMap((_, index) => (painted.has(index) ? [] : [index]))].flatMap((index) => boxes[index] ?? [])
}

/** Số điểm giao in trên nhãn kiện. Từ điểm thứ chín màu quay vòng nên không suy ngược được: không in số. */
export function stopOnBox(color: string, stops: number): number | null {
  const index = (STOP_COLORS as readonly string[]).indexOf(color)
  return index < 0 || stops > STOP_COLORS.length ? null : index + 1
}

/** Phần mặt sàn thấy được dưới bánh xe (mét). */
export const LANE_UNDER = 0.42
/** Đầu xe và khoảng chừa hai đầu (mét). */
const AHEAD = 2.6
const BEHIND = 0.5
const MAX_METRE = 130
const GAP = 12

export type InspectLayout = {
  readonly metre: number
  /** Chỗ của cửa sau, tính từ mép trái cảnh. */
  readonly rear: number
  /** Quãng vạch soi chạy. */
  readonly run: number
  readonly lane: number
  readonly bar: number
  /** Cột chữ bên trái hết ở đây. */
  readonly label: number
  /** Cao độ đỉnh hình (mét). */
  readonly top: number
  readonly compact: boolean
}

export function inspectLayout({ width, height, panel, holds }: { width: number; height: number; panel: number; holds: readonly IsoSize[] }): InspectLayout {
  const free = width - panel
  const compact = free < 500
  const bar = compact ? 56 : 76
  const lane = (height - bar) / Math.max(1, holds.length)
  const longest = Math.max(...holds.map((hold) => hold.length))
  const top = Math.max(...holds.map(truckTop))
  const label = compact ? 84 : Math.min(260, Math.max(168, free * 0.24))
  const truck = longest + AHEAD + BEHIND
  const metre = Math.min(MAX_METRE, lane / (top + LANE_UNDER), (free - label - 2 * GAP) / truck)
  const spare = free - label - 2 * GAP - truck * metre
  return { metre, lane, bar, label, top, compact, run: longest * metre, rear: label + GAP + spare / 2 + BEHIND * metre }
}
