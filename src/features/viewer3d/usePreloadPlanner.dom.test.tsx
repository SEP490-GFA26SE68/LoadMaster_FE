import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { usePreloadPlanner } from './usePreloadPlanner'
import { viewerPageChunk } from './viewer-page-chunk'

vi.mock('./viewer-page-chunk', () => ({ viewerPageChunk: { preload: vi.fn() } }))

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.mocked(viewerPageChunk.preload).mockClear()
  Reflect.deleteProperty(navigator, 'connection')
})

test('màn mở xong một lúc mới tải trước màn Planner kèm khung 3D', () => {
  renderHook(() => usePreloadPlanner())
  expect(viewerPageChunk.preload).not.toHaveBeenCalled()
  vi.advanceTimersByTime(3_000)
  expect(viewerPageChunk.preload).toHaveBeenCalledTimes(1)
})

test('rời màn trước lúc đó thì không tải', () => {
  renderHook(() => usePreloadPlanner()).unmount()
  vi.advanceTimersByTime(3_000)
  expect(viewerPageChunk.preload).not.toHaveBeenCalled()
})

test('bật tiết kiệm dữ liệu thì không tải trước', () => {
  Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } })
  renderHook(() => usePreloadPlanner())
  vi.advanceTimersByTime(3_000)
  expect(viewerPageChunk.preload).not.toHaveBeenCalled()
})
