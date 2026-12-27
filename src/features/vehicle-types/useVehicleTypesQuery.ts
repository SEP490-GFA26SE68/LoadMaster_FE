import { skipToken, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { VehicleTypeInput } from '@/lib/mock-db'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import {
  deleteVehicleType,
  fetchVehicleAssignmentRows,
  fetchVehicleBodyStyle,
  fetchVehicleTypes,
  saveVehicleType,
  setVehicleType,
} from './vehicle-types-api'

/**
 * Hook Query của loại xe (LM-104). Khoá riêng `['vehicle-types']` — không dưới `['vehicles', id]` để không va mã xe. Xe lấy giới hạn
 * tải trục và độ lệch trọng tâm từ loại đang gắn (FE-5b-01): sửa loại hoặc đổi loại của xe làm xe và phương án của chuyến đổi theo, nên
 * hai lần ghi đó làm mới cả `['vehicles']` và `['trips']`. Kiểu thân xe của một xe nằm dưới cùng khoá `['vehicle-types']` nên sửa
 * loại hay đổi loại của xe làm khung 3D đang mở vẽ lại theo kiểu mới.
 */

const KEY = ['vehicle-types'] as const

function refreshLimits(client: QueryClient) {
  return Promise.all([KEY, ['vehicles'], ['trips']].map((queryKey) => client.invalidateQueries({ queryKey })))
}

/** `staleTime: 0`: tên xe và danh sách xe đổi ở màn Đội xe, mở màn là đọc lại. */
export function useVehicleTypesQuery() {
  return useQuery({ queryKey: [...KEY, 'list'], queryFn: fetchVehicleTypes, staleTime: 0 })
}

/** Mọi xe của đội kèm loại đang gắn — bảng "Gắn loại cho xe". */
export function useVehicleAssignmentRowsQuery() {
  return useQuery({ queryKey: [...KEY, 'vehicles'], queryFn: fetchVehicleAssignmentRows, staleTime: 0 })
}

/**
 * Kiểu thân xe của loại đang gắn với xe đang vẽ — prop `vehicleBodyStyle` của khung 3D; `undefined` khi xe chưa gắn loại hay loại để
 * tự chọn (khung 3D tự chọn dáng theo kích thước). `settled`: lần đọc đầu đã xong (kể cả lỗi) — màn chờ nó rồi mới dựng khung 3D, để xe
 * không vẽ dáng tự chọn rồi đổi dáng ngay sau đó. Xe chưa có mã (form thêm xe) thì không đọc gì.
 */
export function useVehicleBodyStyle(vehicleId: string | undefined): { bodyStyle: VehicleBodyStyle | undefined; settled: boolean } {
  const query = useQuery({
    queryKey: [...KEY, 'body-style', vehicleId ?? null],
    queryFn: vehicleId === undefined ? skipToken : () => fetchVehicleBodyStyle(vehicleId),
    staleTime: 0,
  })
  return { bodyStyle: query.data ?? undefined, settled: vehicleId === undefined || !query.isPending }
}

export function useSaveVehicleTypeMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ input, id }: { input: VehicleTypeInput; id?: string }) => saveVehicleType(input, id),
    onSuccess: () => refreshLimits(client),
  })
}

export function useDeleteVehicleTypeMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: (id: string) => deleteVehicleType(id), onSuccess: () => client.invalidateQueries({ queryKey: KEY }) })
}

export function useSetVehicleTypeMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ vehicleId, vehicleTypeId }: { vehicleId: string; vehicleTypeId: string | null }) => setVehicleType(vehicleId, vehicleTypeId),
    onSuccess: () => refreshLimits(client),
  })
}
