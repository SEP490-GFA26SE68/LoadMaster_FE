import type { BumperArea } from './cab-bumper'
import { bumperArea } from './cab-bumper'
import { discOutline, onSide, shrink, SIDES, type CabPen } from './cab-pen'
import type { CabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'
import { roundedOutline } from './van-mesh'
import type { P2 } from './van-shape'

/**
 * Đèn trước của bốn cabin (thuần), viền theo (s, y) của `CabSurface`, khai cho bên z lớn: giọt nước ôm góc (nhẹ) · hai chóa tròn trong
 * hốc tối (trung) · chữ nhật trong cản (nặng) · hai tầng trong cản kèm đèn gầm (ba trục). Hình vẽ và điểm neo hoạt ảnh
 * (`truck-lamps.ts`) đọc cùng số.
 */
export interface CabLampAreas {
  readonly head: readonly (readonly P2[])[]
  readonly indicator: readonly P2[]
  readonly fog: readonly P2[] | null
  /** Hốc tối chứa các chóa; `null` là chụp đèn liền thân */
  readonly housing: readonly P2[] | null
  /** Mặt mang đèn nhô khỏi vỏ cabin chừng này */
  readonly out: number
}

/** Bước lưới của đèn nằm trên phần mặt trước gần phẳng. */
const FLAT_GRAIN = 0.3
const box = (s0: number, y0: number, s1: number, y1: number, radius: number) => roundedOutline([[s0, y0], [s1, y0], [s1, y1], [s0, y1]], radius, 2)

export function cabLampAreas(surface: CabSurface, layout: Pick<TruckLayout, 'groundY' | 'wheelY' | 'wheelRadius'>, bumper: BumperArea = bumperArea(surface, layout)): CabLampAreas {
  const { look, bottomY, beltY, marks: [front, corner] } = surface
  const face = (part: number) => bottomY + (beltY - bottomY) * part
  const low = (part: number) => bumper.bottom + (bumper.top - bumper.bottom) * part
  const bend = corner - front
  switch (look.lamp) {
    case 'teardrop': {
      // Phần ngoài của góc bo là xi-nhan, đủ rộng để nhìn thẳng từ trước vẫn thấy
      const end = corner - bend * 0.62
      return {
        head: [roundedOutline([[front - 0.32, face(0.46)], [front - 0.03, face(0.37)], [end, face(0.36)], [end, face(0.6)], [front - 0.05, face(0.58)]], 0.035, 3)],
        indicator: roundedOutline([[end + 0.008, face(0.37)], [corner, face(0.41)], [corner, face(0.56)], [end + 0.008, face(0.6)]], 0.02, 2),
        fog: null, housing: null, out: 0,
      }
    }
    case 'twin': {
      const radius = Math.min(0.09, (beltY - bottomY) * 0.1)
      const y = face(0.34), first = front - 0.24
      return {
        head: [discOutline(first, y, radius), discOutline(first + radius * 2 + 0.02, y, radius)],
        indicator: box(front + 0.06, face(0.26), corner - 0.004, face(0.42), 0.02),
        fog: null, housing: box(first - radius - 0.03, face(0.2), front + 0.05, face(0.475), 0.05), out: 0,
      }
    }
    case 'bumper':
      return {
        head: [box(front - 0.4, low(0.36), front, low(0.76), 0.025)],
        indicator: box(front + 0.018, low(0.36), corner - 0.012, low(0.76), 0.02),
        fog: null, housing: box(front - 0.42, low(0.31), corner, low(0.81), 0.03), out: bumper.out + 0.006,
      }
    case 'tiered':
      return {
        head: [box(front - 0.42, low(0.56), front, low(0.84), 0.025), box(front - 0.42, low(0.2), front, low(0.46), 0.025)],
        indicator: box(front + 0.018, low(0.56), corner - 0.012, low(0.84), 0.02),
        fog: box(front + 0.018, low(0.2), corner - 0.012, low(0.46), 0.02),
        housing: box(front - 0.44, low(0.15), corner, low(0.89), 0.03), out: bumper.out,
      }
  }
}

/** Hốc tối, chụp đèn nổi, lòng chóa kim loại và xi-nhan hổ phách ở hai bên. */
export function addCabLamps(pen: CabPen, areas: CabLampAreas, m: SceneMaterials) {
  const { out } = areas, [front] = pen.surface.marks
  for (const side of SIDES) {
    if (areas.housing) pen.slab(onSide(areas.housing, side), out + 0.004, m.outline)
    for (const lens of areas.head) {
      // Đèn nằm trọn trên mặt trước gần phẳng: một vòng tam giác là đủ
      const grain = lens.every(([s]) => s <= front + 0.001) ? FLAT_GRAIN : undefined
      pen.pad(onSide(lens, side), out + 0.018, m.light, out, grain)
      if (pen.detail) pen.slab(onSide(shrink(lens, 0.82), side), out + 0.02, m.metal, grain)
      if (pen.detail) pen.slab(onSide(shrink(lens, 0.68), side), out + 0.022, m.light, grain)
    }
    pen.pad(onSide(areas.indicator, side), out + 0.014, m.marker, out)
    if (areas.fog) pen.slab(onSide(areas.fog, side), out + 0.012, m.light)
  }
}
