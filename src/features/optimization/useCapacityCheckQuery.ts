import { useQuery } from '@tanstack/react-query'
import { fetchCapacityCheck } from './capacity-check-api'

/**
 * Kiểm sức chở của chuyến (máy chủ), dưới khoá của chuyến để mọi lệnh ghi của chuyến (đổi xe, đưa / gỡ yêu cầu giao) làm mới nó.
 * `tripId` là mã số của máy chủ; rỗng thì không đọc.
 */
export function useCapacityCheckQuery(tripId: string) {
  return useQuery({ queryKey: ['trips', tripId, 'capacity-check'], queryFn: () => fetchCapacityCheck(tripId), enabled: tripId !== '', staleTime: 0 })
}
