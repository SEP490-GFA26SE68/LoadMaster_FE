import { deadlineStatus } from '@/domain/routing'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import type { StopEta } from './stop-state'
import type { StopItem } from './trip-summary'
import type { TripStopApiResponse } from './trips-backend-api'

/** Điểm giao theo lượt giao máy chủ đang lưu. */
function bySequence(stops: readonly TripStopApiResponse[]): TripStopApiResponse[] {
  return [...stops].sort((a, b) => a.stopSequence - b.stopSequence)
}

/** Toạ độ của điểm, chỉ khi máy chủ có đủ cả hai số. */
function coordinatesOf({ latitude: lat, longitude: lng }: TripStopApiResponse): { lat: number; lng: number } | null {
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
}

/**
 * Điểm giao của máy chủ thành dòng của sơ đồ tuyến, theo lượt giao đang lưu. Trường máy chủ không có (toạ độ, hạn giao, số kiện) thì
 * vắng hẳn để màn không vẽ. `unnamed` là chữ cho điểm không có cả tên lẫn địa chỉ.
 */
export function serverStopRows(stops: readonly TripStopApiResponse[], unnamed: string): StopItem[] {
  return bySequence(stops).map((stop, index) => {
    const deadline = isoFromBackendOrNull(stop.deadline)
    return {
      id: String(stop.id),
      name: stop.stopName || stop.address || unnamed,
      address: stop.address ?? '',
      number: index + 1,
      ...coordinatesOf(stop),
      ...(deadline === null ? {} : { deadline }),
    }
  })
}

/** Giờ đến kế hoạch của từng điểm; điểm chưa có giờ (thứ tự chưa có tuyến) thì không có dòng nào. Mức hạn chỉ khi điểm có hạn giao. */
export function serverStopEtas(stops: readonly TripStopApiResponse[]): Map<string, StopEta> {
  const etas = new Map<string, StopEta>()
  for (const stop of bySequence(stops)) {
    const eta = isoFromBackendOrNull(stop.plannedArrival)
    if (eta === null) continue
    const stopId = String(stop.id)
    const deadline = isoFromBackendOrNull(stop.deadline)
    etas.set(stopId, { stopId, eta, ...(deadline === null ? {} : { deadlineStatus: deadlineStatus(eta, deadline) }) })
  }
  return etas
}
