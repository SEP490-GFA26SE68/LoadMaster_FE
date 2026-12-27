import type { DrivePhase, DriveSpan, DriveTimeline } from './drive-types'
import { clamp01, smoothstep } from '../scene/easing'

/**
 * Kịch bản "Chạy giả định" (thuần, không đồng hồ, không React): một phép tính từ mốc giờ ra tư thế, nên tua tới đâu cũng đúng tư thế của
 * phát tới đó. Tốc độ, độ chúi, độ nghiêng chỉ để minh hoạ — không số nào ở đây lên màn.
 */

/** Đoạn đường của một chặng; nhiều điểm giao thì rút ngắn cùng tỷ lệ để cả chuyến không quá dài. */
const ROAD: readonly (readonly [DrivePhase, number])[] = [['cruise', 1800], ['corner', 2000], ['straight', 600], ['brake', 1400]]
const START = { shut: 900, depart: 1600 }
const BETWEEN = { shut: 700, depart: 600 }
const OPEN_MS = 900
const SETTLE_MS = 1000
const UNLOAD_BASE_MS = 600
const UNLOAD_BEAT_MS = 130
const UNLOAD_MAX_MS = 3600
/** Kiện chắn: dời ra trước khi dỡ, đặt lại sau khi dỡ. */
const BLOCKER_MS = 450
/** Cuối đoạn dỡ chừa lại cho kiện cuối bay hết đường ra. */
export const UNLOAD_FLIGHT_MS = 450
/** Điểm nhiều kiện thì mỗi nhịp vài kiện: danh sách kiện đổi nhiều nhất chừng này lần một điểm. */
export const MAX_UNLOAD_BEATS = 24

const beatsOf = (packages: number) => Math.min(MAX_UNLOAD_BEATS, packages)

export function driveTimeline(stops: readonly { packages: number; moved: number }[]): DriveTimeline {
  const scale = Math.min(1, Math.max(0.6, 4 / stops.length))
  const spans: DriveSpan[] = []
  let clock = 0
  const add = (phase: DrivePhase, stopIndex: number, lengthMs: number) => {
    spans.push({ phase, stopIndex, from: clock, to: clock + lengthMs })
    clock += lengthMs
  }
  stops.forEach(({ packages, moved }, stopIndex) => {
    const leave = stopIndex === 0 ? START : BETWEEN
    add('shut', stopIndex, leave.shut)
    add('depart', stopIndex, leave.depart)
    for (const [phase, lengthMs] of ROAD) add(phase, stopIndex, lengthMs * scale)
    add('open', stopIndex, OPEN_MS)
    const blockers = moved > 0 ? 2 * BLOCKER_MS : 0
    const unload = Math.min(UNLOAD_MAX_MS, UNLOAD_BASE_MS + UNLOAD_BEAT_MS * beatsOf(packages) + blockers)
    if (blockers > 0) add('clear', stopIndex, BLOCKER_MS)
    add('unload', stopIndex, unload - blockers)
    if (blockers > 0) add('restore', stopIndex, BLOCKER_MS)
    add('settle', stopIndex, SETTLE_MS)
  })
  add('finish', Math.max(0, stops.length - 1), 0)
  return { spans, durationMs: clock }
}

const indexAt = ({ spans }: DriveTimeline, ms: number) => {
  let index = 0
  while (index < spans.length - 1 && ms >= spans[index]!.to) index += 1
  return index
}

/** Đoạn chứa mốc `ms`; mốc nối thuộc đoạn sau, quá hai đầu thì kẹp lại. */
export const spanAt = (timeline: DriveTimeline, ms: number): DriveSpan => timeline.spans[indexAt(timeline, ms)]!

/** Nhịp dỡ của một điểm: nhịp thứ `beat` (từ 0) bắt đầu lúc nào, và tới hết nhịp đó đã ra bao nhiêu kiện. */
export function unloadBeats({ from, to }: DriveSpan, packages: number) {
  const beats = beatsOf(packages)
  const gapMs = beats === 0 ? 0 : (to - from - UNLOAD_FLIGHT_MS) / beats
  return {
    beats,
    startOf: (beat: number) => from + beat * gapMs,
    countAfter: (beat: number) => Math.round(((beat + 1) / beats) * packages),
    beatAt: (ms: number) => Math.min(beats - 1, Math.floor((ms - from) / gapMs)),
  }
}

const UNLOADED: readonly DrivePhase[] = ['restore', 'settle', 'finish']

/** Số kiện của điểm đang tới / đang dỡ đã ra khỏi xe ở mốc `ms` (`span` là đoạn chứa mốc đó). */
export function unloadedBeats(span: DriveSpan, ms: number, packages: number): number {
  if (UNLOADED.includes(span.phase)) return packages
  if (span.phase !== 'unload' || packages === 0) return 0
  const { beatAt, countAfter } = unloadBeats(span, packages)
  return countAfter(beatAt(ms))
}

/** Tốc độ đầu và cuối đoạn (mét mỗi giây kịch bản), đổi đều trong đoạn. Bánh có tám lỗ vành: nhanh hơn nữa thì mắt thấy bánh quay ngược. */
const SPEED: Partial<Record<DrivePhase, readonly [number, number]>> = {
  depart: [0, 3.2], cruise: [3.2, 7.5], corner: [7.5, 5.6], straight: [5.6, 6.4], brake: [6.4, 0],
}

/** Quãng đường đi được sau `share` của đoạn: tích phân của tốc độ đổi đều. */
function distance({ phase, from, to }: DriveSpan, share: number): number {
  const speed = SPEED[phase]
  if (!speed) return 0
  const seconds = ((to - from) / 1000) * share
  return (speed[0] + ((speed[1] - speed[0]) * share) / 2) * seconds
}

/** Quãng đường ở đầu mỗi đoạn, cộng dồn một lần cho mỗi kịch bản. */
const startsOf = new WeakMap<DriveTimeline, readonly number[]>()
function travelStarts(timeline: DriveTimeline): readonly number[] {
  const known = startsOf.get(timeline)
  if (known) return known
  let travel = 0
  const starts = timeline.spans.map((span) => { const start = travel; travel += distance(span, 1); return start })
  startsOf.set(timeline, starts)
  return starts
}

/** Quãng đường (mét) xe đã đi khi dừng ở điểm `stopIndex` — chỗ dựng mốc của điểm trên đường. */
export function stopTravel(timeline: DriveTimeline, stopIndex: number): number {
  const index = timeline.spans.findIndex((span) => span.phase === 'open' && span.stopIndex === stopIndex)
  return index < 0 ? 0 : travelStarts(timeline)[index]!
}

export type DriveMotion = {
  travelM: number
  /** Độ cong của đường, 1/mét; dương là đường phía trước rẽ sang trái xe (z tăng). */
  bend: number
  /** Quay quanh trục z, radian; dương là chúi đầu (đầu xe ở phía x âm). */
  pitch: number
  /** Quay quanh trục x, radian; dương là nóc ngả sang trái xe. */
  roll: number
  /** Nhún theo mặt đường, mét. */
  bounce: number
  /** Độ mở cửa sau, 0 → 1. */
  doorOpen: number
  brakeLight: boolean
  /** Tình huống đang xét kiện dễ đổ / dễ trượt; `null` khi không xét. */
  cargoSituation: 'BRAKING' | 'CORNERING' | null
}

const BEND_MAX = 1 / 38
const ROLL_MAX = 0.036
const PITCH_BRAKE = 0.02
const PITCH_DEPART = 0.01
const BOUNCE_M = 0.009
/** Đèn phanh sáng từ lúc phanh tới khi xe lăn bánh lại. */
const BRAKE_LIT: readonly DrivePhase[] = ['brake', 'open', 'clear', 'unload', 'restore', 'settle', 'shut', 'finish']

const ease = (u: number) => smoothstep(clamp01(u))
/** Vào cua và ra cua êm: 0 → 1 trong 30 % đầu, 1 → 0 trong 30 % cuối. */
const through = (share: number) => ease(share / 0.3) * ease((1 - share) / 0.3)

function pitchOf(phase: DrivePhase, share: number): number {
  if (phase === 'depart') return -PITCH_DEPART * Math.sin(Math.PI * share) ** 2
  if (phase === 'brake') return PITCH_BRAKE * ease(share / 0.25)
  // Xe đứng hẳn thì thân bật lại rồi tắt dần, trong lúc cửa bắt đầu mở
  if (phase === 'open') return PITCH_BRAKE * Math.cos(2.4 * Math.PI * share) * (1 - share) ** 3
  return 0
}

const doorOf = (phase: DrivePhase, share: number) =>
  phase === 'shut' ? 1 - share : phase === 'open' ? share : SPEED[phase] ? 0 : 1

export function driveMotion(timeline: DriveTimeline, ms: number): DriveMotion {
  const index = indexAt(timeline, ms)
  const span = timeline.spans[index]!
  const { phase, from, to } = span
  const share = to > from ? clamp01((ms - from) / (to - from)) : 1
  const travelM = travelStarts(timeline)[index]! + distance(span, share)
  const speed = SPEED[phase]
  const pace = speed ? Math.min(1, (speed[0] + (speed[1] - speed[0]) * share) / 4) : 0
  const turn = phase === 'corner' ? through(share) * (span.stopIndex % 2 === 0 ? 1 : -1) : 0
  return {
    travelM,
    bend: BEND_MAX * turn,
    pitch: pitchOf(phase, share),
    roll: turn === 0 ? 0 : -ROLL_MAX * turn,
    bounce: BOUNCE_M * pace * (Math.sin(travelM * 2.03) + 0.5 * Math.sin(travelM * 3.7 + 1)),
    doorOpen: doorOf(phase, share),
    brakeLight: BRAKE_LIT.includes(phase),
    cargoSituation: phase === 'brake' ? 'BRAKING' : phase === 'corner' ? 'CORNERING' : null,
  }
}

/** Các mốc đứng yên khi người xem chọn giảm chuyển động: mỗi điểm một cảnh "đang tới" và một cảnh "đã dỡ", rồi cảnh cuối. */
export function driveStills(timeline: DriveTimeline): readonly number[] {
  return timeline.spans.flatMap((span) =>
    span.phase === 'straight' ? [(span.from + span.to) / 2] : span.phase === 'settle' ? [span.to - 1] : span.phase === 'finish' ? [span.to] : [])
}
