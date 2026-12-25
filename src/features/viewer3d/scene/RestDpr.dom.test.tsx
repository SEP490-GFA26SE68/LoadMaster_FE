import { render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** R3F giả: một khung là `useFrame` rồi `addAfterEffect`; khung nào ở đây cũng là khung lẻ, không xin khung kế. */
const r3f = vi.hoisted(() => {
  const setDpr = vi.fn()
  return {
    frame: null as null | ((state: unknown) => void),
    after: null as null | (() => void),
    changed: null as null | ((state: unknown) => void),
    setDpr,
    state: { internal: { frames: 0, priority: 0 }, viewport: { dpr: 0.5 }, size: { width: 1366, height: 768 }, setDpr },
  }
})
vi.mock('@react-three/fiber', () => ({
  useStore: () => ({
    getState: () => r3f.state,
    subscribe: (listener: (state: unknown) => void) => { r3f.changed = listener; return () => { r3f.changed = null } },
  }),
  useFrame: (callback: (state: unknown) => void) => { r3f.frame = callback },
  addAfterEffect: (callback: () => void) => { r3f.after = callback; return () => { r3f.after = null } },
}))

const { RestDpr } = await import('./RestDpr')
const { IDLE_AFTER_MS } = await import('./perf-idle')

function draw() {
  r3f.frame?.(r3f.state)
  r3f.after?.()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.stubGlobal('devicePixelRatio', 2)
  r3f.setDpr.mockReset()
  r3f.state.internal.priority = 0
  r3f.state.viewport.dpr = 0.5
  r3f.state.size = { width: 1366, height: 768 }
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('waiting for shaders is not rest: the sharp frame comes only after a drawn one', () => {
  render(<RestDpr range={[0.5, 0.5]} maxPixels={600_000} />)
  r3f.state.internal.priority = 1
  draw()
  vi.advanceTimersByTime(IDLE_AFTER_MS * 4)
  expect(r3f.setDpr).not.toHaveBeenCalled()

  r3f.state.internal.priority = 0
  draw()
  vi.advanceTimersByTime(IDLE_AFTER_MS)
  expect(r3f.setDpr).toHaveBeenCalledExactlyOnceWith(1.5)
})

test('a frame above the pixel cap is scaled down before its first draw, and follows the size of the frame', () => {
  vi.stubGlobal('devicePixelRatio', 1)
  // `setDpr` thật đổi store rồi báo người nghe ngay trong cùng lượt
  r3f.setDpr.mockImplementation((dpr: number) => { r3f.state.viewport.dpr = dpr; r3f.changed?.(r3f.state) })
  r3f.state.viewport.dpr = 1
  r3f.state.size = { width: 3840, height: 2160 }
  render(<RestDpr range={[1, 1.5]} maxPixels={2_500_000} />)
  expect(r3f.setDpr).toHaveBeenCalledTimes(1)
  expect(r3f.state.viewport.dpr).toBeCloseTo(0.549, 3)

  // Canvas `configure` kéo DPR về khoảng của tier giữa lúc chuyển động: trần được đặt lại ngay
  r3f.state.viewport.dpr = 1
  r3f.changed?.(r3f.state)
  expect(r3f.state.viewport.dpr).toBeCloseTo(0.549, 3)

  r3f.state.size = { width: 1366, height: 768 }
  r3f.changed?.(r3f.state)
  expect(r3f.state.viewport.dpr).toBe(1)
})
