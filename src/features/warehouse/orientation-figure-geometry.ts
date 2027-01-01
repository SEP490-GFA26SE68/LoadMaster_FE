import type { OrientationCode } from '@/domain/geometry'
import { createProjector } from '@/lib/isometric'
import { orientationHint } from './describe-step'

/** Khung nhìn cố định của hình: chữ và nét luôn cùng cỡ, chỉ hình học co theo kiện. */
export const FIGURE_WIDTH = 340
export const FIGURE_HEIGHT = 232

/** Chừa chỗ cho nhãn "Vách trước" ở trên và nhãn "Cửa sau" ở dưới mũi tên. */
const PAD = { left: 10, right: 34, top: 30, bottom: 34 } as const
const LABEL_HALF_WIDTH = 48
const COS_30 = Math.cos(Math.PI / 6)
/** Cạnh dài nhất của kiện dài ba đơn vị hình; mọi khoảng hở quanh kiện tính theo cùng đơn vị. */
const LONGEST_EDGE = 3
const GAP = 0.5
const SILL_GAP = 1.5
const ARROW = 0.95
const RIB = 0.9

type Point = readonly [number, number, number]
type OrientedBox = { readonly lengthCm: number; readonly widthCm: number; readonly heightCm: number; readonly orientation: OrientationCode }

const flat = ([x, y, z]: Point): [number, number] => [(x - y) * COS_30, (x + y) / 2 - z]

/**
 * Một góc thùng xe nhìn từ phía cửa sau: sàn, vách trước, vách bên, khung cửa mở, kiện đúng tỉ lệ đã xoay, mũi tên ra cửa sau và mũi tên
 * mọc từ mặt trên gốc của kiện. Hình vẽ tính thuần để nhãn luôn đứng ngoài mũi tên, kiện to hay nhỏ cũng vậy.
 */
export function orientationFigure(box: OrientedBox) {
  const k = LONGEST_EDGE / Math.max(box.lengthCm, box.widthCm, box.heightCm)
  const [l, w, h] = [box.lengthCm * k, box.widthCm * k, box.heightCm * k]
  const axis = orientationHint(box.orientation).heightAxis
  const [near, far, front, sill] = [w + GAP, -GAP, -GAP, l + SILL_GAP]
  const roof = h + (axis === 'z' ? ARROW + 0.25 : GAP)
  const axisStart: Point = axis === 'z' ? [l / 2, w / 2, h] : axis === 'y' ? [l / 2, w, h / 2] : [l, w / 2, h / 2]
  const axisEnd: Point = [axisStart[0] + (axis === 'x' ? ARROW : 0), axisStart[1] + (axis === 'y' ? ARROW : 0), axisStart[2] + (axis === 'z' ? ARROW : 0)]
  const doorTip: Point = [sill + 0.55, w / 2, 0]
  const leaf: Point[] = [[sill, far, 0], [sill + 0.9, far - 0.5, 0], [sill + 0.9, far - 0.5, roof], [sill, far, roof]]

  const outline = [[front, near, 0], [front, near, roof], [front, far, roof], [sill, near, 0], axisEnd, doorTip, ...leaf].map((point) => flat(point as Point))
  const xs = outline.map(([x]) => x), ys = outline.map(([, y]) => y)
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const scale = Math.min((FIGURE_WIDTH - PAD.left - PAD.right) / (maxX - minX), (FIGURE_HEIGHT - PAD.top - PAD.bottom) / (maxY - minY))
  const offsetX = (FIGURE_WIDTH + PAD.left - PAD.right - (minX + maxX) * scale) / 2
  const offsetY = (FIGURE_HEIGHT + PAD.top - PAD.bottom - (minY + maxY) * scale) / 2
  const project = createProjector(scale, offsetX, offsetY)
  const line = (...points: Point[]) => points.map((point) => project(...point)).join(' ')
  const screen = (point: Point): [number, number] => { const [x, y] = flat(point); return [x * scale + offsetX, y * scale + offsetY] }
  const between = (from: number, to: number) => Array.from({ length: Math.max(0, Math.ceil((to - from) / RIB) - 1) }, (_, i) => from + RIB * (i + 1))

  const [tipX, tipY] = screen(axisEnd)
  const [doorX, doorY] = screen(doorTip)
  const [wallX, wallY] = screen([front, near, roof])
  const wallRise = ((near - far) / 2) * scale
  return {
    project, l, w, h,
    floor: line([front, far, 0], [sill, far, 0], [sill, near, 0], [front, near, 0]),
    frontWall: line([front, far, 0], [front, near, 0], [front, near, roof], [front, far, roof]),
    sideWall: line([front, far, 0], [sill, far, 0], [sill, far, roof], [front, far, roof]),
    ribs: [
      ...between(far, near).map((y) => line([front, y, 0], [front, y, roof])),
      ...between(front, sill).map((x) => line([x, far, 0], [x, far, roof])),
    ],
    planks: between(far, near).map((y) => line([front, y, 0], [sill, y, 0])),
    shadow: line([-0.12, -0.12, 0], [l + 0.16, -0.12, 0], [l + 0.16, w + 0.16, 0], [-0.12, w + 0.16, 0]),
    leaf: line(...leaf),
    sill: line([sill, far, 0], [sill, near, 0]),
    post: line([sill, far, 0], [sill, far, roof]),
    door: line([l + 0.2, w / 2, 0], [sill + 0.3, w / 2, 0]),
    doorHead: line([sill + 0.2, w / 2 - 0.2, 0], doorTip, [sill + 0.2, w / 2 + 0.2, 0]),
    top: line(axisStart, axisEnd),
    tip: { x: tipX, y: tipY },
    doorLabel: { x: Math.min(doorX + 6, FIGURE_WIDTH - LABEL_HALF_WIDTH), y: doorY + 27 },
    frontLabel: { x: wallX, y: wallY - Math.min(wallRise, 54) - 8 },
  }
}
