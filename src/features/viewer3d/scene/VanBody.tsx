import { useMemo } from 'react'
import { BufferAttribute, BufferGeometry, Color } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { SceneMaterials } from './materials'
import { containerEdges, type ContainerBox, type Rgb } from './container-structure'
import { FloorScale } from './ContainerDetails'
import { RimMaterial } from './RimMaterial'
import { tintGeometry } from './tint-geometry'
import { useDisposeOnChange } from './useDisposeOnChange'
import { vanShell } from './van-body'
import { vanFrame, vanGhost } from './van-ghost'
import { VAN_LOOKS } from './van-looks'
import { vanRibs } from './van-ribs'
import type { VanShape } from './van-shape'
import { vanSurface, type VanSurface } from './van-surface'
import { VanLiftgate, VanSwingLeaf } from './VanDoors'
import { useVehicleEnv } from './vehicle-env-context'
import type { DoorOpening } from './vehicle-spec-marks'

const NO_RAYCAST = () => null
const rgb = (hex: string, k = 1): Rgb => { const c = new Color(hex).multiplyScalar(k); return [c.r, c.g, c.b] }
/** Vách trong màu thân hơi tối hơn vỏ ngoài (ánh sáng trong khoang). */
const WALL_SHADE = 0.9
/**
 * Độ đậm của vỏ mờ quanh lòng thùng: giữa mặt gần như trong suốt để thấy hàng, viền dáng (mặt nhìn nghiêng) đậm lên. Xem trước ở form
 * xe không có hàng để che nên đậm hơn.
 */
const GHOST = { cargo: [0.14, 0.55], preview: [0.24, 0.66] } as const

/** Vỏ trong của lòng thùng, khung thân đặc hai đầu và khung nổi (gân, dầm, khung cửa lùa) — một draw. */
function shellGeometry(surface: VanSurface, { length: L, width: W, height: H }: ContainerBox, materials: SceneMaterials, detail: boolean) {
  const data = vanShell({ length: L, width: W, height: H },
    { floor: rgb(materials.floor), wall: rgb(materials.vanPaint, WALL_SHADE) }, detail)
  const inner = new BufferGeometry()
  inner.setAttribute('position', new BufferAttribute(data.positions, 3))
  inner.setAttribute('normal', new BufferAttribute(data.normals, 3))
  inner.setAttribute('color', new BufferAttribute(data.colors, 3))
  const parts = [inner, vanFrame(surface, L, materials, detail), vanRibs(surface, L, materials, detail)]
  const geometry = mergeGeometries(parts)!
  parts.forEach((part) => part.dispose())
  geometry.computeBoundingSphere()
  return geometry
}

/**
 * Thân van liền khối thay cho thùng sóng tôn (dáng ở `van-shape.ts`, mặt cong ở `van-surface.ts`): vỏ trong mặt đơn kèm khung thân một
 * draw, vỏ ngoài mờ một draw (mặt đơn, không ghi độ sâu: hàng luôn thấy qua nó), 12 cạnh lòng thùng một draw, thước sàn khi `detail`,
 * rồi cửa sau — cửa hất một draw (Blind Van, Towner, HiAce) hoặc hai cánh mở ngang (Transit).
 */
export function VanBody({ box, shape, materials, detail, reducedMotion, door, doorsClosed, edgeOpacity, preview }: {
  box: ContainerBox; shape: VanShape; materials: SceneMaterials; detail: boolean; reducedMotion: boolean
  door: DoorOpening; doorsClosed: boolean; edgeOpacity: number
  /** Xem trước ở form xe: không có hàng, vỏ ngoài vẽ rõ hơn */
  preview: boolean
}) {
  const { length: L, width: W, height: H } = box
  const env = useVehicleEnv()
  const surface = useMemo(() => vanSurface(shape, W, H), [shape, W, H])
  const shell = useMemo(() => shellGeometry(surface, { length: L, width: W, height: H }, materials, detail), [surface, L, W, H, materials, detail])
  const ghost = useMemo(() => tintGeometry(vanGhost(surface, L, detail), materials.vanPaint), [surface, L, detail, materials])
  const edges = useMemo(() => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(containerEdges({ length: L, width: W, height: H }), 3))
    return geometry
  }, [L, W, H])
  useDisposeOnChange(shell)
  useDisposeOnChange(ghost)
  useDisposeOnChange(edges)
  const still = reducedMotion || !detail
  const doorProps = { length: L, door, rear: VAN_LOOKS[shape.style].rear, materials, detail, reducedMotion: still, closed: doorsClosed }
  return <>
    <mesh name="van-shell" geometry={shell} receiveShadow raycast={NO_RAYCAST}>
      <meshStandardMaterial vertexColors roughness={0.45} metalness={0.12} {...env(0.35)} />
    </mesh>
    <mesh name="van-ghost" geometry={ghost} raycast={NO_RAYCAST}>
      <RimMaterial range={preview ? GHOST.preview : GHOST.cargo} roughness={0.4} metalness={0.1} reflect={0.5} />
    </mesh>
    <lineSegments name="container-edges" geometry={edges} raycast={NO_RAYCAST}>
      <lineBasicMaterial color={materials.light} transparent opacity={edgeOpacity} depthWrite={false} />
    </lineSegments>
    {detail ? <FloorScale length={L} width={W} color={materials.light} /> : null}
    {shape.rearDoor === 'liftgate'
      ? <VanLiftgate {...doorProps} />
      : ([1, -1] as const).map((side) => <VanSwingLeaf key={side} side={side} boxWidth={W} {...doorProps} />)}
  </>
}
