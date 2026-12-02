import { useMemo } from 'react'
import { DoubleSide } from 'three'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'
import { useDisposeOnChange } from './useDisposeOnChange'
import { vanGlass } from './van-glass'
import { vanSkin } from './van-skin'
import { vanSurface } from './van-surface'

/**
 * Thân trước của van: vỏ sơn mặt cong (mũi, nóc cabin, hông tới hết thân dưới) một draw và kính một draw — cùng số draw với cabin hộp
 * của xe tải. Phần vỏ quanh lòng thùng do `VanBody` vẽ.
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
  return <>
    <mesh name="van-skin" geometry={skin} castShadow={shadows}>
      <meshStandardMaterial vertexColors roughness={0.38} metalness={0.15} side={DoubleSide} />
    </mesh>
    <mesh name="van-glass" geometry={glass}>
      <meshStandardMaterial vertexColors roughness={0.18} metalness={0.45} />
    </mesh>
  </>
}
