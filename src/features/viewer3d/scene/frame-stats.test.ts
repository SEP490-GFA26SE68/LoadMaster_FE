import { describe, expect, test } from 'vitest'
import { frameStats, LONG_FRAME_MS, P95_MIN_FRAMES } from './frame-stats'

const times = (count: number, ms: number) => Array.from({ length: count }, () => ms)

describe('frameStats', () => {
  test('nothing to measure', () => {
    expect(frameStats([])).toEqual({ frameTimeMs: null, p95Ms: null, longFrames: 0 })
  })

  test('mean, p95 and long frames of one 500 ms sample at 60 fps', () => {
    // 27 khung 16 ms, 3 khung 60 ms: 95 % số khung nhanh hơn khung thứ 29 trong 30 khung xếp tăng dần
    const stats = frameStats([...times(27, 16), ...times(3, 60)])
    expect(stats.frameTimeMs).toBeCloseTo(20.4, 6)
    expect(stats.p95Ms).toBe(60)
    expect(stats.longFrames).toBe(3)
  })

  test('one stall in a sample is not its p95', () => {
    expect(frameStats([...times(29, 16), 150])).toMatchObject({ p95Ms: 16, longFrames: 1 })
  })

  test('a sample too short for a p95 has none: it would be its longest frame', () => {
    expect(P95_MIN_FRAMES).toBe(20)
    expect(frameStats([...times(18, 16), 60]).p95Ms).toBeNull()
    expect(frameStats([...times(19, 16), 60]).p95Ms).toBe(16)
  })

  test('order does not matter and the input is left alone', () => {
    const input = [60, ...times(28, 16), 60]
    const copy = [...input]
    expect(frameStats(input).p95Ms).toBe(60)
    expect(input).toEqual(copy)
  })

  test('a frame of exactly 50 ms is not a long frame', () => {
    expect(LONG_FRAME_MS).toBe(50)
    expect(frameStats([50, 50.1]).longFrames).toBe(1)
  })
})
