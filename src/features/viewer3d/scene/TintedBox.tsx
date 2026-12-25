import type { ThreeElements } from '@react-three/fiber'
import { useMemo } from 'react'
import { BoxGeometry } from 'three'
import { tintGeometry } from './tint-geometry'
import { useDisposeOnChange } from './useDisposeOnChange'
import { VehiclePaint } from './VehiclePaint'

/**
 * Hộp một màu của thân xe, màu nằm ở đỉnh. Vật liệu `color` thẳng là một chương trình shader riêng; tô ở đỉnh thì hộp dùng chung
 * chương trình với mọi chi tiết xe đã gộp, nên thêm một mảnh rời không làm GPU phải biên dịch thêm gì.
 */
export function TintedBox({ size: [x, y, z], color, roughness, ...mesh }: {
  size: readonly [number, number, number]; color: string; roughness: number
} & Omit<ThreeElements['mesh'], 'geometry' | 'material' | 'children'>) {
  const geometry = useMemo(() => tintGeometry(new BoxGeometry(x, y, z), color), [x, y, z, color])
  useDisposeOnChange(geometry)
  return <mesh {...mesh} geometry={geometry}>
    <VehiclePaint roughness={roughness} />
  </mesh>
}
