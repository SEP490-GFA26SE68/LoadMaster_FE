import { describe, expect, it } from 'vitest'
import { cappedDpr } from '@/features/viewer3d/pixel-budget'

const MILLION = 1_000_000

describe('cappedDpr', () => {
  it('khung trong trần giữ nguyên hệ số muốn dùng', () => {
    // 1.600 × 900 ở 1,5 là 3,24 triệu điểm
    expect(cappedDpr({ wanted: 1.5, cssWidth: 1600, cssHeight: 900, maxPixels: 4 * MILLION })).toBe(1.5)
  })

  it('màn 4K vẽ đúng bằng trần, không vẽ 8,3 triệu điểm', () => {
    const dpr = cappedDpr({ wanted: 1, cssWidth: 3840, cssHeight: 2160, maxPixels: 4 * MILLION })
    expect(dpr).toBeCloseTo(0.6944, 4)
    expect(3840 * dpr * 2160 * dpr).toBeCloseTo(4 * MILLION, 0)
  })

  it('máy tính 1.366 × 768: màn 2× chạm trần 4 triệu, trần 2,5 triệu thì còn khoảng 1,54', () => {
    expect(cappedDpr({ wanted: 2, cssWidth: 1366, cssHeight: 768, maxPixels: 4 * MILLION })).toBeCloseTo(1.9526, 4)
    expect(cappedDpr({ wanted: 2, cssWidth: 1366, cssHeight: 768, maxPixels: 2.5 * MILLION })).toBeCloseTo(1.5437, 4)
    expect(cappedDpr({ wanted: 1, cssWidth: 1366, cssHeight: 768, maxPixels: 2.5 * MILLION })).toBe(1)
  })

  it('khung chưa có cỡ (0 px) thì chưa hạ gì', () => {
    expect(cappedDpr({ wanted: 2, cssWidth: 0, cssHeight: 900, maxPixels: MILLION })).toBe(2)
    expect(cappedDpr({ wanted: 1.5, cssWidth: 0, cssHeight: 0, maxPixels: MILLION })).toBe(1.5)
  })

  it('trần nhỏ hơn sàn: dừng ở 0,5, và không bao giờ vượt hệ số muốn dùng', () => {
    // 2.560 × 1.440 với trần 0,6 triệu cho 0,40: hình nhoè quá, giữ 0,5
    expect(cappedDpr({ wanted: 2, cssWidth: 2560, cssHeight: 1440, maxPixels: 0.6 * MILLION })).toBe(0.5)
    expect(cappedDpr({ wanted: 0.4, cssWidth: 2560, cssHeight: 1440, maxPixels: 0.6 * MILLION })).toBe(0.4)
  })
})
