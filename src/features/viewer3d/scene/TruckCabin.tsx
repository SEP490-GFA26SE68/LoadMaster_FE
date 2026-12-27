import { useMemo } from 'react'
import { cabGlass } from './cab-glass'
import { cabSkin } from './cab-skin'
import { cabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'
import { VehicleSkin } from './VehicleSkin'

/**
 * Cabin xe tải theo dáng của hạng (`cab-looks.ts`): vỏ sơn mặt cong và kính, hai draw như van (`VanCab`). Mặt trước, đèn, gương, bậc lên
 * và nóc nằm trong chi tiết gộp của xe (`cab-details.ts`).
 */
export function TruckCabin({ layout, materials, shadows, simple }: {
  layout: TruckLayout; materials: SceneMaterials; shadows: boolean; simple: boolean
}) {
  const surface = useMemo(() => cabSurface(layout), [layout])
  const skin = useMemo(() => cabSkin(surface, materials, !simple), [surface, materials, simple])
  const glass = useMemo(() => cabGlass(surface, materials, !simple), [surface, materials, simple])
  return <VehicleSkin name="cab" skin={skin} glass={glass} shadows={shadows} simple={simple} lined />
}
