import { useTripLoadPlansQuery } from '@/features/optimization/useLoadPlansQuery'
import type { TripDetailApiResponse } from './trips-backend-api'

/**
 * Chuyến của máy chủ có đang giữ phương án xếp hàng còn hiệu lực không — đổi thứ tự điểm giao sẽ làm nó lỗi thời. Chưa đọc được danh
 * sách phương án thì chuyến Đã lập kế hoạch coi như có: thà hỏi thừa một lần còn hơn bỏ phương án mà không báo.
 */
export function useHasLivePlan(tripId: string, status: TripDetailApiResponse['status'] | undefined): boolean {
  const { data } = useTripLoadPlansQuery(tripId)
  return data ? data.plans.some((plan) => !plan.stale) : status === 'PLANNED'
}
