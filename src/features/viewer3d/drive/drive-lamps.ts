import { clamp01, smoothstep } from '../scene/easing'
import type { DrivePhase, DriveSpan } from './drive-types'

/** Chỗ của từng nhóm đèn trong mảng độ sáng; `VehicleLights` đọc theo cùng thứ tự. */
export const LAMP = { head: 0, tail: 1, brake: 2, left: 3, right: 4 } as const
export const LAMP_COUNT = 5

/** Chu kỳ nháy xi-nhan, giây thật: 1,4 lần mỗi giây, dưới mức ba lần mỗi giây của WCAG 2.3.1 ở mọi tốc độ hình. */
export const BLINK_SECONDS = 0.72
const BLINK_ON_SECONDS = 0.4
const TAIL = 0.35
const STEADY = 0.8
/** Báo rẽ trước khi vào cua. */
const SIGNAL_AHEAD_MS = 600

const PARKED: ReadonlySet<DrivePhase> = new Set(['open', 'clear', 'unload', 'restore', 'settle'])

type LampInput = {
  span: DriveSpan
  /** ms của kịch bản. */
  ms: number
  brakeLight: boolean
  /** Giờ thật: xi-nhan không được nháy nhanh lên theo tốc độ hình. */
  seconds: number
  /** Giảm chuyển động: xi-nhan sáng đều, không nháy. */
  still: boolean
}

/** Ghi độ sáng (0 → 1) của năm nhóm đèn vào `out`; gọi mỗi khung nên không tạo đối tượng nào. */
export function writeLampPowers(out: { [index: number]: number }, { span, ms, brakeLight, seconds, still }: LampInput): void {
  const { phase, stopIndex, from, to } = span
  const lit = phase === 'shut' && stopIndex === 0 ? smoothstep(clamp01((ms - from) / (to - from))) : 1
  const blink = still ? STEADY : seconds % BLINK_SECONDS < BLINK_ON_SECONDS ? 1 : 0
  const turning = phase === 'corner' || (phase === 'cruise' && to - ms <= SIGNAL_AHEAD_MS)
  const parked = PARKED.has(phase)
  const leftward = stopIndex % 2 === 0
  out[LAMP.head] = lit
  out[LAMP.tail] = TAIL * lit
  out[LAMP.brake] = brakeLight ? 1 : 0
  out[LAMP.left] = parked || (turning && leftward) ? blink : 0
  out[LAMP.right] = parked || (turning && !leftward) ? blink : 0
}
