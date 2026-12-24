import { useMemo } from 'react'
import type { VehicleConfig } from '@/domain/models'
import { splitVehicleName } from '@/lib/vehicle-name'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { SceneMaterials } from './materials'
import { containerSize } from './units'
import type { VehicleDetail } from '../usePerformanceFlags'
import { LicensePlate } from './LicensePlate'
import { truckDetails, truckSimpleDetails } from './truck-geometry'
import { TruckCabin } from './TruckCabin'
import { useDisposeOnChange } from './useDisposeOnChange'
import { useVehicleLook } from './useVehicleLook'
import { vanDetails, vanSimpleDetails } from './van-details'
import { VanCab } from './VanCab'
import { useVehicleEnv } from './vehicle-env-context'

/**
 * Xe minh hoạ quanh thùng theo hạng (`truckLayout` → `vehicleClassOf`: van, tải nhẹ, tải trung, tải nặng): vỏ cabin mặt cong và kính
 * (`TruckCabin`), chi tiết cabin + khung gầm gộp một draw (`truckDetails`); tên xe có biển số thì thêm tấm biển (một draw, chỉ bản
 * đủ). `detail="simple"` (tier low): cùng ba draw call, vỏ lưới thưa, chi tiết gộp chỉ còn gầm thùng + khung sườn + phần nhận ra loại
 * cabin (lưới gió, cản, đèn) — vẫn đúng tỉ lệ cabin, chiều cao sàn của hạng. Bánh xe và mặt nhận bóng ở `RunningGear`: chúng đứng trên
 * mặt đất, không nhún theo thân.
 *
 * Van (`bodyStyle` hoặc hạng suy từ số): vỏ và kính là `VanCab`, chi tiết gộp là `vanDetails` — cùng số draw call với xe tải.
 */
export function TruckCab({ vehicle, materials, shadows, detail: level = 'full', bodyStyle }: {
  vehicle: VehicleConfig; materials: SceneMaterials; shadows: boolean; detail?: VehicleDetail; bodyStyle?: VehicleBodyStyle
}) {
  const { length: L, width: W, height: H } = containerSize(vehicle)
  const { layout, painted } = useVehicleLook(vehicle, bodyStyle, materials)
  const simple = level === 'simple'
  const detail = useMemo(() => {
    if (layout.van) return simple ? vanSimpleDetails(L, W, layout, painted) : vanDetails(L, W, H, layout, painted)
    return (simple ? truckSimpleDetails : truckDetails)(L, W, layout, painted)
  }, [simple, L, W, H, layout, painted])
  const plate = simple ? null : splitVehicleName(vehicle.name).plate
  useDisposeOnChange(detail)
  const env = useVehicleEnv()
  return <group name="vehicle-decoration">
    {layout.van
      ? <VanCab layout={layout} length={L} width={W} height={H} materials={painted} shadows={shadows} simple={simple} />
      : <TruckCabin layout={layout} materials={painted} shadows={shadows} simple={simple} />}
    <mesh name="vehicle-details" geometry={detail} castShadow={shadows}>
      <meshStandardMaterial vertexColors roughness={0.5} metalness={0.35} {...env(0.6)} />
    </mesh>
    {plate ? <LicensePlate plate={plate} layout={layout} length={L} width={W} materials={materials} /> : null}
  </group>
}
