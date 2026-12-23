import { isFragile, topLoadOf } from '@/domain/cargo'
import { effectiveOrientations } from '@/domain/geometry'
import type { CargoPackage } from '@/domain/models'

/** Mã chip "Yêu cầu" của bảng kiện (V2) — UI dịch qua `trips.packages.req.<mã>`. */
export type PackageRequirement = 'fragile' | 'upright' | 'noStack' | 'anyOrientation'

/** Tổng số hướng đặt của Spec (LWH … HWL). */
const ALL_ORIENTATIONS = 6

/**
 * Yêu cầu xếp của một kiện, theo thứ tự quan trọng khi xếp: dễ vỡ, giữ đứng, không đặt gì lên trên (hàng dễ vỡ đã nói điều đó), rồi "được xoay" khi mọi hướng
 * đều cho phép (không có ràng buộc hướng nào). Chỉ suy từ trường của kiện, không có số nào ngoài dữ liệu.
 */
export function packageRequirements(pkg: CargoPackage): PackageRequirement[] {
  const requirements: PackageRequirement[] = []
  if (isFragile(pkg)) requirements.push('fragile')
  if (pkg.keepUpright) requirements.push('upright')
  if (!isFragile(pkg) && topLoadOf(pkg) === 0) requirements.push('noStack')
  if (effectiveOrientations(pkg).length === ALL_ORIENTATIONS) requirements.push('anyOrientation')
  return requirements
}
