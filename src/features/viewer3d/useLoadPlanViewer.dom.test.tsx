import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { playbackDelayMs, playbackEntryMs } from './operations/handling-schedule'
import { benchmarkScene } from '@/test/scene'
import type { ViewerSceneModel } from './scene-input'
import { useLoadPlanViewer } from './useLoadPlanViewer'

const withLength = (model: ViewerSceneModel, innerLengthCm: number): ViewerSceneModel => ({ ...model, vehicle: { ...model.vehicle, innerLengthCm } })

test('lát cắt về trọn lòng thùng khi đổi xe giữa phiên; cùng xe thì giữ lát cắt người dùng đặt', () => {
  const model = benchmarkScene(132)
  const full = model.vehicle.innerLengthCm
  const { result, rerender } = renderHook(({ scene }) => useLoadPlanViewer(scene), { initialProps: { scene: model } })
  expect(result.current.sliceCm).toBe(full)
  act(() => result.current.setSliceCm(200))
  expect(result.current.sliceCm).toBe(200)
  rerender({ scene: { ...model } })
  expect(result.current.sliceCm).toBe(200)
  rerender({ scene: withLength(model, 420) })
  expect(result.current.sliceCm).toBe(420)
  act(() => result.current.setSliceCm(150))
  expect(result.current.sliceCm).toBe(150)
})

test('mở phiên thấy trọn phương án và đứng yên; khung hình đầu tiên không làm nó phát', () => {
  vi.useFakeTimers()
  try {
    const model = benchmarkScene(132)
    const { result } = renderHook(() => useLoadPlanViewer(model, { initialSelectedId: model.placements[5]?.id }))
    expect(result.current.totalSteps).toBe(132)
    expect(result.current).toMatchObject({ step: 132, playing: false, awaitingScene: true, selectedId: model.placements[5]?.id })
    act(() => result.current.markSceneReady())
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(result.current).toMatchObject({ step: 132, playing: false, awaitingScene: false })
    expect(result.current.entryMs).toBeUndefined()
  } finally {
    vi.useRealTimers()
  }
})

describe('bấm Phát', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
  const LONG = 60_000

  /** Phiên vừa mở rồi bấm Phát; `delayBefore(bước)` là khoảng chờ thật trước khi sang bước đó. */
  function play() {
    const model = benchmarkScene(132)
    const { result } = renderHook(() => useLoadPlanViewer(model))
    const delayBefore = (step: number) => playbackDelayMs(result.current.timing.loading().secondsByStep.get(step), result.current.timeScale)
    act(() => result.current.togglePlaying())
    return { result, delayBefore }
  }

  test('chạy lại từ bước 1 đúng nhịp; kiện của bước do phát lại đưa tới bay vào ~0,9 khoảng chờ tới bước sau', () => {
    const { result, delayBefore } = play()
    expect(result.current).toMatchObject({ step: 1, playing: true })
    expect(result.current.entryMs).toBeUndefined()
    tick(delayBefore(2) - 1)
    expect(result.current.step).toBe(1)
    tick(1)
    expect(result.current.step).toBe(2)
    expect(result.current.entryMs).toBe(playbackEntryMs(delayBefore(3)))
    tick(delayBefore(3))
    expect(result.current.step).toBe(3)
    // Bước người dùng tự đặt giữ hình một bước 600 ms
    act(() => result.current.stepForward())
    expect(result.current.step).toBe(4)
    expect(result.current.entryMs).toBeUndefined()
  })

  test('khung 3D báo khung hình (lần đầu hay khi canvas dựng lại): nhịp đang chạy không lệch, lượt đã dừng không phát lại', () => {
    const { result, delayBefore } = play()
    const wait = delayBefore(2)
    const half = Math.floor(wait / 2)
    tick(half)
    act(() => result.current.markSceneReady())
    tick(wait - half - 1)
    expect(result.current.step).toBe(1)
    tick(1)
    expect(result.current.step).toBe(2)
    act(() => result.current.togglePlaying())
    act(() => result.current.markSceneReady())
    tick(LONG)
    expect(result.current).toMatchObject({ step: 2, playing: false })
  })

  test('đang ở giữa lượt thì phát tiếp từ bước đó', () => {
    const { result, delayBefore } = play()
    act(() => result.current.stopPlaying())
    act(() => result.current.setStep(20))
    act(() => result.current.togglePlaying())
    expect(result.current).toMatchObject({ step: 20, playing: true })
    tick(delayBefore(21))
    expect(result.current.step).toBe(21)
  })
})
