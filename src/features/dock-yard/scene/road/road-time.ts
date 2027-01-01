import type { BayRoad, RoadStop } from '../../dock-types'

/** Thước giờ của chuyến đang chạy. Thuần: mốc nào cũng là giờ nguồn đã trả, không đoán xe ở đâu giữa hai mốc. */

/** Hai biển mốc liền nhau cách nhau chừng này trên đường của cảnh (m). Là khoảng cách của hình, không phải quãng đường thật. */
export const LEG_M = 160
/** Thước nhích từng năm phút. */
export const STEP_MS = 300_000

export type RoadMark = {
  /** `null`: giờ xuất phát theo lịch. */
  readonly stop: RoadStop | null
  /** Chỗ của mốc trên thước; không bao giờ đứng trước mốc liền trước. */
  readonly at: number
  /** Giờ nguồn trả, để đọc thành chữ. */
  readonly time: number
  /** Xe đã tới thật. */
  readonly isReal: boolean
}

export type RoadDay = { readonly marks: readonly RoadMark[]; readonly from: number; readonly to: number; readonly now: number }

function stopMark(stop: RoadStop): RoadMark[] {
  const time = stop.arrivedAt ?? stop.eta
  return time === null ? [] : [{ stop, at: Date.parse(time), time: Date.parse(time), isReal: stop.arrivedAt !== null }]
}

/** Các mốc của chuyến và hai đầu thước; `null` khi nguồn không cho giờ nào. */
export function roadDay(departureAt: string | null, road: BayRoad, now: number): RoadDay | null {
  const stops = road.stops.flatMap(stopMark)
  const departure = departureAt === null ? null : Date.parse(departureAt)
  // Xe đi sớm hơn lịch thì giờ theo lịch đứng sau giờ tới điểm đầu: bỏ nó, giữ giờ thật
  const first: RoadMark[] = departure === null || departure > (stops[0]?.at ?? Infinity) ? [] : [{ stop: null, at: departure, time: departure, isReal: false }]
  const marks = [...first, ...stops]
  if (marks.length === 0) return null
  let latest = -Infinity
  const ordered = marks.map((mark) => {
    latest = Math.max(latest, mark.at)
    return { ...mark, at: latest }
  })
  const from = Math.min(ordered[0]?.at ?? now, now)
  const steps = Math.ceil((Math.max(latest, now) - from) / STEP_MS)
  return { marks: ordered, from, to: from + Math.max(1, steps) * STEP_MS, now }
}

export type RoadMoment =
  | { readonly kind: 'departure'; readonly time: number }
  | { readonly kind: 'arrived' | 'expected'; readonly stop: RoadStop; readonly time: number }
  | { readonly kind: 'heading'; readonly stop: RoadStop; readonly time: number | null }
  /** `since`: giờ xe tới, `null` khi nguồn không ghi. */
  | { readonly kind: 'atStop'; readonly stop: RoadStop; readonly since: number | null }
  | { readonly kind: 'allDone' }

/** Điều biết được ở một giờ trên thước: trước lúc này là mốc vừa qua, sau lúc này là mốc sắp tới. */
export function momentAt({ marks, now }: RoadDay, at: number): RoadMoment | null {
  const mark = at <= now ? (marks.findLast((found) => found.at <= at) ?? marks[0]) : (marks.find((found) => found.at >= at) ?? marks.at(-1))
  if (!mark) return null
  if (mark.stop === null) return { kind: 'departure', time: mark.time }
  return { kind: mark.isReal ? 'arrived' : 'expected', stop: mark.stop, time: mark.time }
}

/** Chuyến lúc này, theo lần đọc giám sát gần nhất. */
export function liveMoment({ next }: BayRoad): RoadMoment {
  if (!next) return { kind: 'allDone' }
  if (next.arrived) return { kind: 'atStop', stop: next, since: next.arrivedAt === null ? null : Date.parse(next.arrivedAt) }
  return { kind: 'heading', stop: next, time: next.eta === null ? null : Date.parse(next.eta) }
}

/**
 * Xe thật đang ở đâu trên thước, tách khỏi "bây giờ": đúng mốc của điểm đang đứng, hay giữa hai mốc theo phần chặng đã đi. `null` khi không
 * biết vị trí xe hoặc thiếu mốc của một đầu chặng — không suy từ giờ.
 */
export function vehicleAt({ marks }: RoadDay, { next, done, total, position }: BayRoad): number | null {
  if (!next) return marks.findLast((mark) => mark.isReal)?.at ?? null
  const index = marks.findIndex((mark) => mark.stop?.number === next.number)
  const to = marks[index]
  if (next.arrived) return to?.at ?? null
  const from = marks[index - 1]
  if (!position?.located || !to || !from || (from.stop?.number ?? 0) !== next.number - 1) return null
  return from.at + (to.at - from.at) * (position.progress * total - done)
}

export type RailEnd = { /** Giờ này từ đâu ra; `null` là giờ đã xảy ra. */ readonly source: 'scheduled' | 'about' | null; readonly time: number }

/** Giờ ở hai đầu thước, kèm nguồn: giờ theo lịch và giờ dự kiến không được trông như giờ đã xảy ra. */
export function railEnds({ marks, from, to, now }: RoadDay): readonly [RailEnd, RailEnd] {
  const sourceOf = (mark: RoadMark) => (mark.stop === null ? 'scheduled' : mark.isReal ? null : 'about')
  const first = marks[0]
  const last = marks.at(-1)
  return [
    first && first.at === from ? { source: sourceOf(first), time: first.time } : { source: null, time: from },
    last && last.at >= now ? { source: sourceOf(last), time: last.time } : { source: null, time: to },
  ]
}

/** Chỗ của xe trên đường của cảnh (m) ở một giờ: đúng biển khi đúng mốc, giữa hai mốc thì chia theo giờ. */
export function metresAt(marks: readonly RoadMark[], at: number): number {
  const index = marks.findLastIndex((mark) => mark.at <= at)
  const from = marks[index]
  const to = marks[index + 1]
  if (!from) return 0
  if (!to) return index * LEG_M
  return (index + (at - from.at) / (to.at - from.at)) * LEG_M
}

/** Mốc nào còn chỗ in số: cách mốc đã in gần nhất ít nhất `gap` px. Mốc `keep` luôn in, mốc khác nhường chỗ cho nó. */
export function tickLabels(places: readonly number[], width: number, gap: number, keep = -1): boolean[] {
  const kept = places[keep]
  let last = -Infinity
  return places.map((place, index) => {
    const isFree = place * width - last >= gap && (kept === undefined || Math.abs(place - kept) * width >= gap)
    if (!isFree && index !== keep) return false
    last = place * width
    return true
  })
}

/**
 * Kim của giờ hiện tại đứng lệch bao nhiêu (px) để không che ô số gần nó nhất. Kim giữ nguyên bên của ô số — chưa tới giờ thì vẫn ở
 * trước —; không còn chỗ (mép thước, ô số khác) thì đứng đúng giờ.
 */
export function needleShift(place: number, labels: readonly number[], width: number, gap: number): number {
  const at = place * width
  const ticks = labels.map((label) => label * width)
  const near = ticks.reduce((best, tick) => (Math.abs(tick - at) < Math.abs(best - at) ? tick : best), Infinity)
  if (Math.abs(near - at) >= gap) return 0
  const moved = at < near ? near - gap : near + gap
  const isFree = moved >= 0 && moved <= width && ticks.every((tick) => tick === near || Math.abs(tick - moved) >= gap)
  return isFree ? moved - at : 0
}
