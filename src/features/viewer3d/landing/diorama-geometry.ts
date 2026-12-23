import { BoxGeometry, BufferGeometry, InstancedBufferAttribute } from 'three'
import type { VehicleConfig } from '@/domain/models'
import { stopColor } from '@/lib/stops'
import { readToken } from '@/lib/tokens'
import { PLAIN_SURFACE } from '../scene/cargo-marks'
import { createFlatBuilder, tokenRgb, UP, type FlatBuilder, type Rgb } from '../scene/flat-geometry'
import { sceneMaterials } from '../scene/materials'
import { truckLayout } from '../scene/truck-layout'
import { containerSize, type Vec3 } from '../scene/units'
import { DIORAMA, DIORAMA_COLORS, DIORAMA_LIFT, laneBounds, type Footprint } from './diorama-layout'

/**
 * Hình học của sân kho (`DIORAMA`) gộp vào **một** BufferGeometry tô màu theo đỉnh (một draw call, pháp tuyến phẳng); màu là token
 * (`DIORAMA_COLORS`) nhân `DIORAMA_LIFT`, ánh sáng dùng chung không đổi. Camera Toàn cảnh cách 33–42 m, bộ đệm độ sâu ở đó chỉ phân
 * biệt khoảng 1 mm: mặt cùng mặt phẳng là các mảnh cạnh nhau, không chồng lên nhau; vạch sơn và mặt cửa nhô lên `DECAL`.
 */

type Palette = Record<keyof typeof DIORAMA_COLORS, Rgb>

/** Khoảng cách (m) của vạch sơn trên dock, mặt cửa và dải trên tường tới mặt nền: đủ nhiều bậc độ sâu ở 42 m. */
const DECAL = 0.006

export function dioramaPalette(): Palette {
  const entries = Object.entries(DIORAMA_COLORS) as [keyof typeof DIORAMA_COLORS, `--${string}`][]
  return Object.fromEntries(entries.map(([key, token]) => [key, tokenRgb(readToken(token), DIORAMA_LIFT[key] ?? 1)])) as Palette
}

function addYard(b: FlatBuilder, c: Palette) {
  const { slab, road, dock, leveller } = DIORAMA
  b.prism(slab.footprint, slab.bottom, slab.top, c.slabTop, c.slabSide)
  // Bãi đỗ: dải đầu bãi, rồi năm dải theo z — hai vạch mép nằm giữa mặt đường, không đè lên nó
  const [x0, x1] = road.x, [z0, z1] = road.z, edge = 0.14, line = road.line
  b.flat(x0, x0 + 0.1, z0, z1, road.top, c.road)
  const bands = [z0, z0 + edge, z0 + edge + line, z1 - edge - line, z1 - edge, z1]
  bands.slice(1).forEach((z, k) => b.flat(x0 + 0.1, x1, bands[k]!, z, road.top, k % 2 ? c.roadLine : c.road))
  // Dock: mép trước cyan là một dải riêng cạnh mặt dock
  const front = Math.min(...dock.footprint.map(([x]) => x)), zs = dock.footprint.map(([, z]) => z)
  b.prism(dock.footprint, slab.top, dock.top, null, c.dockFace)
  b.face(dock.footprint.map(([x, z]): Vec3 => [x === front ? front + dock.band : x, dock.top, z]), c.dockTop, UP)
  b.flat(front, front + dock.band, Math.min(...zs), Math.max(...zs), dock.top, c.dockEdge)
  b.box([leveller.x[0], leveller.top - leveller.thickness, leveller.z[0]], [leveller.x[1], leveller.top, leveller.z[1]], c.leveller)
}

/** Làn chờ: khung sơn và vạch đầu làn theo màu điểm giao — làn trống vẫn nhận ra là làn của điểm nào. */
function addLanes(b: FlatBuilder) {
  const y = DIORAMA.dock.top + DECAL, pad = 0.06, line = 0.05
  for (const lane of DIORAMA.lanes) {
    const { x, z } = laneBounds(lane), color = tokenRgb(stopColor(lane.stop))
    const x0 = x[0] - pad, x1 = x[1] + pad, z0 = z[0] - pad, z1 = z[1] + pad
    b.flat(x0, x1, z0, z0 + line, y, color)
    b.flat(x0, x1, z1 - line, z1, y, color)
    b.flat(x1 - line, x1, z0 + line, z1 - line, y, color)
    b.flat(x0 - 0.1, x0 + line, z0 + line, z1 - line, y, color)
  }
}

/** Nhà kho: tường tới mép tường chắn mái, mái phẳng thấp hơn mép đó, dải cyan, hai cửa dock trên mặt +z. */
function addWarehouse(b: FlatBuilder, c: Palette) {
  const { warehouse: w, slab, dock } = DIORAMA
  const [x0, x1] = w.x, [z0, z1] = w.z, rim = w.top + w.parapet, i = w.parapetWidth
  const outer: Footprint = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
  const inner: Footprint = [[x0 + i, z0 + i], [x1 - i, z0 + i], [x1 - i, z1 - i], [x0 + i, z1 - i]]
  b.prism(outer, slab.top, rim, null, c.wall)
  b.prism(inner, w.top, rim, null, c.wall, true)
  b.flat(x0 + i, x1 - i, z0 + i, z1 - i, w.top, c.roof)
  outer.forEach(([x, z], k) => {
    const [nx, nz] = outer[(k + 1) % 4]!, [ix, iz] = inner[k]!, [jx, jz] = inner[(k + 1) % 4]!
    b.face([[x, rim, z], [nx, rim, nz], [jx, rim, jz], [ix, rim, iz]], c.wall, UP)
  })
  const [lo, hi] = w.band, zf = z1 + DECAL, xf = x1 + DECAL
  b.face([[x0, lo, zf], [x1, lo, zf], [x1, hi, zf], [x0, hi, zf]], c.band, [0, 0, 1])
  b.face([[xf, lo, z0], [xf, lo, z1], [xf, hi, z1], [xf, hi, z0]], c.band, [1, 0, 0])
  for (const [d0, d1] of w.doors) b.face([[d0, dock.top, zf], [d1, dock.top, zf], [d1, w.doorTop, zf], [d0, w.doorTop, zf]], c.door, [0, 0, 1])
}

function addTrees(b: FlatBuilder, c: Palette) {
  const ground = DIORAMA.slab.top
  for (const { x, z, height } of DIORAMA.trees) {
    b.box([x - 0.06, ground, z - 0.06], [x + 0.06, ground + 0.32 * height, z + 0.06], c.trunk)
    b.cone(x, z, ground + 0.24 * height, ground + height, Math.min(0.45, 0.25 * height + 0.1), 7, c.canopy)
  }
}

/** Tier thấp không vẽ cabin, bánh, khung gầm (`TruckCab`): khối cùng dáng, cùng màu giữ thùng đứng trên mặt đường thay vì lơ lửng. */
function addTruckStandIn(b: FlatBuilder, vehicle: VehicleConfig) {
  const m = sceneMaterials(), { length: L, width: W } = containerSize(vehicle), chassis = tokenRgb(m.chassis)
  const { cab, wheels, wheelY, wheelRadius: r } = truckLayout(vehicle)
  b.extrudeZ(cab.profile, cab.z[0] + 0.02, cab.z[1] - 0.02, tokenRgb(m.cab))
  b.box([cab.frontX + 0.05, wheelY - 0.1, W / 2 - 0.5], [L + 0.1, 0, W / 2 + 0.5], chassis)
  b.box([cab.frontX + 0.05, wheelY, cab.z[0] + 0.06], [cab.backX, cab.bottomY, cab.z[1] - 0.06], chassis)
  for (const { x, z } of wheels) {
    const side = z < W / 2 ? -1 : 1
    const ring = Array.from({ length: 8 }, (_, k): Vec3 => [x + r * Math.cos(k * Math.PI / 4), wheelY + r * Math.sin(k * Math.PI / 4), z + side * 0.15])
    b.face(ring, tokenRgb(m.wheel), [0, 0, side])
  }
}

/** Nền, đường, dock, cầu dẫn, làn, nhà kho, cây — một BufferGeometry. */
export function dioramaBaseGeometry(palette: Palette): BufferGeometry {
  const b = createFlatBuilder()
  addYard(b, palette)
  addLanes(b)
  addWarehouse(b, palette)
  addTrees(b, palette)
  return b.toGeometry()
}

/** Khối xe giản lược của tier thấp, một BufferGeometry riêng: nó đi cùng nhóm xe (`SceneCanvas vehicleChildren`) khi xe rời kho. */
export function truckStandInGeometry(vehicle: VehicleConfig): BufferGeometry {
  const b = createFlatBuilder()
  addTruckStandIn(b, vehicle)
  return b.toGeometry()
}

/** Hộp đơn vị của làn chờ, dùng chung bề mặt với kiện trong thùng: hàng của chuyến mẫu không khai bao bì nên là mặt trơn. */
export function laneBoxGeometry(count: number): BoxGeometry {
  const geometry = new BoxGeometry(1, 1, 1)
  geometry.setAttribute('packageSurface', new InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, () => [PLAIN_SURFACE, 0, 0, 1]).flat()), 4))
  return geometry
}
