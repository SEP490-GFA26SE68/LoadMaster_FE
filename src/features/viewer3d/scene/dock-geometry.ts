import type { VehicleConfig } from '@/domain/models'
import { readToken } from '@/lib/tokens'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { createFlatBuilder, tokenRgb } from './flat-geometry'
import { groundFootprintOf } from './ground-footprint'
import { containerSize } from './units'

/**
 * Bến xếp hàng quanh xe ở Planner: nền bê tông, vạch bến, bệ dock sau cửa thùng kèm tấm nối và hai đệm chống va. Chỉ minh hoạ: không
 * chữ, không số, không vào phép tính nào. Mọi khối nằm **dưới** mặt sàn thùng nên không góc nhìn nào từ trên xuống bị che hàng. Mọi
 * kích thước (m) đi theo xe đang vẽ, trong hệ góc thùng như `GroundPlane`.
 */

type Range = readonly [number, number]
export type DockSlab = { readonly x: Range; readonly y: Range; readonly z: Range }
export type DockLayout = {
  readonly pad: { readonly x: Range; readonly z: Range; readonly y: number }
  readonly lines: readonly { readonly x: Range; readonly z: Range }[]
  readonly lineY: number
  /** `null` khi sàn xe thấp (van): hàng xếp thẳng từ mặt đất, không có bệ. */
  readonly dock: DockSlab | null
  readonly plate: DockSlab | null
  readonly bumpers: readonly DockSlab[]
}

/** Sàn xe thấp hơn mức này (m) thì xếp từ mặt đất, không cần bệ dock. */
export const DOCK_MIN_FLOOR = 0.85
const DOCK_GAP = 0.25, DOCK_DEPTH = 2, DOCK_SIDE = 1, DOCK_BELOW_FLOOR = 0.06
const PAD_FRONT = 1.6, PAD_REAR = 2.2, PAD_SIDE = 1.5
const LINE_WIDTH = 0.1, LINE_SIDE = 0.55, LINE_FRONT = 0.9
/** Dưới `GROUND_DROP` của `GroundPlane` để bóng tiếp xúc phủ lên cả nền lẫn vạch; cách nhau đủ bậc độ sâu ở 42 m. */
const PAD_DROP = 0.031, LINE_DROP = 0.023
/** Viền mép bệ (m) phía xe. */
const EDGE_BAND = 0.12

export function dockLayout(vehicle: VehicleConfig, bodyStyle?: VehicleBodyStyle): DockLayout {
  const { groundY, x0, x1, halfWidth, centerZ } = groundFootprintOf(vehicle, bodyStyle)
  const { length, width } = containerSize(vehicle)
  const across = (half: number): Range => [centerZ - half, centerZ + half]
  const raised = -groundY >= DOCK_MIN_FLOOR
  const front = x1 + DOCK_GAP, top = -DOCK_BELOW_FLOOR
  const dock: DockSlab | null = raised ? { x: [front, front + DOCK_DEPTH], y: [groundY - PAD_DROP, top], z: across(halfWidth + DOCK_SIDE) } : null
  const pad = { x: [x0 - PAD_FRONT, dock ? dock.x[1] : x1 + PAD_REAR] as Range, z: across(halfWidth + PAD_SIDE), y: groundY - PAD_DROP }

  const side = halfWidth + LINE_SIDE, lineFront = x0 - LINE_FRONT, lineRear = dock ? dock.x[0] : pad.x[1]
  const lines = [
    { x: [lineFront, lineRear] as Range, z: [centerZ - side - LINE_WIDTH, centerZ - side] as Range },
    { x: [lineFront, lineRear] as Range, z: [centerZ + side, centerZ + side + LINE_WIDTH] as Range },
    { x: [lineFront - LINE_WIDTH, lineFront] as Range, z: across(side + LINE_WIDTH) },
  ]
  const plate: DockSlab | null = dock && { x: [length + 0.07, dock.x[0] + 0.4], y: [top, top + 0.03], z: across(width / 2 - 0.2) }
  const bumper = (z: number): DockSlab => ({ x: [front - 0.1, front], y: [-0.5, -0.16], z: [z - 0.12, z + 0.12] })
  const bumpers = dock ? [bumper(centerZ - width / 2 + 0.2), bumper(centerZ + width / 2 - 0.2)] : []
  return { pad, lines, lineY: groundY - LINE_DROP, dock, plate, bumpers }
}

/** Cả bến là **một** hình học tô màu theo đỉnh: một lệnh vẽ dù xe có bệ dock hay không. */
export function dockGeometry(layout: DockLayout) {
  const b = createFlatBuilder()
  const color = (token: `--${string}`, factor = 1) => tokenRgb(readToken(token), factor)
  const paint = color('--n-500'), rubber = color('--cyan-950')
  const slab = ({ x, y, z }: DockSlab, topColor: ReturnType<typeof color>, sideColor = topColor) =>
    b.box([x[0], y[0], z[0]], [x[1], y[1], z[1]], topColor, sideColor)

  const { pad, lines, lineY, dock, plate, bumpers } = layout
  b.flat(...pad.x, ...pad.z, pad.y, color('--n-800', 0.8))
  for (const line of lines) b.flat(...line.x, ...line.z, lineY, paint)
  if (dock) {
    const edge = dock.x[0] + EDGE_BAND
    slab({ ...dock, x: [dock.x[0], edge] }, color('--cyan-300', 0.6), color('--n-700'))
    slab({ ...dock, x: [edge, dock.x[1]] }, color('--n-700'), color('--n-800'))
  }
  if (plate) slab(plate, paint, color('--n-700'))
  for (const bumper of bumpers) slab(bumper, rubber)
  return b.toGeometry()
}
