import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { GPU_QUICK_ROUNDS, whenGpuSettled } from './gpu-settled'

beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }))
afterEach(() => vi.useRealTimers())

/** Card giả: mỗi mốc chờ xong sau số mili giây cho sẵn (hết danh sách thì xong ngay). */
function fakeCard(busyMs: number[]) {
  const open = new Set<object>()
  let lost = false
  let asked = 0
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, SIGNALED: 3,
    flush: vi.fn(),
    isContextLost: () => lost,
    fenceSync: () => {
      const sync = { doneAt: performance.now() + (busyMs[asked++] ?? 0) }
      open.add(sync)
      return sync
    },
    getSyncParameter: (sync: { doneAt: number }) => (performance.now() >= sync.doneAt ? 3 : 4),
    deleteSync: (sync: object) => void open.delete(sync),
  }
  return { gl: gl as unknown as WebGL2RenderingContext, open, asked: () => asked, lose: () => { lost = true } }
}

test('a free card is reported after a few milliseconds', () => {
  const card = fakeCard([])
  const settled = vi.fn()
  whenGpuSettled(card.gl, () => true, settled)
  expect(settled, 'never inside the call itself').not.toHaveBeenCalled()
  vi.advanceTimersByTime(30)
  expect(settled).toHaveBeenCalledTimes(1)
  expect(card.asked()).toBe(GPU_QUICK_ROUNDS)
  expect(card.open.size, 'every fence is given back').toBe(0)
  expect(vi.getTimerCount()).toBe(0)
})

test('a card busy in two bursts is waited for through both', () => {
  // trả lời nhanh một lần, rồi bận 110 ms, rồi 130 ms — đúng nhịp đo được lúc mở app lần đầu
  const card = fakeCard([0, 110, 130])
  const settled = vi.fn()
  whenGpuSettled(card.gl, () => true, settled)
  vi.advanceTimersByTime(240)
  expect(settled).not.toHaveBeenCalled()
  vi.advanceTimersByTime(60)
  expect(settled).toHaveBeenCalledTimes(1)
})

test('leaving the screen stops the questions and reports nothing', () => {
  const card = fakeCard([10_000])
  const settled = vi.fn()
  let alive = true
  whenGpuSettled(card.gl, () => alive, settled)
  vi.advanceTimersByTime(40)
  alive = false
  vi.advanceTimersByTime(10)
  expect(settled).not.toHaveBeenCalled()
  expect(card.open.size).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
})

test('a lost context never keeps the caller waiting', () => {
  const card = fakeCard([10_000])
  const settled = vi.fn()
  whenGpuSettled(card.gl, () => true, settled)
  card.lose()
  vi.advanceTimersByTime(20)
  expect(settled).toHaveBeenCalledTimes(1)
})
