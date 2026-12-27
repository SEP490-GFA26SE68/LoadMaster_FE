import { useMemo, type ReactNode } from 'react'
import type { VehicleConfig } from '@/domain/models'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { PerformanceFlags, VehicleDetail } from '../usePerformanceFlags'
import { RearDoorCue } from '../operations/OperationsCues'
import { Container } from './Container'
import { DockYard } from './DockYard'
import { GroundPlane } from './GroundPlane'
import { groundFootprintOf } from './ground-footprint'
import type { SceneMaterials } from './materials'
import { ObstacleInstances } from './ObstacleInstances'
import { RunningGear } from './RunningGear'
import { TruckCab } from './TruckCab'

/** Phần tĩnh của cảnh: mỗi mục là một element giữ nguyên, hay `null` khi màn không vẽ nó. */
export type SceneParts = {
  container: ReactNode
  /** Mặt đất + bóng tiếp xúc khi có xe; trang giới thiệu có sân kho riêng. */
  ground: ReactNode
  dockYard: ReactNode
  /** Cabin, khung gầm. */
  vehicle: ReactNode
  /** Bánh xe và mặt nhận bóng: đứng trên mặt đất, không nhún theo thân. */
  runningGear: ReactNode
  obstacles: ReactNode
  /** Mũi tên "Cửa sau · Hướng dỡ". */
  doorCue: ReactNode
}

export type ScenePartsInput = {
  vehicle: VehicleConfig
  bodyStyle?: VehicleBodyStyle
  materials: SceneMaterials
  flags: Pick<PerformanceFlags, 'decoration' | 'reducedMotion' | 'shadows'>
  vehicleDetail: VehicleDetail
  /** Màn có vẽ xe quanh thùng hay không (`SceneCanvas decoration`), khác `flags.decoration` là chi tiết phụ theo tier. */
  decoration: boolean
  landing: boolean
  dock: boolean
  specView: boolean
  doorsClosed: boolean
  /** Xe đang chạy (Chạy giả định): không còn hướng dỡ để chỉ. */
  driving: boolean
  obstaclePicking: boolean
  onObstacle: (id: string) => void
  highlightedObstacleId?: string | null
}

/**
 * Thùng, mặt đất, bến, cabin, vật cản và mũi tên cửa sau là element giữ nguyên qua bước phát lại và chọn kiện: React bỏ qua cả nhánh khi
 * element không đổi, R3F không đối chiếu lại các mesh, `Line` và `<Html>` của chúng mỗi lần khung 3D vẽ lại.
 */
export function useSceneParts({ vehicle, bodyStyle, materials, flags, vehicleDetail, decoration, landing, dock, specView, doorsClosed,
  driving, obstaclePicking, onObstacle, highlightedObstacleId }: ScenePartsInput): SceneParts {
  const { decoration: detail, reducedMotion, shadows } = flags
  const container = useMemo(() => <Container vehicle={vehicle} bodyStyle={bodyStyle} materials={materials} detail={detail} reducedMotion={reducedMotion}
    doorOpening={specView} edgeOpacity={specView ? 0.6 : undefined} doorsClosed={doorsClosed} />, [vehicle, bodyStyle, materials, detail, reducedMotion, specView, doorsClosed])
  const ground = useMemo(() => decoration && !landing ? <GroundPlane footprint={groundFootprintOf(vehicle, bodyStyle)}
    contact={shadows ? 'soft' : 'full'} /> : null, [decoration, landing, vehicle, bodyStyle, shadows])
  const dockYard = useMemo(() => dock ? <DockYard vehicle={vehicle} bodyStyle={bodyStyle} /> : null, [dock, vehicle, bodyStyle])
  const cab = useMemo(() => decoration ? <TruckCab vehicle={vehicle} bodyStyle={bodyStyle} materials={materials} shadows={shadows}
    detail={vehicleDetail} /> : null, [decoration, vehicle, bodyStyle, materials, shadows, vehicleDetail])
  const runningGear = useMemo(() => decoration ? <RunningGear vehicle={vehicle} bodyStyle={bodyStyle} materials={materials} shadows={shadows}
    detail={vehicleDetail} /> : null, [decoration, vehicle, bodyStyle, materials, shadows, vehicleDetail])
  const obstacles = useMemo(() => <ObstacleInstances obstacles={vehicle.obstacles} innerWidthCm={vehicle.innerWidthCm} picking={obstaclePicking} onSelect={onObstacle}
    highlightedId={highlightedObstacleId ?? null} />, [vehicle.obstacles, vehicle.innerWidthCm, obstaclePicking, onObstacle, highlightedObstacleId])
  // Form xe đã có nhãn "Cửa rộng × cao" ngay trên ô cửa; cửa đã đóng (xe rời kho ở trang giới thiệu) thì không còn hướng dỡ để chỉ
  const doorCue = useMemo(() => specView || doorsClosed || driving ? null : <RearDoorCue vehicle={vehicle} />, [specView, doorsClosed, driving, vehicle])
  return { container, ground, dockYard, vehicle: cab, runningGear, obstacles, doorCue }
}
