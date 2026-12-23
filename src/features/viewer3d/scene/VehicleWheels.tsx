import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Matrix4, type InstancedMesh } from 'three'
import type { VehicleDetail } from '../usePerformanceFlags'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'
import { useDisposeOnChange } from './useDisposeOnChange'
import { useVehicleEnv } from './vehicle-env-context'
import { vehicleWheel, wheelMatrix } from './vehicle-wheel'

/** Quãng xe đã đi về phía đầu xe (m), hoạt ảnh ghi thẳng vào `value` rồi xin khung hình — không qua state React. */
export type WheelTravel = { value: number }

const matrix = new Matrix4()

function placeWheels(mesh: InstancedMesh, layout: TruckLayout, travel: number) {
  layout.wheels.forEach((wheel, i) => mesh.setMatrixAt(i, wheelMatrix(matrix, wheel, layout, travel)))
  mesh.instanceMatrix.needsUpdate = true
}

/** Lăn bánh theo `travel`: chỉ ghi ma trận ở khung mà quãng đường đổi. */
function RollingWheels({ wheels, layout, travel }: { wheels: RefObject<InstancedMesh | null>; layout: TruckLayout; travel: WheelTravel }) {
  const shown = useRef(travel.value)
  useFrame(() => {
    if (!wheels.current || shown.current === travel.value) return
    shown.current = travel.value
    placeWheels(wheels.current, layout, travel.value)
  })
  return null
}

/** Mọi bánh của xe: một InstancedMesh, một lệnh vẽ. Có `travel` thì bánh lăn theo quãng đường của hoạt ảnh. */
export function VehicleWheels({ layout, materials, shadows, detail, travel }: {
  layout: TruckLayout; materials: SceneMaterials; shadows: boolean; detail: VehicleDetail; travel?: WheelTravel
}) {
  const wheels = useRef<InstancedMesh>(null)
  const wheel = useMemo(() => vehicleWheel(layout, materials, detail), [layout, materials, detail])
  useDisposeOnChange(wheel)
  useLayoutEffect(() => {
    if (!wheels.current) return
    placeWheels(wheels.current, layout, travel?.value ?? 0)
    wheels.current.computeBoundingSphere()
  }, [layout, wheel, travel])
  const env = useVehicleEnv()
  return <>
    {/* Số bánh đổi theo cấu hình trục: đổi key để dựng lại InstancedMesh đúng sức chứa. */}
    <instancedMesh key={`${layout.wheels.length}:${detail}`} name="vehicle-wheels" ref={wheels} args={[wheel, undefined, layout.wheels.length]} castShadow={shadows}>
      <meshStandardMaterial vertexColors roughness={0.78} metalness={0.12} {...env(0.35)} />
    </instancedMesh>
    {travel ? <RollingWheels wheels={wheels} layout={layout} travel={travel} /> : null}
  </>
}
