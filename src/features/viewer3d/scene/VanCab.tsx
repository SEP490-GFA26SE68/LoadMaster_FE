import { useMemo } from 'react'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'
import { vanGlass } from './van-glass'
import { vanSkin } from './van-skin'
import { vanSurface } from './van-surface'
import { VehicleSkin } from './VehicleSkin'

/**
 * Thân trước của van: vỏ sơn mặt cong (mũi, nóc cabin, hông tới hết thân dưới) và kính, hai draw như cabin xe tải (`TruckCabin`). Bản đủ
 * nhìn qua kính thấy ghế, vô lăng (`van-interior.ts`). Phần vỏ quanh lòng thùng do `VanBody` vẽ.
 */
export function VanCab({ layout, length, width, height, materials, shadows, simple }: {
  layout: TruckLayout; length: number; width: number; height: number; materials: SceneMaterials; shadows: boolean; simple: boolean
}) {
  const shape = layout.van!
  const surface = useMemo(() => vanSurface(shape, width, height), [shape, width, height])
  const skin = useMemo(() => vanSkin(surface, length, materials, !simple), [surface, length, materials, simple])
  const glass = useMemo(() => vanGlass(surface, materials, !simple), [surface, materials, simple])
  return <VehicleSkin name="van" skin={skin} glass={glass} shadows={shadows} simple={simple} />
}
