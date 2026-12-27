import { useMemo } from 'react'
import type { VehicleConfig } from '@/domain/models'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { SceneMaterials } from './materials'
import { truckLayout } from './truck-layout'
import { paintedMaterials } from './vehicle-paint'

/** Hình (`truckLayout`) và màu sơn của xe đang vẽ, giữ nguyên tới khi số của xe hay kiểu thân đổi. */
export function useVehicleLook(vehicle: VehicleConfig, bodyStyle: VehicleBodyStyle | undefined, materials: SceneMaterials) {
  const { innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg, axles, obstacles } = vehicle
  const layout = useMemo(() => truckLayout({ innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg, axles, obstacles }, bodyStyle),
    [innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg, axles, obstacles, bodyStyle])
  const painted = useMemo(() => paintedMaterials(materials, layout), [materials, layout])
  return { layout, painted }
}
