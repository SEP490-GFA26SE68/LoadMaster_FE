import { renderHook } from '@testing-library/react'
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
