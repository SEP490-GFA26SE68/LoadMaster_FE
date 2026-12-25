import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { usePerformanceFlags, type QualityTier } from './usePerformanceFlags'

let media: MatchMediaControl
beforeEach(() => { media = installMatchMedia() })
afterEach(() => media.restore())

const flagsOf = (tier: QualityTier) => renderHook(() => usePerformanceFlags(tier)).result.current

test('high and balanced draw the cargo with the same material and the same surface image', () => {
  // `decoration` chọn vật liệu và ảnh mặt của kiện (`surfaceDetail` của `CargoInstances`): đổi giữa hai bậc này
  // mà đổi vật liệu thì phải dựng lại ảnh mặt giữa lúc người dùng đang xoay hình
  expect(flagsOf('high').decoration).toBe(true)
  expect(flagsOf('balanced').decoration).toBe(true)
  expect(flagsOf('low').decoration).toBe(false)
})

test('hạ bậc theo lệnh: xuống đúng một bậc, và không đụng bậc người đo đã khoá', () => {
  const locked = renderHook(() => usePerformanceFlags('high'))
  expect(locked.result.current.tierLocked).toBe(true)
  act(() => locked.result.current.lowerTier())
  expect(locked.result.current.tier).toBe('high')

  const adaptive = renderHook(() => usePerformanceFlags())
  expect(adaptive.result.current.tierLocked).toBe(false)
  const order: QualityTier[] = ['high', 'balanced', 'low', 'low']
  const before = adaptive.result.current.tier
  act(() => adaptive.result.current.lowerTier())
  expect(adaptive.result.current.tier).toBe(order[order.indexOf(before) + 1])
})
