import type { IsoBox, IsoSize } from '@/lib/isometric'

/**
 * Hình xe nhìn ngang của cảnh soi, đơn vị mét. Ảnh chụp một chiếc xe thùng 6,4 × 2,35 × 2,35 m bằng máy quay trực giao chếch 10° từ phía
 * vách phải; `u` là chiều dọc xe (0 ở cửa sau, tăng về đầu xe), `v` là chiều đứng của ảnh. Xe khác cỡ thì cắt ảnh thành lát rồi co đúng
 * phần lòng thùng theo số thật: bánh, đầu xe, gờ cửa giữ nguyên hình. Thuần.
 */
type Rect = { readonly left: number; readonly right: number; readonly bottom: number; readonly top: number }
export type Slice = { readonly name?: 'rear-wheel'; readonly from: Rect; readonly to: Rect }

const TILT = Math.PI / 18
const COS = Math.cos(TILT)
const SIN = Math.sin(TILT)
/** Cao độ sàn thùng. */
const FLOOR = 1.08
const SHOT: IsoSize = { length: 6.4, width: 2.35, height: 2.35 }

/** Khung của ba ảnh xe. */
export const TRUCK_FRAME: Rect = { left: -0.5, right: 9, bottom: -0.35, top: 3.75 }
/** Mép sau và mép trước của thân thùng (gờ cửa, vách trước) và chỗ thân thùng nhường cho đầu xe. */
const REAR_EDGE = 0.12
const FRONT_EDGE = 6.3
const CAB_FROM = 6.68
/** Cụm bánh sau trong ảnh. */
const WHEEL = { left: 1.1, right: 2.4, center: 1.75 }
/** Nóc cabin: xe thùng thấp thì đầu xe là điểm cao nhất. */
const CAB_TOP = 3.72

/** Các mốc đứng của thùng: sàn gần, sàn xa, nóc gần, nóc xa. */
function levels({ width, height }: Pick<IsoSize, 'width' | 'height'>) {
  const lean = (width / 2) * SIN
  return { near: FLOOR * COS - lean, far: FLOOR * COS + lean, eave: (FLOOR + height) * COS - lean, roof: (FLOOR + height) * COS + lean }
}

/** Bề dài cả xe trên hình, từ cản sau tới trước mũi xe. */
export const truckWidth = (size: IsoSize): number => TRUCK_FRAME.right - TRUCK_FRAME.left + size.length - SHOT.length
/** Cao độ giữa vách hông phía người nhìn: chỗ của logo. */
export const wallMiddle = (size: IsoSize): number => (levels(size).near + levels(size).eave) / 2
export const truckTop = (size: IsoSize): number => Math.max(CAB_TOP, levels(size).roof + 0.12)

const rearWheel = (length: number) => Math.min(3.2, Math.max(0.75, (length * WHEEL.center) / SHOT.length))

type Band = readonly [from: readonly [number, number], to: readonly [number, number], name?: Slice['name']]
const grid = (across: readonly Band[], up: readonly Band[]): Slice[] =>
  across.flatMap(([u, toU, name]) =>
    up.map(([v, toV]) => ({
      ...(name ? { name } : {}),
      from: { left: u[0], right: u[1], bottom: v[0], top: v[1] },
      to: { left: toU[0], right: toU[1], bottom: toV[0], top: toV[1] },
    })),
  )

export function truckSlices(size: IsoSize): Slice[] {
  const shot = levels(SHOT)
  const real = levels(size)
  const { left, right, bottom, top } = TRUCK_FRAME
  const longer = size.length - SHOT.length
  const taller = real.roof - shot.roof
  const wheel = rearWheel(size.length)
  const half = (WHEEL.right - WHEEL.left) / 2

  const body = grid(
    [
      [[left, REAR_EDGE], [left, REAR_EDGE]],
      [[REAR_EDGE, FRONT_EDGE], [REAR_EDGE, FRONT_EDGE + longer]],
      [[FRONT_EDGE, CAB_FROM], [FRONT_EDGE + longer, CAB_FROM + longer]],
    ],
    [
      [[shot.near, shot.far], [real.near, real.far]],
      [[shot.far, shot.eave], [real.far, real.eave]],
      [[shot.eave, shot.roof], [real.eave, real.roof]],
      [[shot.roof, top], [real.roof, top + taller]],
    ],
  )
  const chassis = grid(
    [
      [[left, WHEEL.left], [left, wheel - half]],
      [[WHEEL.left, WHEEL.right], [wheel - half, wheel + half], 'rear-wheel'],
      [[WHEEL.right, CAB_FROM], [wheel + half, CAB_FROM + longer]],
    ],
    [[[bottom, shot.near], [bottom, real.near]]],
  )
  return [...chassis, ...body, ...grid([[[CAB_FROM, right], [CAB_FROM + longer, right + longer]]], [[[bottom, top], [bottom, top]]])]
}

/**
 * Một kiện trên hình. Dữ liệu có x = 0 ở vách trước, y = 0 ở vách phải (phía người xem), z = 0 ở sàn. `bottom` là mép đáy gần người xem,
 * `front` là mép trên của mặt trước, `lid` là phần nóc còn thấy.
 */
export type BoxFrame = { readonly left: number; readonly right: number; readonly bottom: number; readonly front: number; readonly lid: number }

export function boxFrame(box: Omit<IsoBox, 'color'>, hold: IsoSize): BoxFrame {
  const left = hold.length - box.x - box.length
  const bottom = (FLOOR + box.z) * COS + (box.y - hold.width / 2) * SIN
  return { left, right: left + box.length, bottom, front: bottom + box.height * COS, lid: box.width * SIN }
}
