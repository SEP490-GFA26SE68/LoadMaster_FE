import { expect, test } from 'vitest'
import type { StopOrderOutcome } from './stop-order-api'
import type { BackendTripDetail } from './trips-backend-api'
import { withConfirmedOrder } from './useStopOrderQuery'

/** Chi tiết chuyến còn Nháp; chỉ khai những trường phép ghép đọc hoặc phải giữ nguyên. */
const detail = {
  trip: { id: 5, tripCode: 'TRIP-0005', status: 'DRAFT' },
  stops: [
    { id: 31, stopSequence: 1, plannedArrival: '2027-01-05T08:30:00', customerName: 'An Phát' },
    { id: 12, stopSequence: 2, plannedArrival: '2027-01-05T09:00:00', customerName: 'Bình Minh' },
  ],
} as unknown as BackendTripDetail

const outcome = (stops: StopOrderOutcome['stops']): StopOrderOutcome => ({
  orderChanged: true, loadPlansMarkedStale: false, routeAvailable: false, stops, warnings: ['ROUTE_SERVICE_UNAVAILABLE'],
})

test('chi tiết chuyến theo đúng thứ tự vừa chốt; không có tuyến thì giờ đến cũ cũng bỏ', () => {
  const next = withConfirmedOrder(detail, outcome([
    { stopId: '12', number: 1, plannedArrival: null },
    { stopId: '31', number: 2, plannedArrival: null },
  ]))
  expect(next.trip).toMatchObject({ id: 5, tripCode: 'TRIP-0005', status: 'PLANNED' })
  expect(next.stops).toStrictEqual([
    { id: 12, stopSequence: 1, plannedArrival: null, customerName: 'Bình Minh' },
    { id: 31, stopSequence: 2, plannedArrival: null, customerName: 'An Phát' },
  ])
})

test('câu trả lời thiếu một điểm thì không ghép dở, chờ đọc lại chuyến', () => {
  expect(withConfirmedOrder(detail, outcome([{ stopId: '12', number: 1, plannedArrival: null }]))).toBe(detail)
})
