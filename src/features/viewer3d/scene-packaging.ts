import type { PackagingKind } from '@/types/packaging-kind'

/** Kiểu bề mặt khung 3D vẽ cho kiện. */
export type Packaging = 'carton' | 'pallet' | 'crate'

/** Bề mặt khung 3D vẽ cho từng loại bao bì. Thùng xốp và bao mềm chưa có mặt riêng nên dùng mặt mặc định. */
const SURFACE: Readonly<Record<PackagingKind, Packaging>> = {
  CARTON_3PLY: 'carton',
  CARTON_5PLY: 'carton',
  WOOD_CRATE: 'crate',
  PALLET: 'pallet',
  FOAM_BOX: 'carton',
  SOFT_BAG: 'carton',
}

/** Bề mặt của một kiện theo bao bì đã khai; chưa khai là mặt mặc định của mọi kiện. Chỗ duy nhất đổi bao bì sang bề mặt. */
export function packagingSurface(kind: PackagingKind | undefined): Packaging {
  return kind === undefined ? 'carton' : SURFACE[kind]
}
