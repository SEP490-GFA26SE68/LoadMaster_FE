import { useMemo } from 'react'
import { BoxGeometry } from 'three'
import type { VehicleConfig } from '@/domain/models'
import { splitVehicleName } from '@/lib/vehicle-name'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { SceneMaterials } from './materials'
import { containerSize } from './units'
import type { VehicleDetail } from '../usePerformanceFlags'
import { LicensePlate } from './LicensePlate'
import { tintGeometry } from './tint-geometry'
import { truckCabBody, windshieldPose } from './truck-cab-body'
import { truckDetails, truckSimpleDetails } from './truck-geometry'
import { truckLayout, type TruckLayout } from './truck-layout'
import { useDisposeOnChange } from './useDisposeOnChange'
import { vanDetails, vanSimpleDetails } from './van-details'
import { VanCab } from './VanCab'
import { useVehicleEnv } from './vehicle-env-context'
import { paintedMaterials } from './vehicle-paint'
import { VehicleWheels } from './VehicleWheels'

/** Cabin hộp của xe tải: thân đùn một draw, kính chắn gió một draw; màu theo đỉnh để dùng chung shader với chi tiết xe. */
function CabBody({ layout, materials, shadows }: { layout: TruckLayout; materials: SceneMaterials; shadows: boolean }) {
  const body = useMemo(() => tintGeometry(truckCabBody(layout), materials.cab), [layout, materials])
  const glass = useMemo(() => {
    const { position, rotation, size } = windshieldPose(layout)
    return tintGeometry(new BoxGeometry(...size).rotateZ(rotation[2]).translate(...position), materials.windshield)
  }, [layout, materials])
  useDisposeOnChange(body)
  useDisposeOnChange(glass)
  const env = useVehicleEnv()
  return <>
    <mesh geometry={body} castShadow={shadows}>
      <meshStandardMaterial vertexColors roughness={0.38} metalness={0.2} {...env(0.55)} />
    </mesh>
    <mesh geometry={glass}>
      <meshStandardMaterial vertexColors roughness={0.12} metalness={0.5} {...env(1)} />
    </mesh>
  </>
}

/**
 * Xe minh hoạ quanh thùng theo hạng (`truckLayout` → `vehicleClassOf`: van, tải nhẹ, tải trung, tải nặng): thân cabin, kính, chi tiết
 * thân + khung gầm gộp một draw (`truckDetails`), mọi bánh một InstancedMesh; tên xe có biển số thì thêm tấm biển (một draw, chỉ bản
 * đủ). `detail="simple"` (tier low): cùng bốn draw call, chi tiết gộp chỉ còn gầm thùng + khung sườn + cản, bánh trơn — vẫn đúng tỉ lệ
 * cabin, cỡ bánh, chiều cao sàn của hạng. Vị trí trục theo `vehicle.axles` khi có, vẫn không phải dữ liệu trục có thẩm quyền.
 *
 * Van (`bodyStyle` hoặc hạng suy từ số): vỏ mặt cong và kính `VanCab` thay cabin hộp, chi tiết gộp là `vanDetails`, bánh là `vanWheel` —
 * cùng số draw call với xe tải.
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
      : <CabBody layout={layout} materials={painted} shadows={shadows} />}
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
