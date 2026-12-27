import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { cabGlass } from '@/features/viewer3d/scene/cab-glass'
import { cabSkin } from '@/features/viewer3d/scene/cab-skin'
import { cabSurface } from '@/features/viewer3d/scene/cab-surface'
import { bodyToneColors, piecesGeometry } from '@/features/viewer3d/scene/body-piece-geometry'
import { hasTailgate, tailgatePieces } from '@/features/viewer3d/scene/body-pieces'
import type { Rgb } from '@/features/viewer3d/scene/container-structure'
import { DOOR_LEAF, doorHardware } from '@/features/viewer3d/scene/door-hardware'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { truckBodyExterior } from '@/features/viewer3d/scene/truck-body-exterior'
import { truckBodyShell } from '@/features/viewer3d/scene/truck-body-shells'
import { truckDetails, truckSimpleDetails } from '@/features/viewer3d/scene/truck-geometry'
import { truckGhostMesh } from '@/features/viewer3d/scene/truck-ghost'
import type { TruckLayout } from '@/features/viewer3d/scene/truck-layout'
import { vanShell } from '@/features/viewer3d/scene/van-body'
import { vanDetails, vanSimpleDetails } from '@/features/viewer3d/scene/van-details'
import { vanLiftgate, vanSwingLeaf } from '@/features/viewer3d/scene/van-doors'
import { vanFrame, vanGhost } from '@/features/viewer3d/scene/van-ghost'
import { vanGlass } from '@/features/viewer3d/scene/van-glass'
import { VAN_LOOKS } from '@/features/viewer3d/scene/van-looks'
import { vanRibs } from '@/features/viewer3d/scene/van-ribs'
import { vanSkin } from '@/features/viewer3d/scene/van-skin'
import { vanSurface } from '@/features/viewer3d/scene/van-surface'
import { bodyMaterials, paintedMaterials } from '@/features/viewer3d/scene/vehicle-paint'
import { vehicleWheel } from '@/features/viewer3d/scene/vehicle-wheel'

/** Một hình của xe. `count`: số lần vẽ (bánh); `hinged`: dựng quanh bản lề nên không nằm trong hệ trục của xe. */
export type VehiclePart = { readonly name: string; readonly geometry: BufferGeometry; readonly count: number; readonly hinged?: boolean }

const rgb = (hex: string): Rgb => { const c = new Color(hex); return [c.r, c.g, c.b] }
const shell = ({ positions, normals, colors }: { positions: ArrayLike<number>; normals: ArrayLike<number>; colors: ArrayLike<number> }) =>
  new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(Array.from(positions), 3))
    .setAttribute('normal', new Float32BufferAttribute(Array.from(normals), 3))
    .setAttribute('color', new Float32BufferAttribute(Array.from(colors), 3))

/**
 * Mọi hình của một xe, dựng bằng đúng các hàm thuần mà `TruckCab`, `VanBody`, `TruckBody`, `VehicleWheels` và cửa gọi. `detail`: đầu xe,
 * bánh, gầm bản đủ; `cargo`: thùng xe bản đủ — Planner ở bậc low vẽ đầu xe đủ với thùng xe gọn.
 */
export function vehicleParts(layout: TruckLayout, detail: boolean, cargo = detail): VehiclePart[] {
  const { length: L, width: W, height: H } = layout.box
  const scene = sceneMaterials()
  const cab = paintedMaterials(scene, layout)
  const one = (name: string, geometry: BufferGeometry, hinged = false): VehiclePart => ({ name, geometry, count: 1, hinged })
  const wheels: VehiclePart = { name: 'wheels', geometry: vehicleWheel(layout, cab, detail ? 'full' : 'simple'), count: layout.wheels.length }
  const box = { length: L, width: W, height: H }

  if (layout.van) {
    const surface = vanSurface(layout.van, W, H)
    const { rear } = VAN_LOOKS[layout.van.style]
    const doors = layout.van.rearDoor === 'liftgate'
      ? [one('liftgate', vanLiftgate({ width: W, height: H, jamb: 0 }, rear, cab, cargo), true)]
      : ([1, -1] as const).map((side) => one('leaf', vanSwingLeaf({ width: W, height: H }, rear, side, cab, cargo), true))
    return [
      one('skin', vanSkin(surface, L, cab, detail)),
      one('glass', vanGlass(surface, cab, detail)),
      one('details', detail ? vanDetails(L, W, H, layout, cab) : vanSimpleDetails(L, W, layout, cab)),
      wheels,
      one('shell', shell(vanShell(box, { floor: rgb(scene.floor), wall: rgb(scene.wall) }, cargo))),
      one('frame', vanFrame(surface, L, cab, cargo)),
      one('ribs', vanRibs(surface, L, cab, cargo)),
      one('ghost', vanGhost(surface, L, cargo)),
      ...doors,
    ]
  }

  const body = layout.body ?? 'TRUCK_BOX'
  const m = bodyMaterials(scene, body)
  const cabin = cabSurface(layout)
  const variant = body === 'TRUCK_REEFER' ? 'reefer' : 'box'
  const doors = hasTailgate(body)
    ? [one('tailgate', piecesGeometry(tailgatePieces(H, W, 0, cargo), bodyToneColors(m), 8), true)]
    : ([1, -1] as const).flatMap((side) => [
        one('leaf', new BoxGeometry(DOOR_LEAF[variant], H, W / 2), true),
        ...(cargo ? [one('hardware', doorHardware(H, W, side, variant, m), true)] : []),
      ])
  return [
    one('skin', cabSkin(cabin, cab, detail)),
    one('glass', cabGlass(cabin, cab, detail)),
    one('details', (detail ? truckDetails : truckSimpleDetails)(L, W, layout, cab)),
    wheels,
    one('shell', shell(truckBodyShell(body, box, {
      floor: rgb(m.floor), wall: rgb(m.wall), trim: rgb(m.skirt), tarp: rgb(m.tarp), insulated: rgb(m.insulated), metal: rgb(m.metal),
    }, cargo))),
    one('exterior', piecesGeometry(truckBodyExterior(body, box, cargo), bodyToneColors(m), cargo ? 12 : 8)),
    one('ghost', truckGhostMesh(body, box, cargo, m)),
    ...doors,
  ]
}
