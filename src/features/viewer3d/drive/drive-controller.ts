import { createStoryClock } from '../story/story-clock'
import { driveStills, spanAt, unloadedBeats } from './drive-timeline'
import type { DriveControls, DriveRunState, DriveSnapshot, DriveSpeed, DriveTimeline } from './drive-types'

/** Một khung tiến tối đa chừng này ms thật: máy giật thì xe đứng thêm một nhịp chứ không nhảy cóc. */
export const DRIVE_TICK_CAP_MS = 100
/** Danh sách kiện trên xe đổi không dày hơn chừng này ms thật, ở mọi tốc độ: mỗi lần đổi là một lượt React và ghi lại ma trận kiện. */
export const UNLOAD_EMIT_MS = 120
/** Vào chặng chưa quá chừng này ms (theo tốc độ hình) thì "Điểm trước" là chặng trước, không phải đầu chặng này. */
const RECENT_MS = 1000

export type DriveControllerOptions = {
  timeline: DriveTimeline
  /** Số kiện dỡ ở điểm `stopIndex`. */
  packagesAt(stopIndex: number): number
  still: boolean
}

/** Bộ điều khiển của "Chạy giả định", thuần: thời gian chỉ tiến khi cảnh gọi `tick`, React chỉ nghe `subscribe`. */
export function createDriveController({ timeline, packagesAt, still }: DriveControllerOptions): DriveControls {
  const clock = createStoryClock(timeline.durationMs, DRIVE_TICK_CAP_MS * 4)
  const stills = driveStills(timeline)
  const listeners = new Set<() => void>()
  let sceneReady = false, legReady = false
  let speed: DriveSpeed = 1
  let sinceEmit = 0
  let snapshot: DriveSnapshot

  const status = (): DriveRunState => {
    if (!sceneReady || !legReady) return 'preparing'
    const state = clock.status()
    if (state === 'ended') return 'finished'
    if (state === 'paused' || still) return 'paused'
    return state === 'held' ? 'held' : 'running'
  }
  const read = (): DriveSnapshot => {
    const ms = clock.time()
    const span = spanAt(timeline, ms)
    return {
      status: status(), phase: span.phase, stopIndex: span.stopIndex,
      unloaded: unloadedBeats(span, ms, packagesAt(span.stopIndex)),
    }
  }
  const sameMoment = (a: DriveSnapshot, b: DriveSnapshot) =>
    a.status === b.status && a.phase === b.phase && a.stopIndex === b.stopIndex
  /** `paced`: đang chạy thường, số kiện đã dỡ đổi dày quá thì chờ gộp với nhịp sau. */
  const refresh = (paced: boolean) => {
    const next = read()
    const same = sameMoment(next, snapshot)
    if (same && next.unloaded === snapshot.unloaded) return false
    if (paced && same && snapshot.unloaded > 0 && sinceEmit < UNLOAD_EMIT_MS) return false
    snapshot = next
    sinceEmit = 0
    return true
  }
  const announce = () => { for (const listener of listeners) listener() }
  /** Lệnh của người xem: luôn báo — tua trong cùng một quãng không đổi gì để đọc nhưng khung 3D vẫn phải vẽ lại. */
  const change = (act: () => void) => { act(); refresh(false); announce() }

  const startOfLeg = (stopIndex: number) => timeline.spans.find((span) => span.stopIndex === stopIndex)?.from ?? 0
  const legAt = (ms: number) => spanAt(timeline, ms).stopIndex
  const lastStop = timeline.spans.at(-1)?.stopIndex ?? 0

  clock.start()
  if (still) clock.seek(stills[0] ?? 0)
  snapshot = read()

  const controls: DriveControls = {
    timeline, still,
    time: clock.time,
    tick(deltaMs) {
      if (still || status() !== 'running' || !(deltaMs > 0)) return
      const real = Math.min(DRIVE_TICK_CAP_MS, deltaMs)
      sinceEmit += real
      clock.tick(real * speed)
      if (refresh(true)) announce()
    },
    ready: () => change(() => { sceneReady = true }),
    factsReady: () => change(() => { legReady = true }),
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    play: () => change(() => clock.release('user')),
    pause: () => change(() => clock.hold('user')),
    toggle() {
      if (clock.status() === 'ended') return change(() => { clock.release('user'); controls.restart() })
      if (still) return controls.next()
      if (clock.status() === 'paused') controls.play()
      else controls.pause()
    },
    hold: (reason) => change(() => clock.hold(reason)),
    release: (reason) => change(() => clock.release(reason)),
    speed: () => speed,
    setSpeed(next) { speed = next },
    seek: (ms) => change(() => clock.seek(ms)),
    next() {
      const now = clock.time()
      const stop = legAt(now) + 1
      controls.seek(still ? stills.find((mark) => mark > now) ?? timeline.durationMs : stop > lastStop ? timeline.durationMs : startOfLeg(stop))
    },
    previous() {
      const now = clock.time()
      if (still) return controls.seek(stills.findLast((mark) => mark < now) ?? stills[0] ?? 0)
      const start = startOfLeg(legAt(now))
      const recent = now - start < RECENT_MS * speed && legAt(now) > 0
      controls.seek(recent ? startOfLeg(legAt(now) - 1) : start)
    },
    restart: () => controls.seek(still ? stills[0] ?? 0 : 0),
  }
  return controls
}
