import { describe, expect, it } from 'vitest'
import { serverStopEtas, serverStopRows } from './server-stop-rows'
import type { TripStopApiResponse } from './trips-backend-api'

function stop(id: number, stopSequence: number, patch: Partial<TripStopApiResponse> = {}): TripStopApiResponse {
  return {
    id, tripId: 5, deliveryRequirementId: null, stopSequence, stopName: `Điểm ${id}`, address: `Số ${id} Quốc lộ 1A`,
    latitude: 10.5, longitude: 106.7, status: 'PENDING', plannedArrival: null, actualArrival: null, deadline: null, ...patch,
  }
}

describe('serverStopRows', () => {
  it('xếp theo lượt giao máy chủ lưu, mã thành chuỗi, đánh số từ 1', () => {
    const rows = serverStopRows([stop(27, 3), stop(31, 1), stop(12, 2)], 'Điểm chưa có tên')
    expect(rows.map((row) => [row.id, row.number, row.name])).toEqual([['31', 1, 'Điểm 31'], ['12', 2, 'Điểm 12'], ['27', 3, 'Điểm 27']])
  })

  it('không có tên thì lấy địa chỉ, không có cả hai thì câu thay thế', () => {
    const rows = serverStopRows([stop(1, 1, { stopName: null }), stop(2, 2, { stopName: '', address: null })], 'Điểm chưa có tên')
    expect(rows.map((row) => row.name)).toEqual(['Số 1 Quốc lộ 1A', 'Điểm chưa có tên'])
    expect(rows[1]?.address).toBe('')
  })

  it('chỉ có toạ độ khi đủ cả hai số; hạn giao đổi sang ISO', () => {
    const [thieu, du] = serverStopRows([stop(1, 1, { longitude: null }), stop(2, 2, { deadline: '2027-01-05T09:30:00' })], '')
    expect(thieu).not.toHaveProperty('lat')
    expect(thieu).not.toHaveProperty('lng')
    expect(thieu).not.toHaveProperty('deadline')
    expect(du).toMatchObject({ lat: 10.5, lng: 106.7, deadline: '2027-01-05T02:30:00.000Z' })
  })
})

describe('serverStopEtas', () => {
  it('điểm không có giờ đến kế hoạch thì không có dòng nào, không điền số', () => {
    const etas = serverStopEtas([stop(1, 1), stop(2, 2, { plannedArrival: '2027-01-05T09:30:00' })])
    expect([...etas.keys()]).toEqual(['2'])
    expect(etas.get('2')).toEqual({ stopId: '2', eta: '2027-01-05T02:30:00.000Z' })
  })

  it('điểm có hạn thì kèm mức hạn: kịp, sát, trễ', () => {
    const etas = serverStopEtas([
      stop(1, 1, { plannedArrival: '2027-01-05T09:30:00', deadline: '2027-01-05T10:00:00' }),
      stop(2, 2, { plannedArrival: '2027-01-05T09:31:00', deadline: '2027-01-05T10:00:00' }),
      stop(3, 3, { plannedArrival: '2027-01-05T10:01:00', deadline: '2027-01-05T10:00:00' }),
    ])
    expect([...etas.values()].map((eta) => eta.deadlineStatus)).toEqual(['OK', 'AT_RISK', 'MISSED'])
  })
})
