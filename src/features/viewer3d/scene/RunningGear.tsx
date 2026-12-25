import type { VehicleConfig } from '@/domain/models'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { VehicleDetail } from '../usePerformanceFlags'
import type { SceneMaterials } from './materials'
import { useSceneRig } from './scene-rig'
import { containerSize } from './units'
import { useVehicleLook } from './useVehicleLook'
import { VehicleWheels } from './VehicleWheels'

const FLAT = [-Math.PI / 2, 0, 0] as const
/** Cạnh mặt nhận bóng (m). */
const SHADOW_CATCHER = 60

/**
 * Phần của xe đứng yên trên mặt đất khi thân nhún: mọi bánh (một InstancedMesh, lăn theo `rig.wheels`) và mặt phẳng trong suốt nhận bóng
 * của xe ở tier có bóng. Đứng ngoài nhóm `vehicle-body`; ở trang giới thiệu cả nhóm này đi cùng xe (`vehicle-motion`).
 */
export function RunningGear({ vehicle, bodyStyle, materials, shadows, detail }: {
  vehicle: VehicleConfig; bodyStyle?: VehicleBodyStyle; materials: SceneMaterials; shadows: boolean; detail: VehicleDetail
}) {
  const { length, width } = containerSize(vehicle)
  const { layout, painted } = useVehicleLook(vehicle, bodyStyle, materials)
  const rig = useSceneRig()
  return <group name="vehicle-running-gear">
    <VehicleWheels layout={layout} materials={painted} shadows={shadows} detail={detail} travel={rig?.wheels} />
    {shadows ? <mesh name="shadow-catcher" rotation={FLAT} position={[length / 2, layout.groundY - 0.01, width / 2]} receiveShadow>
      <planeGeometry args={[SHADOW_CATCHER, SHADOW_CATCHER]} /><shadowMaterial transparent opacity={0.2} />
    </mesh> : null}
  </group>
}
