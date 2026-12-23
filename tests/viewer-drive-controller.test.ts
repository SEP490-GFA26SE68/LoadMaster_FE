import { describe, expect, test, vi } from 'vitest'
import { createDriveController, DRIVE_TICK_CAP_MS, UNLOAD_EMIT_MS } from '@/features/viewer3d/drive/drive-controller'
import { driveStills, driveTimeline } from '@/features/viewer3d/drive/drive-timeline'

const stops = [
  { packages: 40, moved: 0 },
  { packages: 3, moved: 1 },
]
const timeline = driveTimeline(stops)
const make = (still = false) => createDriveController({ timeline, packagesAt: (index) => stops[index]!.packages, still })
const spanOf = (phase: string, stopIndex: number) => timeline.spans.find((span) => span.phase === phase && span.stopIndex === stopIndex)!
/** Chạy từng khung 16 ms tới mốc `ms` của kịch bản (hoặc tới khi đồng hồ đứng). */
function runTo(drive: ReturnType<typeof make>, ms: number) {
  for (let guard = 0; drive.time() < ms && guard < 100_000; guard++) {
    const before = drive.time()
    drive.tick(16)
    if (drive.time() === before) return
  }
}
const started = (still = false) => {
  const drive = make(still)
  drive.ready(); drive.factsReady()
  return drive
}

describe('đồng hồ chạy giả định', () => {
  test('xe chỉ lăn bánh khi shader đã dịch và chặng 1 đã có số', () => {
    const drive = make()
    drive.tick(16)
    expect(drive.getSnapshot()).toEqual({ status: 'preparing', phase: 'shut', stopIndex: 0, unloaded: 0 })
    drive.ready()
    drive.tick(16)
    expect([drive.time(), drive.getSnapshot().status]).toEqual([0, 'preparing'])
    drive.factsReady()
    expect(drive.getSnapshot().status).toBe('running')
    drive.tick(16)
    expect(drive.time()).toBe(16)
  })

  test('lệnh của người xem luôn báo cho khung 3D vẽ lại, kể cả khi không có gì mới để đọc trên màn', () => {
    const drive = started()
    const { from, to } = spanOf('cruise', 0)
    drive.seek(from + 1)
    drive.pause()
    const before = drive.getSnapshot()
    const seen = vi.fn()
    drive.subscribe(seen)
    drive.seek((from + to) / 2)
    expect(seen).toHaveBeenCalledTimes(1)
    expect(drive.getSnapshot()).toBe(before)
  })

  test('máy giật một khung dài thì xe không nhảy cóc: một nhịp tiến tối đa chừng ấy thời gian thật, nhân với tốc độ', () => {
    const drive = started()
    drive.tick(5000)
    expect(drive.time()).toBe(DRIVE_TICK_CAP_MS)
    drive.setSpeed(4)
    drive.tick(10)
    expect(drive.time()).toBe(DRIVE_TICK_CAP_MS + 40)
    drive.tick(5000)
    expect(drive.time()).toBe(DRIVE_TICK_CAP_MS * 5 + 40)
  })

  test('dừng, giữ lại vì ẩn tab hay mở hộp thoại, rồi chạy tiếp từ đúng chỗ đó', () => {
    const drive = started()
    drive.tick(16)
    drive.pause()
    drive.tick(16)
    expect([drive.time(), drive.getSnapshot().status]).toEqual([16, 'paused'])
    drive.play()
    drive.hold('hidden'); drive.hold('dialog')
    drive.release('hidden')
    drive.tick(16)
    expect([drive.time(), drive.getSnapshot().status]).toEqual([16, 'held'])
    drive.release('dialog')
    drive.tick(16)
    expect([drive.time(), drive.getSnapshot().status]).toEqual([32, 'running'])
    drive.toggle()
    expect(drive.getSnapshot().status).toBe('paused')
  })

  test('ảnh chụp giữ nguyên tham chiếu và không báo ai khi chỉ có thời gian trôi', () => {
    const drive = started()
    const heard = vi.fn()
    const stop = drive.subscribe(heard)
    const first = drive.getSnapshot()
    for (let i = 0; i < 20; i++) drive.tick(16)
    expect(drive.getSnapshot()).toBe(first)
    expect(heard).not.toHaveBeenCalled()
    runTo(drive, spanOf('depart', 0).from + 1)
    expect(heard).toHaveBeenCalledTimes(1)
    expect(drive.getSnapshot()).toMatchObject({ phase: 'depart', stopIndex: 0 })
    stop()
    runTo(drive, spanOf('cruise', 0).from + 1)
    expect(heard).toHaveBeenCalledTimes(1)
  })

  test.each([1, 2, 4] as const)('ở tốc độ ×%i danh sách kiện đổi không dày hơn một lần mỗi 120 ms thật, và không thiếu kiện nào', (speed) => {
    const drive = started()
    drive.setSpeed(speed)
    drive.seek(spanOf('open', 0).from)
    let real = 0, last = 0
    const gaps: number[] = [], counts: number[] = []
    let known = drive.getSnapshot()
    while (drive.getSnapshot().stopIndex === 0 && real < 60_000) {
      real += 16
      drive.tick(16)
      const next = drive.getSnapshot()
      if (next.unloaded !== known.unloaded && next.stopIndex === 0) {
        if (next.phase === 'unload' && known.phase === 'unload' && known.unloaded > 0) gaps.push(real - last)
        last = real
        counts.push(next.unloaded)
      }
      known = next
    }
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(UNLOAD_EMIT_MS - 16)
    expect(counts).toEqual([...counts].sort((a, b) => a - b))
    expect(counts.at(-1)).toBe(40)
  })

  test('Điểm kế đi tới đầu chặng sau; Điểm trước về đầu chặng này, bấm ngay lần nữa thì về chặng trước', () => {
    const drive = started()
    runTo(drive, 3000)
    drive.next()
    expect([drive.time(), drive.getSnapshot().stopIndex]).toEqual([spanOf('shut', 1).from, 1])
    runTo(drive, spanOf('cruise', 1).from + 10)
    drive.previous()
    expect(drive.time()).toBe(spanOf('shut', 1).from)
    drive.previous()
    expect(drive.time()).toBe(0)
    drive.previous()
    expect(drive.time()).toBe(0)
    drive.next(); drive.next()
    expect(drive.getSnapshot()).toEqual({ status: 'finished', phase: 'finish', stopIndex: 1, unloaded: 3 })
    drive.next()
    expect(drive.getSnapshot().status).toBe('finished')
  })

  test('hết chuyến: chạy tiếp là chạy lại từ đầu, Điểm trước là xem lại chặng cuối', () => {
    const drive = started()
    drive.seek(timeline.durationMs)
    expect(drive.getSnapshot().status).toBe('finished')
    drive.toggle()
    expect([drive.time(), drive.getSnapshot().status]).toEqual([0, 'running'])
    drive.seek(timeline.durationMs)
    drive.previous()
    expect([drive.time(), drive.getSnapshot().status]).toEqual([spanOf('shut', 1).from, 'running'])
  })

  test('nhảy khi đang dừng thì vẫn dừng', () => {
    const drive = started()
    drive.pause()
    drive.next()
    expect(drive.getSnapshot()).toMatchObject({ status: 'paused', stopIndex: 1 })
    drive.restart()
    expect(drive.getSnapshot()).toMatchObject({ status: 'paused', stopIndex: 0, phase: 'shut' })
  })
})

describe('giảm chuyển động', () => {
  const stills = driveStills(timeline)

  test('không bao giờ tự chạy: từng cảnh đứng yên, sang cảnh kế bằng Điểm kế', () => {
    const drive = started(true)
    drive.tick(16); drive.play(); drive.tick(16)
    expect([drive.time(), drive.getSnapshot()]).toEqual([stills[0], { status: 'paused', phase: 'straight', stopIndex: 0, unloaded: 0 }])
    drive.next()
    expect([drive.time(), drive.getSnapshot()]).toEqual([stills[1], { status: 'paused', phase: 'settle', stopIndex: 0, unloaded: 40 }])
    drive.toggle()
    expect(drive.time()).toBe(stills[2])
    drive.previous()
    expect(drive.time()).toBe(stills[1])
    drive.restart()
    expect(drive.time()).toBe(stills[0])
  })

  test('cảnh cuối là hết chuyến, bấm tiếp thì về cảnh đầu', () => {
    const drive = started(true)
    for (let i = 0; i < 10; i++) drive.next()
    expect([drive.time(), drive.getSnapshot().status]).toEqual([timeline.durationMs, 'finished'])
    drive.toggle()
    expect(drive.time()).toBe(stills[0])
  })
})
