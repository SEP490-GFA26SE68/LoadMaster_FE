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

test('autoPlay mở phiên ở bước 1 và đang phát; kiện của bước do phát lại đưa tới bay vào ~0,9 khoảng chờ tới bước sau', () => {
  vi.useFakeTimers()
  try {
    const model = benchmarkScene(132)
    const { result } = renderHook(() => useLoadPlanViewer(model, { initialSelectedId: model.placements[0]?.id, autoPlay: true }))
    expect(result.current.step).toBe(1)
    expect(result.current.playing).toBe(true)
    expect(result.current.entryMs).toBeUndefined()
    // Khung 3D đã vẽ khung hình đầu tiên: đồng hồ phát chạy từ đây
    act(() => result.current.markSceneReady())
    const seconds = result.current.timing.loading().secondsByStep
    const wait = playbackDelayMs(seconds.get(2), result.current.timeScale)
    act(() => { vi.advanceTimersByTime(wait - 1) })
    expect(result.current.step).toBe(1)
    act(() => { vi.advanceTimersByTime(1) })
    expect(result.current.step).toBe(2)
    expect(result.current.entryMs).toBe(playbackEntryMs(playbackDelayMs(seconds.get(3), result.current.timeScale)))
    // Bước người dùng tự đặt giữ hình một bước 600 ms
    act(() => result.current.stepForward())
    expect(result.current.step).toBe(3)
    expect(result.current.entryMs).toBeUndefined()
  } finally {
    vi.useRealTimers()
  }
})

test('không autoPlay (giảm chuyển động, mở kèm một kiện) hay phương án một bước: mở ở trọn phương án, không phát', () => {
  const model = benchmarkScene(132)
  const still = renderHook(() => useLoadPlanViewer(model, { initialSelectedId: model.placements[5]?.id }))
  expect(still.result.current.step).toBe(still.result.current.totalSteps)
  expect(still.result.current.playing).toBe(false)
  expect(still.result.current.selectedId).toBe(model.placements[5]?.id)
  const one = { ...model, placements: model.placements.filter((p) => p.step === 1) }
  const single = renderHook(() => useLoadPlanViewer(one, { autoPlay: true }))
  expect(single.result.current.step).toBe(1)
  expect(single.result.current.playing).toBe(false)
  expect(single.result.current.awaitingScene).toBe(false)
})

describe('lượt tự phát chờ khung 3D vẽ khung hình đầu tiên', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
  const LONG = 60_000

  /** Phiên tự phát của phương án mẫu; `delayBefore(bước)` là khoảng chờ thật trước khi sang bước đó. */
  function openAutoPlay() {
    const model = benchmarkScene(132)
    const { result } = renderHook(() => useLoadPlanViewer(model, { initialSelectedId: model.placements[0]?.id, autoPlay: true }))
    const delayBefore = (step: number) => playbackDelayMs(result.current.timing.loading().secondsByStep.get(step), result.current.timeScale)
    return { result, delayBefore }
  }

  test('chưa có khung hình thì đứng ở bước 1 dù chờ bao lâu; có khung hình thì chạy đúng nhịp từ lúc đó', () => {
    const { result, delayBefore } = openAutoPlay()
    tick(LONG)
    expect(result.current).toMatchObject({ step: 1, playing: true, awaitingScene: true })
    act(() => result.current.markSceneReady())
    expect(result.current).toMatchObject({ step: 1, playing: true, awaitingScene: false })
    tick(delayBefore(2) - 1)
    expect(result.current.step).toBe(1)
    tick(1)
    expect(result.current.step).toBe(2)
    tick(delayBefore(3))
    expect(result.current.step).toBe(3)
  })

  test('canvas dựng lại báo khung hình lần nữa: nhịp đang chạy không lệch, lượt đã dừng không phát lại', () => {
    const { result, delayBefore } = openAutoPlay()
    act(() => result.current.markSceneReady())
    const wait = delayBefore(2)
    const half = Math.floor(wait / 2)
    tick(half)
    act(() => result.current.markSceneReady())
    tick(wait - half - 1)
    expect(result.current.step).toBe(1)
    tick(1)
    expect(result.current.step).toBe(2)
    act(() => result.current.stopPlaying())
    act(() => result.current.markSceneReady())
    tick(LONG)
    expect(result.current).toMatchObject({ step: 2, playing: false })
  })

  test('bấm Tạm dừng trước khi có khung hình: khung hiện ra cũng không phát', () => {
    const { result } = openAutoPlay()
    act(() => result.current.togglePlaying())
    act(() => result.current.markSceneReady())
    tick(LONG)
    expect(result.current).toMatchObject({ step: 1, playing: false })
  })

  test('bấm Phát trước khi có khung hình: phát ngay, không chờ', () => {
    const { result, delayBefore } = openAutoPlay()
    act(() => result.current.togglePlaying())
    act(() => result.current.togglePlaying())
    tick(delayBefore(2))
    expect(result.current).toMatchObject({ step: 2, playing: true })
  })

  test('kéo thanh bước hay bấm ←/→ trước khi có khung hình: đứng ở bước đã chọn, có khung hình thì phát tiếp từ đó', () => {
    const { result, delayBefore } = openAutoPlay()
    act(() => result.current.setStep(20))
    tick(LONG)
    expect(result.current.step).toBe(20)
    act(() => result.current.stepForward())
    tick(LONG)
    expect(result.current.step).toBe(21)
    act(() => result.current.markSceneReady())
    tick(delayBefore(22) - 1)
    expect(result.current.step).toBe(21)
    tick(1)
    expect(result.current.step).toBe(22)
  })

  test('về đầu (Home) trước khi có khung hình: đứng ở bước 1, không phát', () => {
    const { result } = openAutoPlay()
    act(() => result.current.goToStart())
    act(() => result.current.markSceneReady())
    tick(LONG)
    expect(result.current).toMatchObject({ step: 1, playing: false })
  })

  test('không tự phát (giảm chuyển động) thì không chờ khung hình: bấm Phát là chạy từ bước 1', () => {
    const model = benchmarkScene(132)
    const { result } = renderHook(() => useLoadPlanViewer(model))
    expect(result.current).toMatchObject({ step: result.current.totalSteps, playing: false, awaitingScene: false })
    act(() => result.current.togglePlaying())
    expect(result.current).toMatchObject({ step: 1, playing: true })
    tick(playbackDelayMs(result.current.timing.loading().secondsByStep.get(2), result.current.timeScale))
    expect(result.current.step).toBe(2)
  })
})
