import { boxFacePoints, createProjector, type IsoBoxFacePoints, type IsoBounds, type Projector } from '@/lib/isometric'
import { MAX_SPILL, TRUCK_SLOTS } from './plan-load'

/**
 * Hình học thuần của thùng xe minh hoạ trên thẻ gói ở Bảng giá (`PlanTruck`): một xe tải đẳng cự — cabin, khung gầm, bánh, thùng hở nóc
 * — và các ô kiện theo thứ tự xếp (vách trước ra cửa sau, tầng dưới trước tầng trên), cộng chỗ cho kiện tràn ra ngoài cửa. Đơn vị là đơn
 * vị hình (không phải cm của Spec): hình không đo xe nào, chỉ nói "đầy bao nhiêu". Màu tô bằng class trong `pricing.css`, không mã màu ở
 * đây.
 */
const L = 6
const W = 2.4
const H = 2.4
/** Ô kiện: 6 × 3 × 3 = `TRUCK_SLOTS`. */
const SLOT = { length: 1, width: 0.8, height: 0.8 }
const GAP = 0.05
/** Mặt đất: thùng nằm trên khung gầm và bánh. */
const GROUND = -1
const SCALE = 40
/** Lề quanh hình trong khung nhìn (đơn vị SVG). */
const PAD = 4

export type TruckPart = { readonly key: string; readonly className: string; readonly points: string }
/** Một kiện: ba mặt, `stop` 1–4 là màu điểm giao (xoay vòng theo từng hàng ngang của thùng). */
export type TruckBox = { readonly key: string; readonly stop: number; readonly faces: IsoBoxFacePoints; readonly depth: number }

export type TruckDrawing = {
  readonly viewBox: string
  /** Vẽ trước kiện: bóng, cabin, khung gầm, bánh, sàn và hai vách xa. */
  readonly back: readonly TruckPart[]
  /** Kiện trong thùng theo thứ tự xếp (đủ `TRUCK_SLOTS` ô). */
  readonly slots: readonly TruckBox[]
  /** Vẽ sau kiện trong thùng: gờ thấp phía gần, khung cửa, viền nóc. */
  readonly front: readonly TruckPart[]
  /** Kiện tràn trên mặt đất sau cửa, theo thứ tự hiện (đủ `MAX_SPILL`). */
  readonly spill: readonly TruckBox[]
}

const box = (x: number, y: number, z: number, length: number, width: number, height: number): IsoBounds => ({ x, y, z, length, width, height })

/** Ba mặt của một khối, mỗi mặt một phần (lớp `-left`, `-right`, `-top` theo tên gốc). */
function solid(key: string, className: string, bounds: IsoBounds, project: Projector): TruckPart[] {
  const faces = boxFacePoints(bounds, project)
  return (['left', 'right', 'top'] as const).map((side) => ({ key: `${key}-${side}`, className: `${className}-${side}`, points: faces[side] }))
}

/** Vòng tròn (bánh xe) nằm trong mặt phẳng x–z tại `y`, chiếu thành đa giác. */
function disc(cx: number, y: number, cz: number, r: number, project: Projector): string {
  return Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2
    return project(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r)
  }).join(' ')
}

const polygon = (project: Projector, points: readonly (readonly [number, number, number])[]) =>
  points.map(([x, y, z]) => project(x, y, z)).join(' ')

/** Ô thứ i theo thứ tự xếp: dọc thùng từ vách trước, trong mỗi đoạn tầng dưới trước, mỗi tầng từ vách xa ra. */
function slotBounds(index: number): IsoBounds {
  const column = Math.floor(index / 9)
  const layer = Math.floor((index % 9) / 3)
  const row = index % 3
  return box(column * SLOT.length + GAP, row * SLOT.width + GAP, layer * SLOT.height, SLOT.length - GAP * 2, SLOT.width - GAP * 2, SLOT.height - GAP)
}

/** Chỗ của kiện tràn trên mặt đất sau cửa thùng (x > L), xếp như hàng vừa đổ ra. */
const SPILL_AT: readonly (readonly [number, number, number])[] = [
  [L + 0.2, 1.5, GROUND],
  [L + 0.25, 0.55, GROUND],
  [L + 1.2, 1.15, GROUND],
  [L + 0.25, 1.05, GROUND + SLOT.height],
  [L + 1.25, 0.15, GROUND],
]

/** Khung nhìn bao đúng mọi điểm đã vẽ (kể cả chỗ kiện tràn, để thẻ không nhảy khi kiện tràn hiện ra), cộng lề `PAD`. */
function fitPoints(parts: readonly string[]): { viewBox: string; offsetX: number; offsetY: number } {
  const xs: number[] = []
  const ys: number[] = []
  for (const points of parts) {
    for (const pair of points.split(' ')) {
      const [px = 0, py = 0] = pair.split(',').map(Number)
      xs.push(px)
      ys.push(py)
    }
  }
  const minX = Math.min(...xs) - PAD
  const minY = Math.min(...ys) - PAD
  const width = Math.max(...xs) + PAD - minX
  const height = Math.max(...ys) + PAD - minY
  return { viewBox: `0 0 ${width.toFixed(1)} ${height.toFixed(1)}`, offsetX: -minX, offsetY: -minY }
}

const allPoints = (drawing: Omit<TruckDrawing, 'viewBox'>): string[] => [
  ...[...drawing.back, ...drawing.front].map((part) => part.points),
  ...[...drawing.slots, ...drawing.spill].flatMap((b) => [b.faces.left, b.faces.right, b.faces.top]),
]

/** Hình đã dựng, khung nhìn vừa khít: dựng một lần để đo, một lần với gốc toạ độ dời vào khung. */
export function truckDrawing(): TruckDrawing {
  const { viewBox, offsetX, offsetY } = fitPoints(allPoints(drawWith(createProjector(SCALE))))
  return { viewBox, ...drawWith(createProjector(SCALE, offsetX, offsetY)) }
}

function drawWith(project: Projector): Omit<TruckDrawing, 'viewBox'> {
  const stopOf = (index: number) => (Math.floor(index / 3) % 4) + 1
  const slots = Array.from({ length: TRUCK_SLOTS }, (_, i) => {
    const bounds = slotBounds(i)
    return { key: `slot-${i}`, stop: stopOf(i), faces: boxFacePoints(bounds, project), depth: Math.floor(i / 9) + Math.floor((i % 9) / 3) + (i % 3) }
  })
  const spill = SPILL_AT.slice(0, MAX_SPILL).map(([x, y, z], i) => ({
    key: `spill-${i}`,
    stop: stopOf(TRUCK_SLOTS + i * 3),
    faces: boxFacePoints(box(x, y, z, SLOT.length - GAP * 2, SLOT.width - GAP * 2, SLOT.height - GAP), project),
    depth: (x + y + z) / 0.8,
  }))

  // Bánh nằm ngoài mặt bên của cabin và khung gầm; vẽ sau sàn để không bị sàn che
  const wheelY = W - 0.05
  const back: TruckPart[] = [
    { key: 'shadow', className: 'plan-truck-shadow', points: polygon(project, [[-1.8, -0.3, GROUND], [L + 0.4, -0.3, GROUND], [L + 0.4, W + 0.5, GROUND], [-1.8, W + 0.5, GROUND]]) },
    ...solid('cab', 'plan-truck-cab', box(-1.6, 0.15, -0.45, 1.45, W - 0.3, 2.05), project),
    { key: 'cab-window', className: 'plan-truck-window', points: polygon(project, [[-1.45, W - 0.149, 0.75], [-0.45, W - 0.149, 0.75], [-0.45, W - 0.149, 1.45], [-1.15, W - 0.149, 1.45]]) },
    ...solid('chassis', 'plan-truck-chassis', box(-0.15, 0.25, -0.5, L + 0.15, W - 0.5, 0.5), project),
    { key: 'floor', className: 'plan-truck-floor', points: polygon(project, [[0, 0, 0], [L, 0, 0], [L, W, 0], [0, W, 0]]) },
    { key: 'far-wall', className: 'plan-truck-wall-far', points: polygon(project, [[0, 0, 0], [0, W, 0], [0, W, H], [0, 0, H]]) },
    { key: 'side-wall', className: 'plan-truck-wall-side', points: polygon(project, [[0, 0, 0], [L, 0, 0], [L, 0, H], [0, 0, H]]) },
    ...[-0.85, L - 2.1, L - 1.0].flatMap((x, i) => [
      { key: `wheel-${i}`, className: 'plan-truck-wheel', points: disc(x, wheelY, GROUND + 0.45, 0.45, project) },
      { key: `hub-${i}`, className: 'plan-truck-hub', points: disc(x, wheelY + 0.01, GROUND + 0.45, 0.18, project) },
    ]),
  ]
  const front: TruckPart[] = [
    { key: 'skirt', className: 'plan-truck-skirt', points: polygon(project, [[0, W, 0], [L, W, 0], [L, W, 0.3], [0, W, 0.3]]) },
    { key: 'door', className: 'plan-truck-door', points: polygon(project, [[L, 0, 0], [L, 0, H], [L, W, H], [L, W, 0]]) },
    { key: 'roof', className: 'plan-truck-roof', points: polygon(project, [[0, 0, H], [L, 0, H], [L, W, H], [0, W, H], [0, 0, H]]) },
  ]
  return { back, slots, front, spill }
}
