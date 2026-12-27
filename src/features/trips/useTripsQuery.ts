import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { pollInterval } from '@/lib/polling'
import type { CargoPackage } from '@/domain/models'
import { liveTripRefetchInterval } from './live-trip-refresh'
import { deletePackage, duplicateTripPackage, fetchPackages, importPackages, savePackage } from './trip-package-lines-api'
import { addTripStop, removeTripStop, type ManualStopInput } from './trip-stops-api'
import {
  cancelTrip,
  createBackendTrip,
  createTrip,
  fetchBackendTripDetail,
  fetchStoreTrips,
  fetchTripActivity,
  fetchTripDetail,
  fetchTripFormOptions,
  fetchTripRevisions,
  fetchTrips,
  fetchTripsPage,
  approveBackendRoutePlan,
  optimizeBackendTrip,
  updateTripFrame,
  type BackendTripFrame,
  type RouteOptimizationJobStatus,
  type TripFrame,
  type TripFrameChanges,
  type TripListPageResult,
  type TripListParams,
} from './trips-api'

/** Chuyến và kiện qua TanStack Query — component không gọi API trực tiếp (mục 9). */

export function useTripsQuery() {
  // Trạng thái và tỷ lệ của từng dòng đổi theo mọi mutation của từng chuyến (khoá `['trips', tripId]`): đọc lại mỗi lần mở màn.
  return useQuery({ queryKey: ['trips', 'list'], queryFn: fetchTrips, staleTime: 0 })
}

/** Danh sách chuyến của kho mẫu cho hai trang tài liệu — dữ liệu seed, dù nhóm `trips` nối backend. */
export function useStoreTripsQuery() {
  return useQuery({ queryKey: ['trips', 'store-list'], queryFn: fetchStoreTrips, staleTime: 0 })
}

/** Xe (kèm trạng thái bảo dưỡng) và tài xế của form chuyến: đọc lại mỗi lần mở form vì Đội xe và Người dùng đổi chúng. */
export function useTripFormOptionsQuery() {
  return useQuery({ queryKey: ['trips', 'form-options'], queryFn: fetchTripFormOptions, staleTime: 0 })
}

/** Tạo chuyến: làm mới danh sách chuyến và bảng điều khiển. */
export function useCreateTripMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (frame: TripFrame) => createTrip(frame),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: ['trips'] }),
      client.invalidateQueries({ queryKey: ['dashboard'] }),
    ]),
  })
}

/** Danh sách chuyến của máy chủ: phân trang, tìm kiếm, lọc và sắp xếp tại backend (màn của nhóm khi nhóm `trips` nối backend). */
export function useTripsPageQuery(params: TripListParams) {
  return useQuery<TripListPageResult>({
    queryKey: [
      'trips',
      'list',
      'paged',
      params.page,
      params.size,
      params.search ?? '',
      params.status ?? '',
      params.fromDate ?? '',
      params.toDate ?? '',
      params.vehicleId ?? '',
      params.driverId ?? '',
      params.unassignedDriver ?? false,
      params.sortBy ?? 'departureTime',
      params.sortDir ?? 'desc',
    ],
    queryFn: ({ signal }) => fetchTripsPage(params, signal),
    staleTime: 0,
  })
}

/** Tạo chuyến trên máy chủ (màn của nhóm): làm mới danh sách chuyến và bảng điều khiển. */
export function useCreateBackendTripMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (frame: BackendTripFrame) => createBackendTrip(frame),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: ['trips'] }),
      client.invalidateQueries({ queryKey: ['dashboard'] }),
      // Yêu cầu giao đưa vào chuyến ngay khi tạo không còn chờ
      client.invalidateQueries({ queryKey: ['requirements'] }),
    ]),
  })
}

/** Tối ưu tuyến trên máy chủ — sinh A · B · C, chưa áp lên chuyến. */
export function useOptimizeBackendTripMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (options?: { onStatus?: (job: RouteOptimizationJobStatus) => void }) =>
      optimizeBackendTrip(tripId, options),
    onSuccess: () => client.invalidateQueries({ queryKey: ['trips', tripId] }),
  })
}

/**
 * Duyệt một đề xuất tuyến A · B · C. Lệnh này đổi thứ tự điểm giao và làm phương án xếp hàng lỗi thời như lệnh chốt thứ tự, nên làm mới cùng các
 * màn đó; bị từ chối (điểm giao vừa đổi ở nơi khác, kho vừa bắt đầu soạn) thì đọc lại chuyến để màn hết cũ.
 */
export function useApproveBackendRoutePlanMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: (planId: number) => approveBackendRoutePlan(planId),
    onSuccess: () => Promise.all(
      [['trips', tripId], ['trips', 'list'], ['dashboard'], ['warehouse']].map((queryKey) => client.invalidateQueries({ queryKey })),
    ),
    onError: () => void client.invalidateQueries({ queryKey: ['trips', tripId] }),
  })
}

export function useUpdateTripFrameMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (changes: TripFrameChanges) => updateTripFrame(tripId, changes),
    onSuccess: () => Promise.all([
      invalidateTrip(client, tripId),
      client.invalidateQueries({ queryKey: ['trips', 'list'] }),
    ]),
  })
}

/** Huỷ chuyến: đổi trạng thái ở chi tiết, danh sách và bảng điều khiển. */
export function useCancelTripMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (reason: string) => cancelTrip(tripId, reason),
    onSuccess: () => Promise.all([
      invalidateTrip(client, tripId),
      client.invalidateQueries({ queryKey: ['trips', 'list'] }),
    ]),
  })
}

/** Chi tiết chuyến của máy chủ (`GET /api/trips/{id}/detail`, `tripId` là mã số); cùng nhịp đọc lại với bản kho mẫu. */
export function useBackendTripDetailQuery(tripId: string) {
  return useQuery({
    queryKey: ['trips', tripId, 'backend-detail'], queryFn: () => fetchBackendTripDetail(tripId), enabled: tripId !== '',
    refetchInterval: (query) => pollInterval(query, liveTripRefetchInterval(query.state.data?.trip.status)), refetchOnWindowFocus: true,
  })
}

export function useTripDetailQuery(tripId: string) {
  // Chuyến đang xếp / đang giao: đọc lại theo nhịp 30 giây và khi focus lại cửa sổ (`live-trip-refresh.ts`)
  return useQuery({
    queryKey: ['trips', tripId, 'detail'], queryFn: () => fetchTripDetail(tripId), enabled: tripId !== '',
    refetchInterval: (query) => pollInterval(query, liveTripRefetchInterval(query.state.data?.status)), refetchOnWindowFocus: true,
  })
}


/**
 * Revision, nhật ký, người dùng cho thẻ Tiến trình. Kho và tài xế ghi tiến độ ở màn khác (không qua hook của màn này), nên đọc lại
 * mỗi lần mở chi tiết chuyến.
 */
export function useTripActivityQuery(tripId: string) {
  return useQuery({ queryKey: ['trips', tripId, 'activity'], queryFn: () => fetchTripActivity(tripId), enabled: tripId !== '', staleTime: 0 })
}

/** Khoá nằm dưới `['trips', tripId]` nên mọi mutation của chuyến và lần tối ưu mới đều làm mới danh sách này. */
export function useTripRevisionsQuery(tripId: string) {
  return useQuery({ queryKey: ['trips', tripId, 'revisions'], queryFn: () => fetchTripRevisions(tripId), enabled: tripId !== '' })
}

export function usePackagesQuery(tripId: string) {
  return useQuery({ queryKey: ['trips', tripId, 'packages'], queryFn: () => fetchPackages(tripId), enabled: tripId !== '' })
}

/**
 * Mọi thay đổi xe, điểm giao hay kiện đều đổi đầu vào tối ưu: làm mới cả chuyến, kiện và danh sách revision
 * (revision cũ thành lỗi thời theo `inputVersion`, D-31), và tổng kiện/khối lượng của bảng điều khiển (LM-052).
 */
function invalidateTrip(client: QueryClient, tripId: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: ['trips', tripId] }),
    client.invalidateQueries({ queryKey: ['dashboard'] }),
  ])
}

/** Thêm điểm giao tay cuối tuyến (FE-4b-04). */
export function useAddStopMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (stop: ManualStopInput) => addTripStop(tripId, stop),
    onSuccess: () => invalidateTrip(client, tripId),
  })
}

export function useRemoveStopMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (stopId: string) => removeTripStop(tripId, stopId),
    onSuccess: () => invalidateTrip(client, tripId),
  })
}

export function useSavePackageMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ pkg, overrideReason }: { pkg: CargoPackage; overrideReason?: string }) => savePackage(tripId, pkg, overrideReason),
    onSuccess: () => invalidateTrip(client, tripId),
  })
}

/** Nhập kiện từ file (LM-093): một lần ghi, làm mới chuyến, revision (lỗi thời) và bảng điều khiển như mọi thay đổi kiện. */
export function useImportPackagesMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ packages, overrideReason }: { packages: readonly CargoPackage[]; overrideReason?: string }) => importPackages(tripId, packages, overrideReason),
    onSuccess: () => invalidateTrip(client, tripId),
  })
}

export function useDeletePackageMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (packageId: string) => deletePackage(tripId, packageId),
    onSuccess: () => invalidateTrip(client, tripId),
  })
}

export function useDuplicatePackageMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (packageId: string) => duplicateTripPackage(tripId, packageId),
    onSuccess: () => invalidateTrip(client, tripId),
  })
}
