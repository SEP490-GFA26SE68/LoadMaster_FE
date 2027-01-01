import type { CabPen, Section } from './cab-pen'
import { discOutline, onSide, SIDES } from './cab-pen'
import type { CabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'
import type { P2 } from './van-shape'

/**
 * Cản trước của bốn cabin (thuần): liền màu sơn có hốc gió và đèn gầm (nhẹ) · nửa trên sơn, nửa dưới đen (trung) · đen dày ba mảnh
 * (nặng) · đen dày có bậc thép đứng lau kính (ba trục). Cản ôm hai góc rồi dừng ngay đầu hông, chừa chỗ cho bậc lên cabin.
 */
export interface BumperArea {
  readonly bottom: number
  readonly top: number
  /** Đầu cản bên hông, theo `s` của `CabSurface` */
  readonly reach: number
  /** Mặt cản nhô khỏi vỏ cabin */
  readonly out: number
}

const OUT = { body: 0.06, band: 0.07, split: 0.09, step: 0.1 } as const
/** Khe giữa ba mảnh cản, ở phần này của nửa mặt trước. */
const SPLIT_AT = 0.5, SPLIT_GAP = 0.014

export function bumperArea(surface: CabSurface, { groundY, wheelY, wheelRadius }: Pick<TruckLayout, 'groundY' | 'wheelY' | 'wheelRadius'>): BumperArea {
  return {
    bottom: Math.max(groundY + 0.22, wheelY - wheelRadius * 0.1),
    top: surface.bottomY + 0.06,
    reach: surface.marks[1] + 0.02,
    out: OUT[surface.look.bumper],
  }
}

/** Tiết diện bo hai mép; `lip` là phần nhô ở hai mép so với mặt. */
const section = (bottom: number, top: number, out: number, edge = 0.035): Section =>
  [[bottom, 0], [bottom, out * 0.6], [bottom + edge, out], [top - edge, out], [top, out * 0.6], [top, 0]]

export function addBumper(pen: CabPen, area: BumperArea, m: SceneMaterials) {
  const { surface, detail } = pen
  const { bottom, top, reach, out } = area
  const [front] = surface.marks
  const height = top - bottom, y = (part: number) => bottom + height * part
  const plate = (at: number) => pen.trapezoid([0.17, y(at) - 0.055], [0.17, y(at) + 0.055], out + 0.01, m.light)

  switch (surface.look.bumper) {
    case 'body':
      pen.sweep(section(bottom, top, out), -reach, reach, m.trim)
      pen.trapezoid([front * 0.5, y(0.14)], [front * 0.6, y(0.4)], out + 0.004, m.chassis)
      if (detail) for (const side of SIDES) pen.slab(onSide(discOutline(front * 0.82, y(0.27), 0.05), side), out + 0.006, m.light)
      plate(0.62)
      break
    case 'band':
      pen.sweep(section(bottom, y(0.56), out + 0.012), -reach, reach, m.trim)
      pen.sweep(section(y(0.56), top, out), -reach, reach, m.cab)
      pen.trapezoid([front * 0.56, y(0.12)], [front * 0.6, y(0.4)], out + 0.016, m.outline)
      plate(0.7)
      break
    case 'split': {
      const cut = front * SPLIT_AT
      pen.sweep(section(bottom, top, out), -cut, cut, m.trim)
      for (const side of SIDES) {
        const [from, to] = side < 0 ? [-reach, -cut - SPLIT_GAP] : [cut + SPLIT_GAP, reach]
        pen.sweep(section(bottom + 0.02, top, out + 0.006), from, to, m.trim)
      }
      pen.trapezoid([cut * 0.9, y(0.12)], [cut * 0.9, y(0.42)], out + 0.004, m.outline)
      plate(0.66)
      break
    }
    case 'step':
      pen.sweep(section(bottom, top, out), -reach, reach, m.trim)
      pen.trapezoid([front * 0.4, y(0.14)], [front * 0.46, y(0.46)], out + 0.004, m.outline)
      // Bậc thép đứng lau kính, nhô ra trên mép cản
      pen.sweep([[top - 0.035, out - 0.02], [top - 0.035, out + 0.045], [top - 0.008, out + 0.045], [top - 0.008, out - 0.02]], -front * 0.46, front * 0.46, m.metal)
      plate(0.68)
  }
  if (!detail) return
  // Khe giữa cản và thân
  const seam: P2[] = [[-reach, top + 0.006], [reach, top + 0.006]]
  pen.line(seam, 0.012, 0.004, m.outline)
}
