import { useMemo } from 'react'
import type { VehicleConfig } from '@/domain/models'
import { splitVehicleName } from '@/lib/vehicle-name'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { SceneMaterials } from './materials'
import { containerSize } from './units'
import type { VehicleDetail } from '../usePerformanceFlags'
import { LicensePlate } from './LicensePlate'
import { truckDetails, truckSimpleDetails } from './truck-geometry'
import { truckLayout } from './truck-layout'
import { TruckCabin } from './TruckCabin'
import { useDisposeOnChange } from './useDisposeOnChange'
import { vanDetails, vanSimpleDetails } from './van-details'
import { VanCab } from './VanCab'
import { useVehicleEnv } from './vehicle-env-context'
import { paintedMaterials } from './vehicle-paint'
import { VehicleWheels } from './VehicleWheels'

/**
 * Xe minh hoạ quanh thùng theo hạng (`truckLayout` → `vehicleClassOf`: van, tải nhẹ, tải trung, tải nặng): vỏ cabin mặt cong và kính
 * (`TruckCabin`), chi tiết cabin + khung gầm gộp một draw (`truckDetails`), mọi bánh một InstancedMesh; tên xe có biển số thì thêm tấm
 * biển (một draw, chỉ bản đủ). `detail="simple"` (tier low): cùng bốn draw call, vỏ lưới thưa, chi tiết gộp chỉ còn gầm thùng + khung
 * sườn + phần nhận ra loại cabin (lưới gió, cản, đèn), bánh trơn — vẫn đúng tỉ lệ cabin, cỡ bánh, chiều cao sàn của hạng. Vị trí trục
 * theo `vehicle.axles` khi có, vẫn không phải dữ liệu trục có thẩm quyền.
 *
 * Van (`bodyStyle` hoặc hạng suy từ số): vỏ và kính là `VanCab`, chi tiết gộp là `vanDetails`, bánh là `vanWheel` — cùng số draw call
 * với xe tải.
 */
export function TruckCab({ vehicle, materials, shadows, detail: level = 'full', bodyStyle }: {
  vehicle: VehicleConfig; materials: SceneMaterials; shadows: boolean; detail?: VehicleDetail; bodyStyle?: VehicleBodyStyle
}) {
  const { length: L, width: W, height: H } = containerSize(vehicle)
  const { innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg, axles, obstacles } = vehicle
  const layout = useMemo(() => truckLayout({ innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg, axles, obstacles }, bodyStyle),
    [innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg, axles, obstacles, bodyStyle])
  const painted = useMemo(() => paintedMaterials(materials, layout), [materials, layout])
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
    <VehicleWheels layout={layout} materials={painted} shadows={shadows} detail={level} />
    {plate ? <LicensePlate plate={plate} layout={layout} length={L} width={W} materials={materials} /> : null}
    {shadows ? <mesh rotation={[-Math.PI / 2, 0, 0]} position={[L / 2, layout.groundY - 0.01, W / 2]} receiveShadow>
      <planeGeometry args={[60, 60]} /><shadowMaterial transparent opacity={0.2} />
    </mesh> : null}
  </group>
}
