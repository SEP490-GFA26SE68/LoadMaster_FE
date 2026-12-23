import { gt } from '@/domain/geometry'
import type { CargoPackage } from '@/domain/models'

/**
 * Luật xếp chồng của một kiện theo cách người dùng nhập: có phải **hàng dễ vỡ** không, và **tải trên tối đa** (kg) — để trống là không
 * giới hạn, 0 là không đặt gì lên trên. Model của Spec giữ ba trường (`fragilityLevel`, `stackable`, `maxTopLoadKg`); hai hàm ở đây là
 * chỗ đổi qua lại duy nhất.
 */
export type StackingFields = Pick<CargoPackage, 'fragilityLevel' | 'stackable' | 'maxTopLoadKg'>

/** Tải trên "không giới hạn": model Spec bắt buộc có số, nên để trống ghi thành số này (cao hơn tải trọng của mọi xe). */
export const UNLIMITED_TOP_LOAD_KG = 50_000

/** Dễ vỡ là mức `HIGH`; ba mức thấp hơn của dữ liệu cũ là hàng thường. */
export function isFragile(pkg: Pick<CargoPackage, 'fragilityLevel'>): boolean {
  return pkg.fragilityLevel === 'HIGH'
}

/** Ô nhập → ba trường của Spec. Hàng dễ vỡ thì không đặt gì lên trên, bất kể tải trên. */
export function stackingOf({ fragile, topLoadKg }: { readonly fragile: boolean; readonly topLoadKg: number | null }): StackingFields {
  if (fragile) return { fragilityLevel: 'HIGH', stackable: false, maxTopLoadKg: 0 }
  const maxTopLoadKg = topLoadKg ?? UNLIMITED_TOP_LOAD_KG
  return { fragilityLevel: 'NONE', stackable: gt(maxTopLoadKg, 0), maxTopLoadKg }
}

/** Ba trường của Spec → tải trên của ô nhập: `null` là không giới hạn, 0 là không đặt gì lên trên. */
export function topLoadOf(pkg: StackingFields): number | null {
  if (isFragile(pkg) || !pkg.stackable) return 0
  return pkg.maxTopLoadKg >= UNLIMITED_TOP_LOAD_KG ? null : pkg.maxTopLoadKg
}
