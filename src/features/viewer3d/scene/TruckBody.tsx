import { useMemo } from 'react'
import { BufferAttribute, BufferGeometry, Color } from 'three'
import type { TruckBodyStyle } from '@/types/vehicle-body-style'
import { bodyToneColors, piecesGeometry } from './body-piece-geometry'
import { boardHeight } from './body-pieces'
import { containerEdges, openTopEdges, type ContainerBox, type Rgb } from './container-structure'
import { FloorScale } from './ContainerDetails'
import type { SceneMaterials } from './materials'
import { RimMaterial, type RimRange } from './RimMaterial'
import { truckBodyExterior } from './truck-body-exterior'
import { truckBodyShell } from './truck-body-shells'
import { truckGhostMesh } from './truck-ghost'
import { useDisposeOnChange } from './useDisposeOnChange'
import { useVehicleEnv } from './vehicle-env-context'

const NO_RAYCAST = () => null
const rgb = (hex: string): Rgb => { const c = new Color(hex); return [c.r, c.g, c.b] }

/** Vỏ ngoài mờ từng thân: tôn bóng, bạt nhám, thành thép, vách cách nhiệt trắng. `cargo` khi trong thùng có hàng, `preview` ở form xe. */
type GhostLook = { cargo: RimRange; preview: RimRange; roughness: number; metalness: number; reflect: number }
const GHOST_LOOKS: Record<TruckBodyStyle, GhostLook> = {
  TRUCK_BOX: { cargo: [0.14, 0.7], preview: [0.34, 0.85], roughness: 0.38, metalness: 0.35, reflect: 0.7 },
  TRUCK_CANVAS: { cargo: [0.2, 0.7], preview: [0.4, 0.85], roughness: 0.85, metalness: 0, reflect: 0.15 },
  TRUCK_FLATBED: { cargo: [0.46, 0.85], preview: [0.7, 0.95], roughness: 0.55, metalness: 0.2, reflect: 0.4 },
  TRUCK_REEFER: { cargo: [0.2, 0.62], preview: [0.4, 0.8], roughness: 0.35, metalness: 0.05, reflect: 0.5 },
}

/**
 * Thân xe tải (thùng kín, mui bạt, lửng, đông lạnh) quanh đúng lòng thùng đã khai — số draw call như nhau cho cả bốn thân ở mọi tier:
 * vỏ trong mặt đơn màu theo đỉnh (`truck-body-shells.ts`), mảnh đặc ngoài lòng thùng gộp một lưới (`truck-body-exterior.ts`), vỏ ngoài mờ
 * gộp một lưới (`truck-ghost.ts`), cạnh lòng thùng (cue định hướng ở mọi tier; thân lửng đứt nét phía trên thành) và thước sàn khi `detail`. Cửa sau / bửng sau do `Container` vẽ. Nhóm mang tên `truck-body`
 * và `userData.body` để E2E đo đúng thân đang vẽ.
 */
export function TruckBody({ box, body, materials, detail, edgeOpacity, preview }: {
  box: ContainerBox; body: TruckBodyStyle; materials: SceneMaterials; detail: boolean; edgeOpacity: number
  /** Xem trước ở form xe: không có hàng, vỏ ngoài vẽ rõ hơn */
  preview: boolean
}) {
  const { length, width, height } = box
  const shell = useMemo(() => {
    const colors = {
      floor: rgb(materials.floor), wall: rgb(materials.wall), trim: rgb(materials.skirt),
      tarp: rgb(materials.tarp), insulated: rgb(materials.insulated), metal: rgb(materials.metal),
    }
    const data = truckBodyShell(body, { length, width, height }, colors, detail)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3))
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3))
    geometry.setAttribute('color', new BufferAttribute(data.colors, 3))
    geometry.computeBoundingSphere()
    return geometry
  }, [body, length, width, height, materials, detail])
  const exterior = useMemo(() => piecesGeometry(truckBodyExterior(body, { length, width, height }, detail), bodyToneColors(materials), detail ? 12 : 8),
    [body, length, width, height, materials, detail])
  const edges = useMemo(() => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(body === 'TRUCK_FLATBED'
      ? openTopEdges({ length, width, height }, boardHeight(height)) : containerEdges({ length, width, height }), 3))
    return geometry
  }, [body, length, width, height])
  const ghost = useMemo(() => truckGhostMesh(body, { length, width, height }, detail, materials), [body, length, width, height, materials, detail])
  const look = GHOST_LOOKS[body]
  useDisposeOnChange(shell)
  useDisposeOnChange(exterior)
  useDisposeOnChange(ghost)
  useDisposeOnChange(edges)
  const env = useVehicleEnv()
  return <group name="truck-body" userData={{ body }}>
    <mesh name="container-shell" geometry={shell} receiveShadow raycast={NO_RAYCAST}>
      <meshStandardMaterial vertexColors roughness={0.9} metalness={0.05} />
    </mesh>
    <mesh name="container-frame" geometry={exterior} raycast={NO_RAYCAST}>
      <meshStandardMaterial vertexColors roughness={0.55} metalness={0.35} {...env(0.6)} />
    </mesh>
    <mesh name="truck-ghost" geometry={ghost} raycast={NO_RAYCAST}>
      <RimMaterial range={preview ? look.preview : look.cargo} roughness={look.roughness} metalness={look.metalness} reflect={look.reflect} />
    </mesh>
    <lineSegments name="container-edges" geometry={edges} raycast={NO_RAYCAST}>
      <lineBasicMaterial color={materials.light} transparent opacity={edgeOpacity} depthWrite={false} />
    </lineSegments>
    {detail ? <FloorScale length={length} width={width} color={materials.light} /> : null}
  </group>
}
