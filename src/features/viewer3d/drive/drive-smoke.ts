import type { SmokeFrame } from '../scene/smoke'
import { driveMotion } from './drive-timeline'
import type { DriveTimeline } from './drive-types'

export const DRIVE_SMOKE_COUNT = 10

/** Bụm đầu phả ra ngay trước khi xe lăn bánh, các bụm sau cách nhau 105 ms; bụm cuối tan trước khi xe vào cua (chặng ngắn nhất 2,4 giây). */
const FIRST_MS = -150
const EVERY_MS = 105
const LIFE_MS = 1600
const BIRTHS = Array.from({ length: DRIVE_SMOKE_COUNT }, (_, index) => FIRST_MS + EVERY_MS * index)
const LAST_MS = BIRTHS[DRIVE_SMOKE_COUNT - 1]! + LIFE_MS

/** Lệch nhỏ riêng của từng bụm (−1 → 1): các bụm không chồng khít lên nhau. */
const wobble = (seed: number) => Math.sin(seed * 12.9898) * 0.5 + Math.sin(seed * 78.233) * 0.5

/** Một lần rời chỗ: mốc xe lăn bánh và quãng đường (mét) xe đã đi lúc từng bụm sinh ra. */
type Departure = { readonly at: number; readonly travels: readonly number[] }

export type DriveSmoke = {
  active: (ms: number) => boolean
  write: (out: SmokeFrame, index: number, ms: number, travelM: number) => boolean
}

/**
 * Khói ống xả của "Chạy giả định": hàm thuần của thời gian kịch bản nên nhảy điểm hay dừng giữa chừng vẫn đúng. Khói ở lại trên đường —
 * xe đi bao nhiêu mét thì bụm lùi về đuôi xe bấy nhiêu. `side`: 1 khi ống xả ở nửa trái xe (z lớn), −1 khi ở nửa phải.
 */
export function createDriveSmoke(timeline: DriveTimeline, [x, y, z]: readonly [number, number, number], side: 1 | -1): DriveSmoke {
  const departures: readonly Departure[] = timeline.spans.filter((span) => span.phase === 'depart')
    .map(({ from }) => ({ at: from, travels: BIRTHS.map((birth) => driveMotion(timeline, from + birth).travelM) }))
  const departureAt = (ms: number) => departures.find(({ at }) => ms >= at + FIRST_MS && ms < at + LAST_MS)

  return {
    active: (ms) => departureAt(ms) !== undefined,
    write: (out, index, ms, travelM) => {
      const departure = departureAt(ms)
      if (!departure) return false
      const age = ms - departure.at - BIRTHS[index]!
      if (age < 0 || age >= LIFE_MS) return false
      const seconds = age / 1000
      out.x = x + travelM - departure.travels[index]! + 0.25 * seconds + 0.06 * wobble(index + 1)
      out.y = y + 1.1 * (1 - Math.exp(-1.1 * seconds)) + 0.05 * wobble(index + 7)
      out.z = z + side * 0.8 * (1 - Math.exp(-1.8 * seconds)) + 0.06 * wobble(index + 13)
      out.size = (1.2 - 0.03 * index) * (0.25 + 0.75 * (1 - Math.exp(-1.8 * seconds)))
      out.alpha = 0.48 * Math.min(1, (age + 10) / 150) * (1 - age / LIFE_MS) ** 1.3
      return true
    },
  }
}
