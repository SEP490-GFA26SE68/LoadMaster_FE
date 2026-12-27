import type { TruckLayout } from '../scene/truck-layout'
import { vehicleAnchors, type LampAnchor } from '../scene/vehicle-anchors'
import { LAMP } from './drive-lamps'

export const BEAM_LENGTH = 6
/** Quầng sáng rộng gấp chừng này lần mặt đèn, và không nhỏ hơn 28 cm để còn thấy ở toàn cảnh. */
const GLOW_SCALE = 2.4
const GLOW_MIN_HALF = 0.14
/** Quầng đứng trước mặt đèn chừng này để không trùng mặt kính đèn. */
const GLOW_GAP = 0.03
const BEAM_HALF_WIDTH = 1
const BEAM_HALF_HEIGHT = 0.34
/** Luồng sáng chúc xuống, vẫn không chạm đất. */
const BEAM_DROP = 0.26

/**
 * Lưới đèn của xe, theo hệ trục nhóm xe (m): mỗi đèn một quầng, mỗi đèn pha thêm một luồng sáng (một tấm nằm, một tấm đứng). Gộp một
 * lưới nên cả xe chỉ thêm một lần vẽ; quầng đứng trước trong `index` để bậc thấp vẽ mỗi phần đó (`glowIndices`).
 */
export type LightGeometry = {
  /** Tâm đèn với quầng (shader tự quay tấm về phía camera), đỉnh thật với luồng sáng. */
  position: number[]
  /** Quầng: −1 → 1 hai chiều. Luồng: (0 ở đèn → 1 ở cuối, −1 → 1 bề ngang). */
  spot: number[]
  /** Nhóm đèn (`LAMP`), phía đèn nhìn ra (−1 / +1), nửa rộng, nửa cao của quầng; luồng sáng có cỡ 0. */
  lamp: number[]
  index: number[]
  glowIndices: number
}

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const

export function lightGeometry(layout: TruckLayout): LightGeometry {
  const out: LightGeometry = { position: [], spot: [], lamp: [], index: [], glowIndices: 0 }
  const { headlamps, tailLamps, brakeLamps, indicators } = vehicleAnchors(layout)

  const quad = (corners: readonly { at: readonly [number, number, number]; spot: readonly [number, number] }[], lamp: readonly number[]) => {
    const first = out.position.length / 3
    for (const { at, spot } of corners) { out.position.push(...at); out.spot.push(...spot); out.lamp.push(...lamp) }
    out.index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const glow = (group: number) => ({ center: [x, y, z], width, height, facing }: LampAnchor) => {
    const at = [x + facing * GLOW_GAP, y, z] as const
    const half = (size: number) => Math.max(GLOW_MIN_HALF, (size * GLOW_SCALE) / 2)
    quad(CORNERS.map((spot) => ({ at, spot })), [group, facing, half(width), half(height)])
  }
  /** `across` là chiều xoè của tấm: ngang (z) hay đứng (y). */
  const beam = ({ center: [x, y, z], width, height }: LampAnchor, across: 'y' | 'z') => {
    const near = (across === 'z' ? width : height) / 2
    const far = across === 'z' ? BEAM_HALF_WIDTH : BEAM_HALF_HEIGHT
    const corner = (along: 0 | 1, side: -1 | 1) => {
      const spread = side * (along === 0 ? near : far)
      const at = [x - GLOW_GAP - along * BEAM_LENGTH, y - along * BEAM_DROP + (across === 'y' ? spread : 0), z + (across === 'z' ? spread : 0)] as const
      return { at, spot: [along, side] as const }
    }
    quad([corner(0, -1), corner(1, -1), corner(1, 1), corner(0, 1)], [LAMP.head, -1, 0, 0])
  }

  headlamps.forEach(glow(LAMP.head))
  tailLamps.forEach(glow(LAMP.tail))
  brakeLamps.forEach(glow(LAMP.brake))
  // Trong mỗi cặp, đèn ở z nhỏ — bên phải xe — đứng trước
  indicators.forEach((lamp, i) => glow(i % 2 === 0 ? LAMP.right : LAMP.left)(lamp))
  out.glowIndices = out.index.length
  for (const lamp of headlamps) { beam(lamp, 'z'); beam(lamp, 'y') }
  return out
}
