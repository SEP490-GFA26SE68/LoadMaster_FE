import { describe, expect, it } from 'vitest'
import { createFormatter } from '@/lib/format'
import { createTranslator } from '@/lib/i18n'
import type { RoadStop } from '../../dock-types'
import { isForecast, lateLevel, momentText } from './road-text'

const t = createTranslator('vi')
const format = createFormatter('vi-VN')
const at = Date.parse('2026-09-14T17:53:00+07:00')
const stop: RoadStop = { number: 3, name: 'Bếp ăn KCN Sóng Thần', eta: null, level: 'OK', arrived: false, arrivedAt: null, point: null, done: false }

describe('momentText', () => {
  it('xe đang tới một điểm thì nói tên điểm và giờ dự kiến; màn hẹp chỉ còn số điểm', () => {
    const moment = { kind: 'heading', stop, time: at } as const
    expect(momentText(moment, t, format, false)).toBe('Đang tới Điểm 3 · Bếp ăn KCN Sóng Thần, dự kiến 17:53')
    expect(momentText(moment, t, format, true)).toBe('Tới Điểm 3 khoảng 17:53')
  })

  it('chưa có giờ dự kiến thì không nói giờ nào', () => {
    expect(momentText({ kind: 'heading', stop, time: null }, t, format, false)).toBe('Đang tới Điểm 3 · Bếp ăn KCN Sóng Thần')
  })
})

describe('xe đang đứng ở điểm', () => {
  it('nói tới từ lúc nào; nguồn không ghi giờ tới thì chỉ nói đang ở đó', () => {
    expect(momentText({ kind: 'atStop', stop, since: at }, t, format, false)).toBe('Đang ở Điểm 3 · Bếp ăn KCN Sóng Thần từ 17:53')
    expect(momentText({ kind: 'atStop', stop, since: at }, t, format, true)).toBe('Đang ở Điểm 3 từ 17:53')
    expect(momentText({ kind: 'atStop', stop, since: null }, t, format, true)).toBe('Đang ở Điểm 3')
  })
})

describe('isForecast', () => {
  it('chỉ giờ chưa xảy ra mới cần nhãn nguồn', () => {
    expect(isForecast({ kind: 'heading', stop, time: at })).toBe(true)
    expect(isForecast({ kind: 'expected', stop, time: at })).toBe(true)
    expect(isForecast({ kind: 'heading', stop, time: null })).toBe(false)
    expect(isForecast({ kind: 'arrived', stop, time: at })).toBe(false)
  })
})

describe('lateLevel', () => {
  it('điểm đã tới thì không còn cảnh báo hạn', () => {
    expect(lateLevel({ ...stop, level: 'MISSED' })).toBe('MISSED')
    expect(lateLevel({ ...stop, level: 'MISSED', arrived: true })).toBeNull()
    expect(lateLevel(stop)).toBeNull()
    expect(lateLevel(null)).toBeNull()
  })
})
