import { useMemo } from 'react'
import type { VehicleConfig } from '@/domain/models'
import type { BackendTripDetail } from '@/features/trips/trips-api'
import type { RunInputs } from './BackendRunProgress'
import { runInputsOf } from './run-inputs'
import { useRunVehicle } from './useRunVehicleQuery'

/**
 * Đầu vào của lần chạy cho hộp chạy tối ưu. Màn giữ hộp đọc xe ở đây (chỉ khi hộp mở) và gộp một lần: màn vẽ lại vì chuyện khác thì phần
 * hình nhận đúng object cũ nên đứng yên.
 */
export function useRunInputs(detail: BackendTripDetail | undefined, creditCost: number | null, enabled: boolean): { inputs: RunInputs | undefined; vehicle: VehicleConfig | null } {
  const trip = detail?.trip
  const stopCount = detail?.stops.length ?? 0
  const vehicle = useRunVehicle(trip?.vehicleId ? String(trip.vehicleId) : null, enabled)
  const inputs = useMemo(() => (trip === undefined ? undefined : runInputsOf(trip, stopCount, { creditCost, vehicle })), [trip, stopCount, creditCost, vehicle])
  return { inputs, vehicle }
}
