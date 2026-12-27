import type { VehicleConfig } from '@/domain/models'
import type { BackendTripDetail } from '@/features/trips/trips-api'
import type { IsoSize } from '@/lib/isometric'
import type { RunInputs } from './BackendRunProgress'
import type { OptimizationCredit } from './optimization-api'

/**
 * Đầu vào thật của một lần chạy từ Chi tiết chuyến của máy chủ, cho hộp chạy (Thiết lập tối ưu, chạy lại ở màn So sánh): số kiện (máy chủ
 * cũ không trả thì bỏ), số điểm giao, xe kèm lòng thùng, và credit của lần chạy khi nơi gọi biết.
 */
export function runInputsOf(
  trip: BackendTripDetail['trip'],
  stopCount: number,
  { creditCost = null, vehicle = null }: { creditCost?: number | null; vehicle?: VehicleConfig | null } = {},
): RunInputs {
  const name = [trip.vehicleName?.trim(), trip.licensePlate?.trim()].filter(Boolean).join(' · ')
  return {
    packageCount: typeof trip.packageCount === 'number' ? trip.packageCount : null,
    stopCount,
    vehicleName: name === '' ? null : name,
    vehicleSize: vehicleSizeOf(vehicle),
    creditCost,
  }
}

/** Lòng thùng của xe theo mét; `null` khi chưa đọc được xe hay xe chưa khai đủ ba chiều. */
export function vehicleSizeOf(vehicle: VehicleConfig | null): IsoSize | null {
  if (vehicle === null) return null
  const size = { length: vehicle.innerLengthCm / 100, width: vehicle.innerWidthCm / 100, height: vehicle.innerHeightCm / 100 }
  return size.length > 0 && size.width > 0 && size.height > 0 ? size : null
}

/** Credit một lần chạy tốn; gói không giới hạn hay chưa đọc được thì `null` — hộp chạy bỏ dòng đó. */
export function runCreditCost(credit: OptimizationCredit | undefined): number | null {
  return credit === undefined || credit.unlimited || credit.cost <= 0 ? null : credit.cost
}
