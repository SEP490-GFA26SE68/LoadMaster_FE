import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import {
  fetchNewTripVehicleSuggestions,
  fetchTripVehicleSuggestions,
  probeVehicleSuggestions,
  type NewTripSuggestionInput,
} from './vehicle-suggestions-api'

/**
 * Hook Query của gợi ý xe (Review 3 giai đoạn 5). Lần xếp thử của máy chủ tốn vài giây nên không tự thử lại khi lỗi (`retry: false`): màn có
 * nút thử lại. Gợi ý của một chuyến nằm dưới `['trips', tripId]` — gán, gỡ yêu cầu giao, đổi xe làm mới nó; gợi ý của chuyến chưa tạo nằm
 * riêng, khoá theo kho và đúng thứ tự yêu cầu giao.
 */

/** Máy chủ đã có gợi ý xe cho màn lập chuyến chưa; hỏi một lần mỗi phiên. */
export function useVehicleSuggestionsSupportQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['vehicle-suggestions', 'support'],
    queryFn: probeVehicleSuggestions,
    enabled,
    staleTime: Infinity,
    retry: false,
  })
}

/**
 * Gợi ý xe cho chuyến chưa tạo; `input` `null` (chưa chọn kho hay yêu cầu giao nào) thì không gọi. Khoá đổi (đổi kho, danh sách hay thứ tự yêu
 * cầu) thì TanStack Query huỷ lượt gọi cũ qua `signal`.
 */
export function useNewTripVehicleSuggestionsQuery(input: NewTripSuggestionInput | null) {
  return useQuery({
    queryKey: ['vehicle-suggestions', 'new', input?.originWarehouseId ?? '', ...(input?.requirementIds ?? [])],
    queryFn: ({ signal }) => fetchNewTripVehicleSuggestions(input!, signal),
    enabled: input !== null,
    staleTime: 0,
    retry: false,
  })
}

/** Gợi ý xe cho chuyến đã có; `null` là máy chủ chưa có gợi ý dạng mới. */
export function useTripVehicleSuggestionsQuery(tripId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['trips', tripId, 'vehicle-suggestions'],
    queryFn: ({ signal }) => fetchTripVehicleSuggestions(tripId, signal),
    enabled: enabled && tripId !== '',
    staleTime: 0,
    retry: false,
  })
}

/**
 * Khoá đã đứng yên `delayMs` (người dùng dừng tay): đổi liên tục thì chỉ khoá cuối được trả; lần vẽ đầu trả ngay. Nơi gọi dựng lại giá trị từ
 * khoá (chuỗi JSON), nên đồng hồ chỉ đặt lại khi nội dung đổi, không theo từng lần vẽ.
 */
export function useSettledKey(key: string, delayMs: number): string {
  const [settled, setSettled] = useState(key)
  useEffect(() => {
    if (settled === key) return
    const timer = setTimeout(() => setSettled(key), delayMs)
    return () => clearTimeout(timer)
  }, [key, settled, delayMs])
  return settled
}
