import { describe, expect, test } from 'vitest'
import { approvedDoor, stopGlow, STOP_PULSE_MS } from '@/features/viewer3d/scene-cue'

describe('the glow of a finished stop', () => {
  test('rises and falls once within 480 ms and leaves nothing behind', () => {
    expect(STOP_PULSE_MS).toBe(480)
    expect(stopGlow(0)).toBe(0)
    expect(stopGlow(240)).toBeCloseTo(1)
    expect(stopGlow(120)).toBeCloseTo(stopGlow(360))
    expect(stopGlow(480)).toBe(0)
    expect(stopGlow(5000)).toBe(0)
  })
})

describe('the doors after approval', () => {
  test('close in 800 ms, stay shut for 1,200 ms, then open again', () => {
    expect(approvedDoor(0)).toBe(1)
    expect(approvedDoor(400)).toBeCloseTo(0.5)
    expect(approvedDoor(800)).toBe(0)
    expect(approvedDoor(1999)).toBe(0)
    expect(approvedDoor(2400)).toBeCloseTo(0.5)
    expect(approvedDoor(2799)).toBeGreaterThan(0.99)
  })

  test('give the doors back once they stand open again', () => {
    expect(approvedDoor(2800)).toBeNull()
    expect(approvedDoor(60_000)).toBeNull()
  })
})
