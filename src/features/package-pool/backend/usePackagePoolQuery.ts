import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { ListQuery, CargoListQuery } from './package-list-query'
import { downloadBlob } from '@/features/trips/download-file'
import {
  fetchPackages as fetchCargoPackages,
  fetchPackage as fetchCargoPackage,
  createPackage as createCargoPackage,
  createPackages as createCargoPackages,
  updatePackage as updateCargoPackage,
  updatePackagesBySourceCode,
  deletePackage as deleteCargoPackage,
  clearPackageFlag,
  fetchLabelsPdf,
  fetchPackageHistory,
  type CargoPackageInput,
  type LabelsPdfSource,
} from './packages-api'
import {
  fetchPackageTypes,
  savePackageType,
  deletePackageType,
  type PackageTypeInput,
} from './package-types-api'

import {
  previewCargoPackageImport,
  confirmCargoPackageImport,
  downloadCargoPackageImportTemplate,
} from './package-import-api'

/**
 * Hook Query của kho kiện (FE-3b-03) — component không gọi `package-pool-api.ts` trực tiếp (mục 9). Khoá `['package-pool', …]` không
 * mang người dùng: `AuthProvider` xoá cache lúc đổi người (FE-0-02). Trạng thái kiện đổi theo đơn và chuyến ở màn khác nên đọc lại mỗi
 * lần mở màn (`staleTime: 0`).
 */


export const PACKAGE_TYPES_KEY = ['package-types'] as const
export const PACKAGE_POOL_KEY = ['package-pool'] as const
export const CARGO_PACKAGES_KEY = ['cargo-packages'] as const


/**
 * Lấy danh sách loại kiện từ BE.
 * page bắt đầu từ 0.
 */
export function usePackageTypesQuery(
  page = 0,
  size = 25,
  query: ListQuery = {},
) {
  return useQuery({
    queryKey: [
      ...PACKAGE_TYPES_KEY,
      'list',
      page,
      size,
      query,
    ],
    queryFn: ({ signal }) => fetchPackageTypes(page, size, query, signal),
    placeholderData: keepPreviousData,
  })
}

/**
 * Tạo mới hoặc cập nhật loại kiện.
 */
export function useSavePackageTypeMutation() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: ({
      input,
      id,
    }: {
      input: PackageTypeInput
      id?: string
    }) => savePackageType(input, id),

    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: PACKAGE_TYPES_KEY,
      })
    },
  })
}

/**
 * Xóa loại kiện.
 */
export function useDeletePackageTypeMutation() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      deletePackageType(id),

    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: PACKAGE_TYPES_KEY,
      })
    },
  })
}


/** Tạo kiện đổi kho kiện, loại kiện (đếm kiện đang dùng) và yêu cầu giao (kiện để chọn). */
function refreshPool(client: QueryClient) {
  return Promise.all([PACKAGE_POOL_KEY, PACKAGE_TYPES_KEY, ['requirements']].map((queryKey) => client.invalidateQueries({ queryKey })))
}

/** Đọc và kiểm file — dạng mutation vì chạy theo lần chọn file, không phải dữ liệu nền của màn. */

/**
 * Gửi XLSX đến BE để xem trước.
 * API: POST /api/packages/import/preview
 */
export function usePreviewPackageImportMutation() {
  return useMutation({
    mutationFn: (file: File) =>
      previewCargoPackageImport(file),
  })
}

/**
 * Gửi lại XLSX gốc để BE lưu các kiện vào PostgreSQL.
 * API: POST /api/packages/import/confirm
 */
export type ConfirmPackageImportInput = {
  file: File
  deliveryRequirementId: string
}

export function useConfirmPackageImportMutation() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: ({
      file,
      deliveryRequirementId,
    }: ConfirmPackageImportInput) =>
      confirmCargoPackageImport(
        file,
        deliveryRequirementId,
      ),

    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: CARGO_PACKAGES_KEY,
        }),
        refreshPool(client),
      ])
    },
  })
}


/**
 * Tải mẫu XLSX chung từ BE.
 * API: GET /api/packages/import/template
 */
export function useDownloadImportTemplateMutation() {
  return useMutation({
    mutationFn: async () => {
      const blob =
        await downloadCargoPackageImportTemplate()

      downloadBlob(
        blob,
        'mau-nhap-kien-chung.xlsx',
      )
    },
  })
}


/**
 * Danh sách CargoPackage từ BE.
 * page bắt đầu từ 0.
 */
export function useCargoPackagesQuery(
  page = 0,
  size = 25,
  query: CargoListQuery = {},
) {
  return useQuery({
    queryKey: [
      ...CARGO_PACKAGES_KEY,
      'list',
      page,
      size,
      query,
    ],
    queryFn: ({ signal }) => fetchCargoPackages(page, size, query, signal),
    // Đổi trang, lọc, sắp xếp: giữ dòng cũ (mờ, không bấm được) tới khi trang mới về
    placeholderData: keepPreviousData,
    staleTime: 0,
  })
}

/**
 * Chi tiết một kiện từ BE.
 */
export function useCargoPackageQuery(id: string | null) {
  return useQuery({
    queryKey: [
      ...CARGO_PACKAGES_KEY,
      'detail',
      id,
    ],
    queryFn: () => fetchCargoPackage(id!),
    enabled: id !== null,
    staleTime: 0,
  })
}

/**
 * Tạo kiện mới trong PostgreSQL.
 */
export function useCreateCargoPackageMutation() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: (input: CargoPackageInput) =>
      createCargoPackage(input),

    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: CARGO_PACKAGES_KEY,
      })
    },
  })
}


/**
 * Tạo một hoặc nhiều kiện thủ công trong PostgreSQL.
 * API: POST /api/packages/batch
 *
 * Trả về danh sách kiện vật lý đã tạo,
 * mỗi kiện có ID và QR token riêng.
 */
export function useCreateCargoPackagesMutation() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: (input: CargoPackageInput) =>
      createCargoPackages(input),

    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: CARGO_PACKAGES_KEY,
        }),
        refreshPool(client),
      ])
    },
  })
}


/**
 * Cập nhật kiện.
 */
export function useUpdateCargoPackageMutation() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string
      input: CargoPackageInput
    }) => updateCargoPackage(id, input),

    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: CARGO_PACKAGES_KEY,
      })
    },
  })
}

/**
 * Sửa thông số mọi kiện cùng mã kiện gốc lúc tạo; không đổi mã từng kiện.
 */
export function useUpdateCargoPackagesBySourceMutation() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: ({
      sourcePackageCode,
      input,
    }: {
      sourcePackageCode: string
      input: CargoPackageInput
    }) => updatePackagesBySourceCode(sourcePackageCode, input),

    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: CARGO_PACKAGES_KEY,
        }),
        refreshPool(client),
      ])
    },
  })
}

/**
 * Điều phối viên gỡ cờ thiếu / hỏng của kiện: kiện lại vào được yêu cầu giao, chuyến; yêu cầu giao đọc lại (giao thiếu).
 */
export function useClearPackageFlagMutation() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => clearPackageFlag(id),

    onSuccess: async () => {
      await Promise.all([CARGO_PACKAGES_KEY, PACKAGE_POOL_KEY, ['requirements']].map((queryKey) => client.invalidateQueries({ queryKey })))
    },
  })
}

/**
 * Xóa kiện.
 */
export function useDeleteCargoPackageMutation() {
  const client = useQueryClient()

  return useMutation({
    retry: false,
    mutationFn: (id: string) => deleteCargoPackage(id),
    onSuccess: async (_data, id) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: [...CARGO_PACKAGES_KEY, 'list'] }),
        // Do not refetch a deleted detail before its confirmation can close the panel.
        client.invalidateQueries({ queryKey: [...CARGO_PACKAGES_KEY, 'detail', id], refetchType: 'none' }),
        client.invalidateQueries({ queryKey: PACKAGE_POOL_KEY }),
        client.invalidateQueries({ queryKey: ['requirements'] }),
      ])
    },
  })
}

/** Lịch sử một kiện, dưới khoá của kiện: sửa kiện, gỡ cờ làm mới cả lịch sử. */
export function usePackageHistoryQuery(id: string) {
  return useQuery({
    queryKey: [...CARGO_PACKAGES_KEY, id, 'history'],
    queryFn: () => fetchPackageHistory(id),
    staleTime: 0,
  })
}

/**
 * File PDF nhãn của trang in nhãn. `null`: không có kiện nào để in, không gọi máy chủ. Mỗi lần mở trang dựng lại (`staleTime: 0`) vì
 * kiện của chuyến đổi theo yêu cầu giao; không thử lại khi máy chủ từ chối (chuyến chưa có kiện, quá số kiện).
 */
export function useLabelsPdfQuery(source: LabelsPdfSource | null) {
  return useQuery({
    queryKey: [...PACKAGE_POOL_KEY, 'labels-pdf', source === null ? null : 'tripId' in source ? { trip: source.tripId } : { ids: source.packageIds.join(',') }],
    queryFn: () => fetchLabelsPdf(source ?? { packageIds: [] }),
    enabled: source !== null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
}
