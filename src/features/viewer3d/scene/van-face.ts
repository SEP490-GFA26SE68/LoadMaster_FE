import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { headlampArea } from './van-lamps'
import { VAN_LOOKS } from './van-looks'
import { gridOf, patchOf, ribbonOf, roundedOutline, steps } from './van-mesh'
import type { P2 } from './van-shape'
import { lowerRows, noseColumns } from './van-skin'
import type { VanSurface } from './van-surface'

/**
 * Mặt trước của van — thứ phân biệt bốn kiểu ngay từ xa: khe mảnh giữa hai đèn tròn (mũi phẳng), lưới nhỏ một nan (mũi ngắn), lưới thấp nằm
 * trong cản kèm nẹp sáng nối hai đèn (cỡ trung), miệng lưới lớn ba nan có viền (van lớn). Mọi miếng lấy điểm từ `VanSurface` nên bám mặt cong
 * và nằm trước lòng thùng. Không logo: giữa lưới chỉ là một thanh kim loại trơn.
 */

/** Nẹp chân cản và cản nhựa nhô khỏi sơn chừng này. */
export const CHIN_LIFT = 0.008
/** Nửa rộng hốc gió dưới cản theo nửa thân xe; 0 là lưới tản nhiệt đã nằm ở đó. */
const INTAKE_HALF = { slit: 0.3, nose: 0.5, bumper: 0, mouth: 0.62 } as const
/** Tâm đèn sương mù theo nửa thân xe; `null` là không có. */
const FOG_AT = { slit: null, nose: 0.7, bumper: 0.8, mouth: 0.76 } as const

export type Add = (part: BufferGeometry, color: string) => void
export const adder = (parts: BufferGeometry[]): Add => (part, color) => parts.push(tintGeometry(part, color))
export const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

const bumperHeight = ({ profile, shape }: VanSurface) => profile.bumperTop - shape.sillY
/** Đỉnh nẹp đen chân cản. */
export const chinTop = (surface: VanSurface) => surface.shape.sillY + Math.min(0.1, bumperHeight(surface) * 0.28)

/** Lưới tản nhiệt trên mặt mũi: đáy, đỉnh và nửa rộng ở đáy, đỉnh (m). */
export interface GrilleArea { readonly bottom: number; readonly top: number; readonly low: number; readonly high: number }

export function grilleArea(surface: VanSurface): GrilleArea {
  const { profile, shape, width } = surface
  const { place, half, height } = VAN_LOOKS[shape.style].grille
  const wide = (half * width) / 2
  if (place === 'bumper') {
    const bottom = chinTop(surface) + 0.016
    return { bottom, top: Math.min(bottom + height, profile.bumperTop - 0.02), low: wide * 0.9, high: wide }
  }
  const lamps = headlampArea(surface)
  const top = place === 'slit' ? (lamps.bottom + lamps.top + height) / 2 : profile.hoodEdge - 0.03
  return { bottom: Math.max(profile.bumperTop + 0.01, top - height), top, low: wide * (place === 'mouth' ? 0.84 : 0.95), high: wide }
}

/** Mặt mũi. Bản gọn (`detail` tắt) giữ nẹp chân cản, hốc gió và mảng lưới: đủ để nhận ra kiểu xe. */
export function addFace(parts: BufferGeometry[], surface: VanSurface, m: SceneMaterials, detail: boolean) {
  const add = adder(parts)
  const { profile, shape, width } = surface
  const { grille: look, cladding } = VAN_LOOKS[shape.style]
  const half = width / 2
  const step = detail ? 0.1 : 0.3
  const on = (by: number) => ([q, y]: P2) => surface.frontPoint(y, q / half, by * (detail ? 1 : 3))
  const slab = (corners: P2[], radius: number, by: number, color: string) =>
    add(patchOf(roundedOutline(corners, radius, detail ? 4 : 1), step, on(by)), color)
  addBumper(add, surface, m, detail, cladding > 0)

  const bumper = bumperHeight(surface), chin = chinTop(surface)
  const intake = [chin + bumper * 0.1, chin + bumper * 0.42] as const
  const open = INTAKE_HALF[look.place] * half
  if (open && intake[1] - intake[0] > 0.03) slab(rect(-open, intake[0], open, intake[1]), 0.03, 0.013, m.chassis)

  const grille = grilleArea(surface)
  const corners: P2[] = [[-grille.low, grille.bottom], [grille.low, grille.bottom], [grille.high, grille.top], [-grille.high, grille.top]]
  const tall = grille.top - grille.bottom, middle = (grille.top + grille.bottom) / 2
  if (tall > 0.02) slab(corners, Math.min(0.045, tall * 0.45), look.place === 'bumper' ? 0.013 : 0.006, m.outline)
  if (!detail) return

  const lift = look.place === 'bumper' ? 0.02 : 0.014
  const bar = (y: number, reach: number, thick: number, color: string) => add(ribbonOf([[-reach, y], [reach, y]], thick, step, on(lift)), color)
  const reachAt = (y: number) => grille.low + (grille.high - grille.low) * ((y - grille.bottom) / tall)
  for (let i = 1; i <= look.slats; i++) {
    const y = grille.bottom + (tall * i) / (look.slats + 1)
    bar(y, reachAt(y) * 0.95, look.place === 'mouth' ? 0.02 : 0.012, m.metal)
  }
  if (look.place === 'slit') bar(middle, 0.07, 0.022, m.light)
  if (look.place === 'mouth') add(ribbonOf(roundedOutline(corners, 0.04, 3), 0.014, step, on(0.012), false, true), m.light)
  if (look.place === 'bumper') {
    // Nẹp sáng nối liền hai đèn mảnh: nét riêng của van cỡ trung
    const lamps = headlampArea(surface)
    bar((lamps.bottom + lamps.top) / 2, lamps.inner * half - 0.012, 0.022, m.light)
  }
  addFogLamps(add, surface, FOG_AT[look.place], intake, on, m)

  // Nẹp đen chân kính và hai gạt mưa
  add(ribbonOf([[-0.78 * half, profile.cowl + 0.012], [0.78 * half, profile.cowl + 0.012]], 0.034, step, on(0.007)), m.chassis)
  const reach = Math.min(0.5 * half, (profile.glassTop - profile.cowl) * 0.8)
  for (const at of [-0.62, 0.02]) {
    add(ribbonOf([[at * half, profile.cowl + 0.03], [at * half + reach, profile.cowl + 0.075]], 0.014, 0.12, on(0.02)), m.outline)
  }
}

/** Đèn sương mù trong hốc đen: tròn ở van nhỏ, đứng ở van lớn. */
function addFogLamps(add: Add, surface: VanSurface, at: number | null, [low, high]: readonly [number, number], on: (by: number) => (p: P2) => readonly [number, number, number], m: SceneMaterials) {
  if (at === null) return
  const half = surface.width / 2, y = (low + high) / 2
  const r = Math.min(0.042, (high - low) * 0.4), stretch = surface.shape.style === 'VAN_LARGE' ? 1.5 : 1
  const disc = (side: number, k: number) => Array.from({ length: 12 }, (_, i): P2 =>
    [side * at * half + r * k * Math.cos((i * Math.PI) / 6), y + r * k * stretch * Math.sin((i * Math.PI) / 6)])
  for (const side of [-1, 1]) {
    add(patchOf(disc(side, 1.4), 0.12, on(0.013)), m.chassis)
    add(patchOf(disc(side, 0.95), 0.12, on(0.019)), m.light)
  }
}

/**
 * Nẹp đen dưới chân cản, ôm hết hai góc rồi vòng ra hông tới vòm bánh trước; van ốp nhựa thì cả cản là nhựa sẫm. Cùng hàng cột với vỏ sơn để
 * không bị vỏ chọc xuyên.
 */
function addBumper(add: Add, surface: VanSurface, m: SceneMaterials, detail: boolean, plastic: boolean) {
  const { shape, profile } = surface
  const rowsTo = (top: number, from = -Infinity) => [...lowerRows(surface, detail).filter((y) => y > from + 1e-3 && y < top - 1e-3), top]
  const firstArch = shape.axles[0]! - shape.archRadius - 0.022
  const wrap = (rows: readonly number[], lift: number, color: string) => {
    add(gridOf(noseColumns(detail), rows, (sigma, y) => surface.frontPoint(y, sigma, lift)), color)
    for (const side of [-1, 1] as const) {
      add(gridOf(steps(0, 1, detail ? 3 : 1), rows, (u, y) => {
        const from = surface.nose(y, side)[0]
        return surface.sidePoint(from + (firstArch - from) * u, y, side, lift)
      }, side < 0), color)
    }
  }
  const chin = chinTop(surface)
  if (plastic) wrap([chin, ...rowsTo(profile.bumperTop, chin)], CHIN_LIFT * 0.6, m.trim)
  wrap(rowsTo(chin), CHIN_LIFT, m.chassis)
}
