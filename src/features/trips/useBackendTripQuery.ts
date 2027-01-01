import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { getRoutePlanLegs } from './route-plan-api'
import {
  assignBackendRequirementToTrip,
  fetchBackendActiveRoutePlan,
  fetchBackendRoutePlans,
  fetchTripById,
  resolveBackendTripId,
} from './trips-api'

/**
 * Hook Query của Chi tiết chuyến, Thiết lập tối ưu và So sánh khi nhóm `trips` nối backend (mục 9: component không gọi `-api.ts`).
 * Mọi khoá nằm dưới `['trips', tripId]` để ghi của chuyến làm mới chúng.
 */

/** Mã trên URL (mã chuyến hoặc mã số) → mã số của máy chủ; không đổi trong phiên. */
export function useBackendTripIdQuery(tripId: string, enabled = true) {
  return useQuery({
    queryKey: ['trips', tripId, 'backend-id'],
    queryFn: () => resolveBackendTripId(tripId),
    enabled: enabled && tripId !== '',
    staleTime: Infinity,
  })
}

/** Khung chuyến cho đầu Chi tiết chuyến (`GET /api/trips/{id}`). */
export function useBackendTripHeaderQuery(tripId: string) {
  return useQuery({ queryKey: ['trips', tripId, 'backend-header'], queryFn: () => fetchTripById(tripId), enabled: tripId !== '' })
}

/** Tuyến đang dùng của chuyến (`GET /api/trips/{id}/route-plans/active`); lỗi không thử lại — màn nói ra. */
export function useBackendActiveRoutePlanQuery(tripId: string) {
  return useQuery({
    queryKey: ['trips', tripId, 'active-route-plan'],
    queryFn: () => fetchBackendActiveRoutePlan(tripId),
    enabled: tripId !== '',
    retry: false,
  })
}

/** Mọi phương án tuyến của chuyến (`GET /api/trips/{id}/route-plans`). */
export function useBackendRoutePlansQuery(tripId: string) {
  return useQuery({
    queryKey: ['trips', tripId, 'route-plans'],
    queryFn: () => fetchBackendRoutePlans(tripId),
    enabled: tripId !== '',
  })
}

/** Chặng của một phương án (`GET /api/route-plans/{id}/legs`) để vẽ bản đồ So sánh; lỗi không thử lại — thẻ vẫn hiện, bản đồ nối thẳng. */
export function useBackendRoutePlanLegsQuery(planId: number | null) {
  return useQuery({
    queryKey: ['trips', 'route-plans', planId, 'legs'],
    queryFn: () => getRoutePlanLegs(planId!),
    enabled: planId != null && planId > 0,
    retry: false,
  })
}

/**
 * Danh sách yêu cầu giao và mọi truy vấn của chuyến đổi theo sau khi yêu cầu vào chuyến. Đánh dấu cũ là việc **đồng bộ** (màn mở ngay sau đó phải
 * thấy dữ liệu cũ là cũ); lời hứa trả về xong khi các truy vấn đang mở tải lại xong — nơi không cần chờ thì không `await`.
 */
export function refreshAfterAssign(client: QueryClient): Promise<unknown> {
  return Promise.all([
    client.invalidateQueries({ queryKey: ['requirements'] }),
    client.invalidateQueries({ queryKey: ['trips'] }),
  ])
}

/**
 * Đưa yêu cầu giao vào chuyến Nháp: chuyến và danh sách yêu cầu giao đổi theo. `networkMode: 'always'`: mất mạng thì lời gọi vẫn đi và báo
 * `NETWORK_ERROR` ngay (câu của app), không treo ở "đang chờ có mạng" của TanStack Query (mặc định `online` giữ lại: nút xoay mãi, hộp không đóng
 * được, thẻ Lumo đứng ở "Đang đưa vào chuyến…"). Mặc định mỗi lời gọi thành công làm mới rồi **chờ tải xong** (`refreshAfterAssign`) — hộp "Thêm yêu
 * cầu giao" đóng khi màn đã thấy dữ liệu mới. Thẻ đề xuất của Lumo gửi nhiều yêu cầu liền nhau nên tắt việc đó (`refresh: false`): không chờ màn tải lại
 * giữa các yêu cầu, và tự gọi `refreshAfterAssign` một lần sau yêu cầu cuối.
 */
export function useAssignBackendRequirementMutation(tripId: string, { refresh = true }: { readonly refresh?: boolean } = {}) {
  const client = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: (requirementId: string) => assignBackendRequirementToTrip(tripId, requirementId),
    ...(refresh ? { onSuccess: () => refreshAfterAssign(client) } : {}),
  })
}
