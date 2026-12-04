import type { BackendTripDetail } from '@/features/trips/trips-api'
import type { RunInputs } from './BackendRunProgress'

/**
 * Đầu vào thật của một lần chạy từ Chi tiết chuyến của máy chủ, cho hộp chạy (Thiết lập tối ưu, chạy lại ở màn So sánh): số kiện (máy chủ
 * cũ không trả thì bỏ), số điểm giao, xe.
 */
export function runInputsOf(trip: BackendTripDetail['trip'], stopCount: number): RunInputs {
  const vehicle = [trip.vehicleName?.trim(), trip.licensePlate?.trim()].filter(Boolean).join(' · ')
  return {
    packageCount: typeof trip.packageCount === 'number' ? trip.packageCount : null,
    stopCount,
    vehicleName: vehicle === '' ? null : vehicle,
  }
}
