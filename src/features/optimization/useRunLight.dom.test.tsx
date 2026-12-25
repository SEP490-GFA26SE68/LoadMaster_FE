import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { canCreateWebGL, usesSoftwareRenderer } from '@/features/viewer3d/software-renderer'
import { useRunLight } from './useRunLight'

vi.mock('@/features/viewer3d/software-renderer', () => ({ canCreateWebGL: vi.fn(), usesSoftwareRenderer: vi.fn() }))

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

test.each([
  ['máy có card đồ hoạ', { webgl: true, software: false }, false],
  ['máy vẽ bằng bộ xử lý', { webgl: true, software: true }, true],
  ['trình duyệt không dựng được WebGL', { webgl: false, software: false }, true],
])('%s: hỏi lúc màn nghỉ, không hỏi trong lúc dựng màn', (_card, { webgl, software }, light) => {
  vi.mocked(canCreateWebGL).mockReset().mockReturnValue(webgl)
  vi.mocked(usesSoftwareRenderer).mockReset().mockReturnValue(software)
  const { result } = renderHook(() => useRunLight())
  expect(usesSoftwareRenderer).not.toHaveBeenCalled()
  expect(result.current).toBe(false)
  act(() => { vi.advanceTimersByTime(5_000) })
  expect(result.current).toBe(light)
})
