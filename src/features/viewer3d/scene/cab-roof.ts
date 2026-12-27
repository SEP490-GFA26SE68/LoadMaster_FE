import { CylinderGeometry, SphereGeometry } from 'three'
import type { CabPen } from './cab-pen'
import { ROOF_CROWN, type CabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'
import { gridOf, steps } from './van-mesh'

/**
 * Đồ trên nóc của bốn cabin (thuần): cánh gió ôm lên tới gần nóc thùng phía sau (từ hạng trung, chỉ khi thùng cao hơn nóc cabin), năm
 * đèn cờ, tấm che nắng và hai còi hơi (ba trục). Xe nhẹ và xe lửng nóc trống.
 */

/** Cánh gió thấp hơn mức này thì không đáng gắn. */
const MIN_HEIGHT = 0.25, MAX_HEIGHT = 0.8

/** Chiều cao cánh gió trên nóc cabin; 0 là không có. */
export function deflectorHeight(surface: CabSurface, { cabKind, body, reefer, boxTopY }: Pick<TruckLayout, 'cabKind' | 'body' | 'reefer' | 'boxTopY'>): number {
  if (cabKind === 'light' || body === 'TRUCK_FLATBED') return 0
  const gap = (reefer?.y[0] ?? boxTopY) - surface.topY - 0.04
  return gap > MIN_HEIGHT ? Math.min(MAX_HEIGHT, gap) : 0
}

/** Mặt trên của nóc tại `x`, sát giữa xe. */
const roofY = ({ topY }: CabSurface) => topY - ROOF_CROWN

export function addRoof(pen: CabPen, layout: TruckLayout, m: SceneMaterials) {
  const { surface, detail } = pen
  const { look, topY, shoulderY, backX, mid, half } = surface
  // Mép trước nóc, ngay sau chỗ thân bo vào nóc
  const [edgeX] = surface.at(0, shoulderY)
  const frontX = edgeX + look.roofEdge
  const height = deflectorHeight(surface, layout)
  if (height > 0) {
    const [x0, x1] = [frontX + 0.12, backX - 0.04]
    const wide = half - 0.14
    // Sống cánh gió dựng dần từ mép trước lên lưng cabin; hai má bo xuống nóc
    const across: readonly (readonly [z: number, rise: number])[] = [[-1, 0], [-0.97, 0.62], [-0.86, 0.92], [-0.45, 1], [0.45, 1], [0.86, 0.92], [0.97, 0.62], [1, 0]]
    const along = steps(0, 1, detail ? 6 : 3)
    pen.add(gridOf(along, across.map((_, i) => i), (t, i) => {
      const [z, rise] = across[i]!
      const lift = height * Math.sin((t * Math.PI) / 2) ** 1.15
      return [x0 + (x1 - x0) * t, roofY(surface) - 0.015 + (lift + 0.015) * rise, mid + wide * z * (0.86 + 0.14 * t)]
    }, true), m.cab)
    // Lưng cánh gió hở về phía thùng: một miếng tối
    pen.add(gridOf([0, 1, 2, 3], [0, 1], (i, v) => {
      const [z, rise] = across[i]!
      return [x1, roofY(surface) - 0.015 + (height + 0.015) * rise, mid + wide * z * (v ? -1 : 1)]
    }, true), m.outline)
  }
  if (look.roofLamps) {
    for (const k of [-0.62, -0.31, 0, 0.31, 0.62]) {
      const lamp = new SphereGeometry(0.045, detail ? 8 : 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.9, 1.3)
      pen.add(lamp.translate(frontX + 0.04, topY - ROOF_CROWN * (1 + k * k) - 0.004, mid + half * k), m.marker)
    }
  }
  if (look.visor) {
    // Tấm che nắng trên mép kính, chìa ra trước rồi cụp xuống
    const reach = surface.marks[0] * 0.98
    pen.add(gridOf(steps(-reach, reach, 6), [0, 1, 2], (s, i) => {
      const [y, out] = [[shoulderY - 0.13, 0.15], [shoulderY - 0.03, 0.11], [shoulderY + 0.03, 0.005]][i]! as [number, number]
      return surface.at(s, y, out)
    }), m.trim)
  }
  if (look.horns) {
    for (const side of [-1, 1]) {
      const horn = new CylinderGeometry(0.022, 0.05, 0.42, detail ? 10 : 6).rotateZ(Math.PI / 2)
      pen.add(horn.translate(frontX + 0.42, topY + 0.045, mid + side * (half - 0.1)), m.metal)
    }
  }
}
