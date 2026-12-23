import type { CabPen } from './cab-pen'
import type { CabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import type { P2 } from './van-shape'

/**
 * Mặt trước cabin dưới chân kính (thuần): rãnh lấy gió, mảng ga-lăng và các nan — một khe mảnh (nhẹ), hai khe rộng (trung), mảng đen
 * lớn năm nan (nặng), sáu nan sáng trong viền sáng (ba trục). Không chữ, không huy hiệu.
 */

/** Đáy mảng ga-lăng thấp nhất: ngay trên mép cản. */
const ABOVE_BUMPER = 0.08

/** Nửa bề rộng và cao độ ở đáy, ở đỉnh mảng ga-lăng. */
export function grilleArea({ look: { grille }, marks: [front], bottomY, beltY }: CabSurface): { readonly foot: P2; readonly head: P2 } {
  const base = bottomY + ABOVE_BUMPER
  const y = (part: number) => base + (beltY - base) * part
  return { foot: [front * grille.foot, y(grille.low)], head: [front * grille.head, y(grille.high)] }
}

export function addFront({ surface, detail, line, sweep, trapezoid }: CabPen, m: SceneMaterials) {
  const { look: { grille: { slats, rim } }, marks: [front], beltY } = surface
  const { foot, head } = grilleArea(surface)
  const halfAt = (y: number) => foot[0] + (head[0] - foot[0]) * ((y - foot[1]) / (head[1] - foot[1]))
  const large = slats > 2

  // Rãnh lấy gió ngay dưới kính và nếp gấp của nắp trước
  trapezoid([front * 0.97, beltY - 0.03], [front * 0.99, beltY + 0.034], 0.005, m.chassis)
  if (detail) line([[-front, beltY - 0.055], [front, beltY - 0.055]], 0.008, 0.003, m.chassis)

  trapezoid(foot, head, 0.008, large ? m.wheel : m.chassis)
  const pitch = (head[1] - foot[1]) / slats
  const thick = Math.min(large ? 0.07 : 0.03, pitch * 0.5)
  const color = slats === 1 ? m.trim : large && !rim ? m.chassis : m.metal
  for (let i = 0; i < slats; i += 1) {
    const y = foot[1] + pitch * (i + 0.5), low = y - thick / 2, high = y + thick / 2
    const half = halfAt(low) - 0.035
    if (detail) sweep([[low, 0.008], [low, 0.026], [high, 0.034], [high, 0.008]], -half, half, color)
    else trapezoid([half, low], [half, high], 0.02, color)
  }
  if (rim) line([[-foot[0], foot[1]], [foot[0], foot[1]], [head[0], head[1]], [-head[0], head[1]]], 0.034, 0.024, m.metal, true)
}
