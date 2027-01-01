import { expect, test } from 'vitest'
import { createShadowThrottle } from './shadow-throttle'

/** Hỏi ở từng mốc giờ, trả các mốc được vẽ ngay. */
const drawnAt = (throttle: ReturnType<typeof createShadowThrottle>, times: number[]) =>
  times.filter((nowMs) => throttle.request(nowMs) === 'now')

test('the first request draws at once; a request inside the gap is told how long is left', () => {
  const throttle = createShadowThrottle(100)
  expect(throttle.request(1000)).toBe('now')
  expect(throttle.request(1030)).toEqual({ afterMs: 70 })
  expect(throttle.request(1099)).toEqual({ afterMs: 1 })
  expect(throttle.request(1100)).toBe('now')
  expect(throttle.request(1150)).toEqual({ afterMs: 50 })
})

test('one second of changes on every frame of a 144 Hz screen draws the shadow map 12 times, not 144', () => {
  const frames = Array.from({ length: 144 }, (_, i) => (i * 1000) / 144)
  const drawn = drawnAt(createShadowThrottle(), frames)
  expect(drawn).toHaveLength(12)
  for (let i = 1; i < drawn.length; i++) expect(drawn[i]! - drawn[i - 1]!).toBeGreaterThanOrEqual(1000 / 12)
})

test('changes that stop inside the gap leave exactly one closing draw to pay, right when the gap ends', () => {
  const throttle = createShadowThrottle(100)
  throttle.request(0)
  for (const nowMs of [10, 40, 70]) expect(throttle.request(nowMs)).toEqual({ afterMs: 100 - nowMs })
  expect(throttle.request(100)).toBe('now')
  throttle.lock()
  expect(throttle.unlock(), 'nothing is owed after the closing draw').toBe(false)
})

test('locked keeps the current shadow map and remembers the debt; unlocking says whether a draw is owed', () => {
  const throttle = createShadowThrottle(100)
  throttle.request(0)
  throttle.lock()
  expect(throttle.unlock()).toBe(false)
  throttle.lock()
  expect(throttle.request(5000)).toEqual({ afterMs: Infinity })
  expect(throttle.unlock()).toBe(true)
  expect(throttle.request(5010)).toBe('now')
})

test('a debt taken before the lock is still owed when it opens', () => {
  const throttle = createShadowThrottle(100)
  throttle.request(0)
  throttle.request(20)
  throttle.lock()
  expect(throttle.unlock()).toBe(true)
})

test('a scene that has no shadow map yet gets its first one even while locked', () => {
  const throttle = createShadowThrottle(100)
  throttle.lock()
  expect(throttle.request(0)).toBe('now')
  expect(throttle.request(500)).toEqual({ afterMs: Infinity })
})
