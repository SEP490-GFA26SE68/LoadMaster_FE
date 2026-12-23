import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { preloadLoadPlanViewer } from './load-plan-viewer-chunk'
import { usePreloadPlanner } from './usePreloadPlanner'

vi.mock('./load-plan-viewer-chunk', () => ({ preloadLoadPlanViewer: vi.fn() }))

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.mocked(preloadLoadPlanViewer).mockClear()
  Reflect.deleteProperty(navigator, 'connection')
})

test('màn mở xong một lúc mới tải trước khung 3D', () => {
  renderHook(() => usePreloadPlanner())
  expect(preloadLoadPlanViewer).not.toHaveBeenCalled()
  vi.advanceTimersByTime(3_000)
  expect(preloadLoadPlanViewer).toHaveBeenCalledTimes(1)
})

test('rời màn trước lúc đó thì không tải', () => {
  renderHook(() => usePreloadPlanner()).unmount()
  vi.advanceTimersByTime(3_000)
  expect(preloadLoadPlanViewer).not.toHaveBeenCalled()
})

test('bật tiết kiệm dữ liệu thì không tải trước', () => {
  Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } })
  renderHook(() => usePreloadPlanner())
  vi.advanceTimersByTime(3_000)
  expect(preloadLoadPlanViewer).not.toHaveBeenCalled()
})
