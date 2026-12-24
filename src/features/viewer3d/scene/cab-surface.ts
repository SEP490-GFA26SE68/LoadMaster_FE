import { CAB_LOOKS, type CabLook } from './cab-looks'
import type { TruckLayout } from './truck-layout'
import type { P3 } from './van-surface'

/**
 * Mặt cong của cabin xe tải lật đầu (thuần): đường bao nhìn từ trên — mặt trước hơi cong, hai góc bo, hai hông thẳng tới lưng — chạy
 * theo cao độ; trên chân kính mặt trước ngả về sau theo góc của từng loại, hông thu vào rất nhẹ. Mọi chi tiết mặt trước, kính, viền
 * cửa đặt theo cùng mặt này nên luôn bám đúng thân. Khung bao (trước, lưng, đáy, nóc, rộng) lấy từ `layout.cab`, không tự đặt.
 */
export interface CabSurface {
  readonly look: CabLook
  readonly frontX: number
  readonly backX: number
  readonly bottomY: number
  readonly beltY: number
  readonly topY: number
  /** Chỗ thân bắt đầu bo vào nóc */
  readonly shoulderY: number
  readonly mid: number
  readonly half: number
  /** Mốc dọc đường bao ngang chân kính, đo từ giữa mặt trước ra mỗi bên (m): hết mặt trước, hết góc bo, tới lưng cabin */
  readonly marks: readonly [front: number, corner: number, back: number]
  /** Điểm trên vỏ: `s` đo dọc đường bao (âm là bên z nhỏ), `y` cao độ; `out` nhô ra ngoài theo pháp tuyến nhìn từ trên */
  at(s: number, y: number, out?: number): P3
  /** `s` của điểm bên hông cách mũi xe tới `x` ở cao độ `y` */
  alongSide(x: number, y: number): number
}

/** Kính bắt đầu ngả dần trong quãng này trên chân kính. */
const BLEND = 0.1
/** Nóc hẹp hơn thân mỗi bên. */
const TUCK = 0.03
/** Nóc hơi khum. */
export const ROOF_CROWN = 0.02

export function cabSurface({ cab, cabKind }: Pick<TruckLayout, 'cab' | 'cabKind'>): CabSurface {
  const look = CAB_LOOKS[cabKind ?? 'light']
  const { frontX, backX, bottomY, beltY, topY } = cab
  const { corner, bow, chin } = look
  const half = (cab.z[1] - cab.z[0]) / 2, mid = (cab.z[0] + cab.z[1]) / 2
  // Góc bo nối tiếp độ cong mặt trước: bắt đầu ở góc `turn` chứ không ở 0
  let flat = half - corner
  for (let i = 0; i < 4; i++) flat = half - corner * (1 - Math.sin(Math.atan2(2 * bow, flat)))
  const turn = Math.atan2(2 * bow, flat)
  const sweep = Math.PI / 2 - turn
  /** Hông bắt đầu cách mũi chừng này */
  const sideStart = bow + corner * Math.cos(turn)
  const marks = [flat, flat + corner * sweep, flat + corner * sweep + (backX - frontX - sideStart)] as const

  const slope = Math.tan(look.rakeDeg * Math.PI / 180)
  const lean = (y: number) => {
    const over = y - beltY
    if (over <= 0) return chin * (over / (beltY - bottomY)) ** 2
    return slope * (over < BLEND ? over ** 2 / (2 * BLEND) : over - BLEND / 2)
  }
  const tuck = (y: number) => (y <= beltY ? 0 : TUCK * ((y - beltY) / (topY - beltY)) ** 2)

  const plan = (s: number, y: number): { x: number; z: number; angle: number } => {
    const front = frontX + lean(y), narrow = tuck(y)
    const reach = Math.abs(s)
    if (reach <= marks[0]) {
      const t = reach / marks[0]
      return { x: front + bow * t * t, z: (flat - narrow) * t, angle: Math.atan2(2 * bow * t, flat) }
    }
    if (reach <= marks[1]) {
      const angle = turn + sweep * (reach - marks[0]) / (marks[1] - marks[0])
      return { x: front + bow + corner * (Math.cos(turn) - Math.cos(angle)), z: flat - narrow + corner * (Math.sin(angle) - Math.sin(turn)), angle }
    }
    const from = front + sideStart
    return { x: from + (backX - from) * (reach - marks[1]) / (marks[2] - marks[1]), z: half - narrow, angle: Math.PI / 2 }
  }

  return {
    look, frontX, backX, bottomY, beltY, topY, mid, half, marks,
    shoulderY: topY - ROOF_CROWN - look.roofEdge,
    at(s, y, out = 0) {
      const { x, z, angle } = plan(s, y)
      return [x - Math.cos(angle) * out, y, mid + (s < 0 ? -1 : 1) * (z + Math.sin(angle) * out)]
    },
    alongSide(x, y) {
      const from = frontX + lean(y) + sideStart
      return marks[1] + (marks[2] - marks[1]) * (x - from) / (backX - from)
    },
  }
}
