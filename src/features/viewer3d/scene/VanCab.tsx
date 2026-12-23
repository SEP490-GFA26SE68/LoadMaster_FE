import { useMemo } from 'react'
import { DoubleSide } from 'three'
import type { SceneMaterials } from './materials'
import { GLASS_RIM, RimMaterial } from './RimMaterial'
import type { TruckLayout } from './truck-layout'
import { useDisposeOnChange } from './useDisposeOnChange'
import { useVehicleEnv } from './vehicle-env-context'
import { vanGlass } from './van-glass'
import { vanSkin } from './van-skin'
import { vanSurface } from './van-surface'

/**
 * Thân trước của van: vỏ sơn mặt cong (mũi, nóc cabin, hông tới hết thân dưới) một draw và kính một draw — cùng số draw với cabin hộp
 * của xe tải. Bản đủ có kính trong nhìn thấy ghế, vô lăng (`van-interior.ts`); bản gọn là kính đặc. Phần vỏ quanh lòng thùng do
 * `VanBody` vẽ.
 */
export function VanCab({ layout, length, width, height, materials, shadows, simple }: {
  layout: TruckLayout; length: number; width: number; height: number; materials: SceneMaterials; shadows: boolean; simple: boolean
}) {
  const shape = layout.van!
  const surface = useMemo(() => vanSurface(shape, width, height), [shape, width, height])
  const skin = useMemo(() => vanSkin(surface, length, materials, !simple), [surface, length, materials, simple])
  const glass = useMemo(() => vanGlass(surface, materials, !simple), [surface, materials, simple])
  useDisposeOnChange(skin)
  useDisposeOnChange(glass)
  const env = useVehicleEnv()
  return <>
    <mesh name="van-skin" geometry={skin} castShadow={shadows}>
      <meshStandardMaterial vertexColors roughness={0.32} metalness={0.18} {...env(0.55)} side={DoubleSide} />
    </mesh>
    <mesh name="van-glass" geometry={glass}>
      {simple
        ? <meshStandardMaterial vertexColors roughness={0.12} metalness={0.5} {...env(1)} />
        : <RimMaterial range={GLASS_RIM} roughness={0.08} metalness={0.4} reflect={1} />}
    </mesh>
  </>
}
