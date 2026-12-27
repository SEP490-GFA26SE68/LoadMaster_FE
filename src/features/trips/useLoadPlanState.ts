import { useTripLoadPlansQuery } from '@/features/optimization/useLoadPlansQuery'

/** Phương án xếp hàng của một chuyến: chưa đọc được, chưa có cái nào, mọi cái đã lỗi thời, hay còn cái dùng được. */
export type LoadPlanState = 'unknown' | 'none' | 'stale' | 'live'

/** Trạng thái phương án xếp hàng của chuyến ở máy chủ — đổi thứ tự điểm giao sẽ làm phương án còn hiệu lực lỗi thời. */
export function useLoadPlanState(tripId: string): LoadPlanState {
  const { data } = useTripLoadPlansQuery(tripId)
  if (!data) return 'unknown'
  if (data.plans.length === 0) return 'none'
  return data.plans.some((plan) => !plan.stale) ? 'live' : 'stale'
}

/**
 * Có phải hỏi trước khi làm phương án lỗi thời không. Chưa đọc được danh sách thì coi như có, kể cả chuyến Nháp: thà hỏi thừa một lần còn
 * hơn bỏ phương án mà không báo.
 */
export const mayHaveLivePlan = (plans: LoadPlanState) => plans === 'live' || plans === 'unknown'
