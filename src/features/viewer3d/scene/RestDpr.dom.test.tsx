import { render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** R3F giả: một khung là `useFrame` rồi `addAfterEffect`; khung nào ở đây cũng là khung lẻ, không xin khung kế. */
const r3f = vi.hoisted(() => {
  const setDpr = vi.fn()
  return {
    frame: null as null | ((state: unknown) => void),
    after: null as null | (() => void),
    setDpr,
    state: { internal: { frames: 0, priority: 0 }, viewport: { dpr: 0.5 }, setDpr },
  }
})
vi.mock('@react-three/fiber', () => ({
  useStore: () => ({ getState: () => r3f.state, subscribe: () => () => {} }),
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
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('waiting for shaders is not rest: the sharp frame comes only after a drawn one', () => {
  render(<RestDpr range={[0.5, 0.5]} />)
  r3f.state.internal.priority = 1
  draw()
  vi.advanceTimersByTime(IDLE_AFTER_MS * 4)
  expect(r3f.setDpr).not.toHaveBeenCalled()

  r3f.state.internal.priority = 0
  draw()
  vi.advanceTimersByTime(IDLE_AFTER_MS)
  expect(r3f.setDpr).toHaveBeenCalledExactlyOnceWith(1.5)
})
