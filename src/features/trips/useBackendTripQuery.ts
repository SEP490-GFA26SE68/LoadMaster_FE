/** Mọi phương án tuyến của chuyến (`GET /api/trips/{id}/route-plans`). */
export function useBackendRoutePlansQuery(tripId: string) {
  return useQuery({
    queryKey: ['trips', tripId, 'route-plans'],
    queryFn: () => fetchBackendRoutePlans(tripId),
    enabled: tripId !== '',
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