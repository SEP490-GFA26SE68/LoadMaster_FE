import { useMutation, useQueryClient } from '@tanstack/react-query'
import { confirmStopOrder, type StopOrderOutcome } from './stop-order-api'
import { fetchBackendTripDetail, type BackendTripDetail } from './trips-backend-api'

/**
 * Chi tiết chuyến của máy chủ theo thứ tự vừa chốt. Ghi ngay vào cache trước khi đọc lại: lần đọc lại lỗi thì màn vẫn hiện đúng thứ tự
 * máy chủ đã nhận, không quay về thứ tự cũ. Câu trả lời thiếu điểm nào thì để nguyên, chờ lần đọc lại.
 */
export function withConfirmedOrder(detail: BackendTripDetail, outcome: StopOrderOutcome): BackendTripDetail {
  const confirmed = new Map(outcome.stops.map((stop) => [stop.stopId, stop]))
  const stops = detail.stops.map((stop) => {
    const next = confirmed.get(String(stop.id))
    return next ? { ...stop, stopSequence: next.number, plannedArrival: next.plannedArrival } : null
  })
  if (stops.some((stop) => stop === null)) return detail
  return {
    ...detail,
    trip: { ...detail.trip, status: 'PLANNED' },
    stops: stops.filter((stop) => stop !== null).sort((a, b) => a.stopSequence - b.stopSequence),
  }
}

/**
 * Chốt thứ tự điểm giao: đổi trạng thái chuyến, giờ đến, số điểm của kiện và có thể làm phương án xếp hàng lỗi thời — làm mới cả chuyến,
 * danh sách, bảng điều khiển và màn kho. Bị từ chối thì đọc lại chuyến (điểm giao có thể vừa đổi). `networkMode: 'always'`: mất mạng là
 * báo lỗi ngay, không treo chờ có mạng rồi tự gửi.
 */
export function useConfirmStopOrderMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: (stopIds: readonly string[]) => confirmStopOrder(tripId, stopIds),
    onSuccess: (outcome) => {
      client.setQueryData<BackendTripDetail>(['trips', tripId, 'backend-detail'], (detail) => detail && withConfirmedOrder(detail, outcome))
      if (!outcome.routeAvailable) {
        client.setQueryData(['trips', tripId, 'active-route-plan'], (plan: unknown) => (plan === undefined ? undefined : null))
      }
      return Promise.all(
        [['trips', tripId], ['trips', 'list'], ['dashboard'], ['warehouse'], ['package-pool']].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      )
    },
    // Không chờ lần đọc lại: lỗi phải hiện ngay
    onError: () => void client.invalidateQueries({ queryKey: ['trips', tripId] }),
  })
}

/**
 * Đọc lại chuyến của máy chủ khi lệnh chốt không có câu trả lời. Xong là cache đã có bản vừa đọc; đọc không được thì ném lỗi. Lượt đọc
 * đang chạy thì chờ chung lượt đó. Mất mạng hẳn thì chờ tới khi có mạng rồi mới đọc.
 */
export function useReadTripAgain(tripId: string) {
  const client = useQueryClient()
  return async () => {
    void client.invalidateQueries({ queryKey: ['trips', tripId] }, { cancelRefetch: false })
    await client.fetchQuery({ queryKey: ['trips', tripId, 'backend-detail'], queryFn: () => fetchBackendTripDetail(tripId) })
  }
}
