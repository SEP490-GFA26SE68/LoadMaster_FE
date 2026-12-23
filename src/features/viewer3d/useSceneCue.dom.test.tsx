import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useSceneCue } from './useSceneCue'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

type Entry = { step: number; ms: number } | null
/** Bốn kiện: bước 2 xong điểm 2, bước 4 xong điểm 1 và cả xe. */
const COMPLETIONS = [{ step: 2, stopNumber: 2 }, { step: 4, stopNumber: 1 }]

const watch = (justApproved = false) => renderHook(({ entry }: { entry: Entry }) =>
  useSceneCue({ entry, completions: COMPLETIONS, totalSteps: 4, justApproved }), { initialProps: { entry: null as Entry } })
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

test('a stop glows once its last package has landed, not while it is still flying', () => {
  const { result, rerender } = watch()
  rerender({ entry: { step: 1, ms: 400 } })
  wait(1000)
  expect(result.current.cue).toBeNull()
  rerender({ entry: { step: 2, ms: 400 } })
  wait(399)
  expect(result.current.cue).toBeNull()
  wait(1)
  expect(result.current.cue).toEqual({ kind: 'stop-loaded', stopNumber: 2, seq: 1 })
})

test('playback going on to the next package does not cancel the glow', () => {
  const { result, rerender } = watch()
  rerender({ entry: { step: 2, ms: 400 } })
  wait(300)
  rerender({ entry: { step: 3, ms: 400 } })
  wait(100)
  expect(result.current.cue).toMatchObject({ kind: 'stop-loaded', stopNumber: 2 })
})

test('the full truck is announced after the glow of its last stop', () => {
  const { result, rerender } = watch()
  rerender({ entry: { step: 4, ms: 400 } })
  wait(400)
  expect(result.current.cue).toEqual({ kind: 'stop-loaded', stopNumber: 1, seq: 1 })
  wait(480)
  expect(result.current.cue).toEqual({ kind: 'truck-loaded', seq: 2 })
})

test('a viewer who moves the step by hand gets no cue', () => {
  const { result, rerender } = watch()
  rerender({ entry: { step: 4, ms: 400 } })
  wait(200)
  rerender({ entry: null })
  wait(5000)
  expect(result.current.cue).toBeNull()
})

test('a session opened by approving starts with the approval cue', () => {
  expect(watch(true).result.current.cue).toEqual({ kind: 'approved', seq: 1 })
})
