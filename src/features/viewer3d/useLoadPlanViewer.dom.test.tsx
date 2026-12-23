import { act, renderHook } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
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
})
