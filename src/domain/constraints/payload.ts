import { gt, roundKg } from '@/domain/geometry'
import type { CargoPackage, VehicleConfig } from '@/domain/models'
import type { ConstraintIssue } from './issues'

/** Spec 7.3: tổng `weightKg × quantity`, làm tròn 0,01 kg một lần ở đây để số so sánh đúng bằng số báo ra. */
function totalWeightKg(packages: readonly CargoPackage[]): number {
  return roundKg(packages.reduce((sum, { weightKg, quantity }) => sum + weightKg * quantity, 0))
}

/**
 * Spec 7.3: tổng mọi kiện vượt `maxPayloadKg` là cảnh báo `PAYLOAD_EXCEEDED` — vẫn cho tối ưu, phương án ra thiếu kiện và không
 * duyệt được. `totalKg`, `overKg` làm tròn 0,01 kg.
 */
export function checkPayload(packages: readonly CargoPackage[], vehicle: VehicleConfig): ConstraintIssue[] {
  const { maxPayloadKg } = vehicle
  // Tải trọng ≤ 0 là lỗi nhập của xe (DIMENSION_NOT_POSITIVE ở validateVehicle), không kéo theo lỗi tải
  if (!gt(maxPayloadKg, 0)) return []
  const totalKg = totalWeightKg(packages)
  if (!gt(totalKg, maxPayloadKg)) return []
  return [{ code: 'PAYLOAD_EXCEEDED', severity: 'warning', params: { totalKg, maxPayloadKg, overKg: roundKg(totalKg - maxPayloadKg) } }]
}
