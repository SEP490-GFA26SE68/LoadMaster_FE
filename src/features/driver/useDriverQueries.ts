import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import { pollInterval } from '@/lib/polling'
import { useAuth } from '@/features/auth/AuthProvider'
import type { DeliveryIssueInput, ManualConfirmInput } from '@/lib/mock-db'
import type { CargoTraits } from '@/types/cargo-traits'
import {
  arriveAtStop,
  completeStop,
  confirmUnloadByQr,
  confirmUnloadStop,
  confirmUnloadManually,
  DRIVER_CAPABILITIES,
  fetchDriverLoadPlan,
  fetchDriverStopScreen,
  fetchDriverStopTimes,
  fetchDriverTripLabels,
  fetchDriverTripMonitoring,
  fetchDriverTrip,
  fetchMyTrips,
  reportDeliveryIssue,
  startDelivery,
  type DriverCapabilities,
  type UnloadVerifyInput,
} from './driver-api'

/** Màn tài xế làm được gì với nguồn dữ liệu đang dùng (kho mẫu hay backend): component đọc ở đây để ẩn phần chưa có (D-20). */
export function useDriverCapabilities(): DriverCapabilities {
  return DRIVER_CAPABILITIES
}

/**
 * Dữ liệu màn tài xế qua TanStack Query — component không gọi `driver-api.ts` trực tiếp (mục 9). Khoá nằm dưới `['trips']` nên mọi
 * ghi vào chuyến ở màn khác cũng làm mới màn này. `staleTime: 0`: mở lại màn luôn đọc tiến độ mới nhất trong kho.
 */
export function useMyTripsQuery() {
  const { user } = useAuth()
  const [openedAt] = useState(() => Date.now())
  // Người đăng nhập nằm trong khoá: đổi tài khoản không dùng lại danh sách của người trước
  return useQuery({
    queryKey: ['trips', 'driver', 'mine', user?.id ?? null], queryFn: fetchMyTrips, staleTime: 0, retry: false,
    refetchIntervalInBackground: false,
    refetchInterval: query => DRIVER_CAPABILITIES.backend && query.state.status !== 'error' &&
      Date.now() - openedAt < 20 * 60_000 && (query.state.data?.preparing.length ?? 0) > 0 ? 10_000 : false,
  })
}

function tripKey(tripId: string) {
  return ['trips', 'driver', 'trip', tripId] as const
}

export function useDriverTripQuery(tripId: string) {
  return useQuery({ queryKey: tripKey(tripId), queryFn: () => fetchDriverTrip(tripId), staleTime: 0 })
}

/** Màn điểm giao theo backend: dưới `['trips']` nên mỗi lần dỡ, hoàn tất điểm (`refreshAfterWrite`) đọc lại điểm đang giao. */
export function useDriverStopScreenQuery(tripId: string) {
  return useQuery({ queryKey: [...tripKey(tripId), 'stop-screen'], queryFn: () => fetchDriverStopScreen(tripId), staleTime: 0 })
}

/**
 * Vị trí xe và giờ đến dự kiến trực tiếp của chuyến Đang vận chuyển (FE-6-09). Đọc lại theo `refreshMs` kho trả — lúc có điểm vị trí kế
 * tiếp; chuyến hết chạy thì `refreshMs` là `null`, hết nhịp. `enabled` tắt khi màn không cần (chưa xuất phát, chưa có tuyến, đã đến điểm):
 * không có hẹn giờ riêng, gỡ màn là hết nhịp.
 */
export function useDriverTripMonitoringQuery(tripId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...tripKey(tripId), 'monitoring'],
    queryFn: () => fetchDriverTripMonitoring(tripId),
    enabled,
    staleTime: 0,
    refetchInterval: (query) => pollInterval(query, query.state.data?.refreshMs),
  })
}

/**
 * Ghi của tài xế đổi trạng thái chuyến ở mọi màn: chuyến, bảng điều khiển, đội xe (xe hết chạy khi chuyến hoàn thành, D-53). Chỉ chờ
 * khoá của màn tài xế (`['trips', 'driver']`): mutation xong khi màn đã đọc lại. Khoá chuyến của màn khác, bảng điều khiển và đội xe chỉ
 * bị đánh dấu cũ rồi đọc lại ngầm, để mỗi lần quét dỡ không phải chờ chúng.
 */
function refreshAfterWrite(client: QueryClient, except?: (key: readonly unknown[]) => boolean) {
  const keep = (key: readonly unknown[]) => !except?.(key)
  void client.invalidateQueries({ queryKey: ['trips'], predicate: (query) => !isDriverKey(query.queryKey) && keep(query.queryKey) })
  for (const queryKey of [['dashboard'], ['vehicles']]) void client.invalidateQueries({ queryKey })
  return client.invalidateQueries({ queryKey: ['trips', 'driver'], predicate: (query) => keep(query.queryKey) })
}

function isDriverKey(key: readonly unknown[]): boolean {
  return key[0] === 'trips' && key[1] === 'driver'
}

/** Khoá phương án đã xếp của khung 3D tài xế (`useDriverLoadPlanQuery`). */
function isLoadPlanKey(key: readonly unknown[]): boolean {
  return key.length === 5 && key[0] === 'trips' && key[1] === 'driver' && key[4] === 'load-plan'
}

export function useStartDeliveryMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({ mutationFn: () => startDelivery(tripId), onSettled: () => refreshAfterWrite(client) })
}

/** Tài xế bấm "Đã đến" ở điểm `stopNumber` (FE-6-06). */
export function useArriveMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({ mutationFn: (stopNumber: number) => arriveAtStop(tripId, stopNumber), onSettled: () => refreshAfterWrite(client) })
}

export function useReportIssueMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (issue: DeliveryIssueInput) => reportDeliveryIssue(tripId, issue),
    onSettled: () => refreshAfterWrite(client),
  })
}

export function useCompleteStopMutation(tripId: string) {
  const client = useQueryClient()
  // Hoàn tất điểm không đổi kiện trên xe (chỉ dỡ mới đổi), nên không đọc lại phương án đã xếp: hoàn tất điểm cuối thì chuyến đã giao xong
  // và máy chủ không còn trả phương án — đọc lại là một lượt 404 thừa trước khi màn sang "Đã giao xong chuyến".
  return useMutation({ mutationFn: (stopNumber: number) => completeStop(tripId, stopNumber), onSettled: () => refreshAfterWrite(client, isLoadPlanKey) })
}

// Review 1 (LM-104): quét QR khi dỡ

export function useDriverTripLabelsQuery(tripId: string) {
  // Ngoài khoá `['trips']`: nhãn không đổi khi đang giao (chuyến đã khoá), mỗi lần ghi dỡ không phải đọc lại — và lượt ghi không phải
  // chờ lần đọc lại đó trước khi xong
  // Backend chưa có nhãn của chuyến cho tài xế: chỉ kho mẫu đọc
  return useQuery({ queryKey: ['driver', 'labels', tripId], queryFn: () => fetchDriverTripLabels(tripId), enabled: tripId !== '' && !DRIVER_CAPABILITIES.backend })
}

/** Đối chiếu bằng nhãn (quét hoặc gõ mã) để ghi dỡ một kiện ở điểm `stopNumber` (điểm hiện tại). Trả mã instance vừa ghi. */
export function useConfirmUnloadByQrMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({ mutationFn: (input: UnloadVerifyInput) => confirmUnloadByQr(tripId, input), onSettled: () => refreshAfterWrite(client) })
}

/** Dỡ hết kiện còn lại của điểm hiện tại từ một nhãn. */
export function useConfirmUnloadStopMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({ mutationFn: (input: UnloadVerifyInput) => confirmUnloadStop(tripId, input), onSettled: () => refreshAfterWrite(client) })
}

/** Xác nhận tay một kiện ở điểm hiện tại (mức 3, FE-6-03): ghi "đã dỡ" kèm xác nhận tay chờ điều phối viên duyệt. */
export function useConfirmUnloadManuallyMutation(tripId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ stopNumber, input }: { stopNumber: number; input: ManualConfirmInput }) => confirmUnloadManually(tripId, stopNumber, input),
    onSettled: () => refreshAfterWrite(client),
  })
}

// Nguồn backend: phương án đã xếp và giờ đến các điểm (kho mẫu đọc cả hai từ `useDriverTripQuery`)

/** Phương án kho đã xếp cho khung 3D "Xem vị trí hàng": dưới khoá chuyến nên mỗi lần dỡ đọc lại kiện còn trên xe. */
export function useDriverLoadPlanQuery(tripId: string) {
  return useQuery({ queryKey: [...tripKey(tripId), 'load-plan'], queryFn: () => fetchDriverLoadPlan(tripId), enabled: DRIVER_CAPABILITIES.backend && tripId !== '', staleTime: 0 })
}

/**
 * Loại hàng và bao bì của một kiện theo phương án đã xếp: danh sách kiện của điểm giao (`current-stop`) chưa mang hai trường đó. Cùng truy
 * vấn với khung 3D nên không thêm lượt gọi nào; chưa có phương án, hay kiện không nằm trong đó, thì không có gì để ghi.
 */
export function useLoadedCargoTraits(tripId: string): (packageId: string) => Pick<CargoTraits, 'handlingClass' | 'packagingKind'> {
  const { data } = useDriverLoadPlanQuery(tripId)
  const byPackage = useMemo(() => new Map(data?.placements.map(({ packageId, handlingClass, packagingKind }) => [packageId, { handlingClass, packagingKind }])), [data])
  return useCallback((packageId) => byPackage.get(packageId) ?? {}, [byPackage])
}

/** Giờ đến và hạn giao các điểm theo máy chủ; đọc lại theo `refreshMs` máy chủ trả khi chuyến Đang vận chuyển, không thì hết nhịp. */
export function useDriverStopTimesQuery(tripId: string) {
  return useQuery(stopTimesOptions(tripId))
}

function stopTimesOptions(tripId: string) {
  return queryOptions({
    queryKey: [...tripKey(tripId), 'stop-times'],
    queryFn: () => fetchDriverStopTimes(tripId),
    enabled: DRIVER_CAPABILITIES.backend && tripId !== '',
    staleTime: 0,
    refetchInterval: (query) => pollInterval(query, query.state.data?.refreshMs),
  })
}
