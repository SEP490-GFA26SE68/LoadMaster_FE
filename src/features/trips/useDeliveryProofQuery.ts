import { useQuery } from '@tanstack/react-query'
import { pollInterval } from '@/lib/polling'
import { fetchDeliveryProofs, fetchProofImage } from './delivery-proof-api'
import { LIVE_TRIP_REFRESH_MS } from './live-trip-refresh'

/** `live`: chuyến đang giao — tài xế còn ghi thêm bằng chứng nên đọc lại theo nhịp của Chi tiết chuyến. */
export function useDeliveryProofsQuery(tripId: string, live: boolean) {
  return useQuery({
    queryKey: ['trips', tripId, 'proofs'],
    queryFn: () => fetchDeliveryProofs(tripId),
    staleTime: 0,
    refetchInterval: (query) => pollInterval(query, live && LIVE_TRIP_REFRESH_MS),
    refetchOnWindowFocus: live,
  })
}

/** Ảnh không đổi theo mã file (thay bằng chứng là file mới) nên đọc một lần. */
export function useProofImageQuery(tripId: string, fileId: string) {
  return useQuery({
    queryKey: ['trips', tripId, 'proof-image', fileId],
    queryFn: () => fetchProofImage(tripId, fileId),
    staleTime: Infinity,
  })
}
