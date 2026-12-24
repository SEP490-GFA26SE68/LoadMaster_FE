import { describe, expect, it } from 'vitest'
import { DROP_MS } from './run-truck-boxes'
import { CARD_BUILD_MS, CARD_STAGGER_MS, cardBuild, finaleMs } from './run-finale'

describe('cảnh kết của hộp chạy tối ưu', () => {
  it('một, hai, ba phương án đều dựng xong và giữ hình cuối trong 1,8 giây', () => {
    expect(finaleMs(1)).toBe(1_250)
    expect(finaleMs(2)).toBe(1_500)
    expect(finaleMs(3)).toBe(1_750)
    for (const cards of [1, 2, 3]) expect(finaleMs(cards)).toBeLessThanOrEqual(1_800)
  })

  it('không có phương án thì không có cảnh nào để chờ', () => {
    expect(finaleMs(0)).toBe(0)
  })

  it('nhiều hơn ba phương án thì vẫn chỉ dựng ba thẻ', () => {
    expect(finaleMs(5)).toBe(1_750)
  })

  it('thẻ sau bắt đầu chậm hơn thẻ trước 250 ms, kiện cuối của mỗi thẻ rơi xong trong 900 ms của thẻ đó', () => {
    expect([0, 1, 2].map((index) => cardBuild(index).startMs)).toEqual([0, 250, 500])
    for (const index of [0, 1, 2]) {
      const { startMs, spanMs } = cardBuild(index)
      expect(startMs + spanMs + DROP_MS).toBe(index * CARD_STAGGER_MS + CARD_BUILD_MS)
    }
  })
})
