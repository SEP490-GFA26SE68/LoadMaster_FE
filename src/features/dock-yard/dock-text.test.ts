import { describe, expect, it } from 'vitest'
import { createFormatter } from '@/lib/format'
import { createTranslator } from '@/lib/i18n'
import { attentionText, bayProgress, stepText, summaryText, unsaidAttention } from './dock-text'
import type { DockBay } from './dock-types'

const t = createTranslator('vi')
const format = createFormatter('vi-VN')

const bay = (extra: Partial<DockBay> = {}): DockBay => ({
  code: 'TRIP-1', serverId: null, name: 'Tuyến Dĩ An', day: '2027-01-01', departureAt: null, vehicleName: 'Isuzu NQR75', driverName: null, stopCount: 3, packageCount: 2714,
  status: 'LOADING', plan: null, state: 'loading', lamp: 'running', attention: null, subs: [], work: null, cargo: null, road: null, otherDay: false, ...extra,
})

describe('dòng số dưới tiêu đề', () => {
  it('bỏ phần bằng 0', () => {
    expect(summaryText({ total: 12, loading: 3, inTransit: 0, delivered: 2, attention: 1 }, t)).toBe('12 chuyến · 3 đang xếp · 2 đã giao xong · 1 cần xem lại')
    expect(summaryText({ total: 0, loading: 0, inTransit: 0, delivered: 0, attention: 0 }, t)).toBe('Không có chuyến')
  })
})

describe('tiến độ của một cửa', () => {
  it('số có dấu ngăn nghìn, thước đo làm tròn xuống nên còn một kiện thì chưa đầy', () => {
    const progress = bayProgress(bay({ work: { step: 'loading', done: 2713, total: 2714 } }), t, format)
    expect(progress).toEqual({ percent: 99, text: 'Đã xếp 2.713 / 2.714 kiện', said: false })
  })

  it('biết dòng phụ cạnh trạng thái đã in cùng số', () => {
    const loading = bay({ work: { step: 'loading', done: 1, total: 4 }, subs: [{ kind: 'loading', recorded: 1, total: 4 }] })
    expect(bayProgress(loading, t, format)).toMatchObject({ percent: 25, said: true })
  })

  it('chuyến đang chạy đếm theo điểm giao; không có số thì không có thước đo', () => {
    const road = { done: 1, total: 3, next: null, stops: [], position: null, incidents: 0, isMockResult: false }
    expect(bayProgress(bay({ state: 'inTransit', road }), t, format)).toMatchObject({ percent: 33, text: 'Đã giao 1 / 3 điểm' })
    expect(bayProgress(bay(), t, format)).toBeNull()
  })
})

describe('câu của việc tiếp theo', () => {
  it('xe đang đứng ở điểm thì nói số điểm và đang chờ ai', () => {
    expect(stepText({ action: 'monitoring', reason: 'atStop', stop: 2, to: '/' }, t)).toBe('Xe đang ở điểm 2, chờ tài xế hoàn tất điểm giao.')
    expect(stepText({ action: 'monitoring', reason: 'atStop', stop: 2, to: '/' }, createTranslator('en'))).toBe('The truck is at stop 2, waiting for the driver to complete the delivery.')
    expect(stepText({ action: 'monitoring', reason: 'onRoad', to: '/' }, t)).toBe('Xe đang trên đường giao hàng.')
  })
})

describe('điều cần chú ý', () => {
  it('không lặp lại điều dòng phụ đã nói', () => {
    expect(unsaidAttention(bay({ attention: { kind: 'stale' }, subs: [{ kind: 'stale' }] }))).toBeNull()
    expect(unsaidAttention(bay({ attention: { kind: 'incident', count: 2 } }))).toEqual({ kind: 'incident', count: 2 })
  })

  it('nói kèm số và lý do', () => {
    expect(attentionText({ kind: 'incident', count: 2 }, t)).toBe('2 sự cố trên đường chưa xử lý')
    expect(attentionText({ kind: 'replan', reason: 'damaged' }, t)).toBe('Kho dừng xếp vì kiện hỏng, cần tối ưu lại')
  })
})
