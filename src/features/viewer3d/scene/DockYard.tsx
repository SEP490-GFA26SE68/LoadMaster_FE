import { memo, useMemo } from 'react'
import type { VehicleConfig } from '@/domain/models'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { dockGeometry, dockLayout } from './dock-geometry'
import { useDisposeOnChange } from './useDisposeOnChange'

/** Bến xếp hàng minh hoạ quanh xe (`dockGeometry`): một lệnh vẽ, không bắt chuột, chỉ nhận bóng. */
export const DockYard = memo(function DockYard({ vehicle, bodyStyle }: { vehicle: VehicleConfig; bodyStyle?: VehicleBodyStyle }) {
  const geometry = useMemo(() => dockGeometry(dockLayout(vehicle, bodyStyle)), [vehicle, bodyStyle])
  useDisposeOnChange(geometry)
  return <mesh name="dock-yard" geometry={geometry} receiveShadow raycast={() => null}>
    <meshLambertMaterial vertexColors />
  </mesh>
})
