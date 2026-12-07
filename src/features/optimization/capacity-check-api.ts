/**
 * Lớp mạng của kiểm sức chở (nhóm `trips` nối backend):
 *   fetchCapacityCheck → GET /api/trips/{tripId}/capacity-check
 * `tripId` là mã số của máy chủ. Máy chủ cũ chưa có endpoint (404) thì trả `null`: màn không hiện gì.
 */

import { api, isApiError } from '@/lib/api-client'
import { capacityCheckOf, type CapacityCheck } from './capacity-check'

// GET /api/trips/{tripId}/capacity-check
export async function fetchCapacityCheck(tripId: string): Promise<CapacityCheck | null> {
  try {
    return capacityCheckOf(await api().get<unknown>(`/api/trips/${encodeURIComponent(tripId)}/capacity-check`))
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null
    throw error
  }
}
