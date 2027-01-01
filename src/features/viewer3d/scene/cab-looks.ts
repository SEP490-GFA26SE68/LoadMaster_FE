import type { CabKind } from './cab-shape'

/**
 * Mặt trước của bốn cabin xe tải (thuần): góc ngả kính, độ cong, đèn, ga-lăng, cản, gương, bậc và đồ trên nóc. Dáng chung của từng
 * hạng xe, không theo hãng nào; chỉ đổi hình, không bao giờ hiện chữ trên giao diện.
 */
export interface CabLook {
  /** Kính gió ngả về sau so với phương đứng */
  readonly rakeDeg: number
  /** Bán kính góc trước nhìn từ trên; giữa mặt trước nhô hơn chỗ bắt đầu góc bo */
  readonly corner: number
  readonly bow: number
  /** Bán kính bo vào nóc, và đáy mặt trước thu vào */
  readonly roofEdge: number
  readonly chin: number
  /** `teardrop` giọt nước ôm góc · `twin` hai chóa phẳng · `bumper` chữ nhật trong cản · `tiered` hai tầng trong cản kèm đèn gầm */
  readonly lamp: 'teardrop' | 'twin' | 'bumper' | 'tiered'
  readonly grille: {
    readonly slats: number
    /** Đáy, đỉnh theo phần chiều cao mặt trước dưới kính; nửa rộng theo phần mặt phẳng trước, ở đáy và ở đỉnh */
    readonly low: number
    readonly high: number
    readonly foot: number
    readonly head: number
    readonly rim: boolean
  }
  /** `body` liền màu sơn · `band` dải đen · `split` đen ba mảnh · `step` đen có bậc đứng lau kính */
  readonly bumper: 'body' | 'band' | 'split' | 'step'
  readonly mirror: 'single' | 'pair' | 'frame' | 'frame-front'
  readonly steps: 1 | 2
  readonly handrail: 'none' | 'short' | 'long'
  /** Tấm che nắng trên kính, đèn cờ và còi hơi trên nóc */
  readonly visor: boolean
  readonly roofLamps: boolean
  readonly horns: boolean
}

export const CAB_LOOKS: Record<CabKind, CabLook> = {
  light: {
    rakeDeg: 16, corner: 0.16, bow: 0.12, roofEdge: 0.13, chin: 0.05, lamp: 'teardrop',
    grille: { slats: 1, low: 0.63, high: 0.77, foot: 0.72, head: 0.78, rim: false },
    bumper: 'body', mirror: 'single', steps: 1, handrail: 'none', visor: false, roofLamps: false, horns: false,
  },
  medium: {
    rakeDeg: 12, corner: 0.14, bow: 0.1, roofEdge: 0.12, chin: 0.04, lamp: 'twin',
    grille: { slats: 2, low: 0.5, high: 0.8, foot: 0.8, head: 0.86, rim: false },
    bumper: 'band', mirror: 'pair', steps: 1, handrail: 'short', visor: false, roofLamps: false, horns: false,
  },
  heavy: {
    rakeDeg: 8, corner: 0.12, bow: 0.08, roofEdge: 0.1, chin: 0.02, lamp: 'bumper',
    grille: { slats: 5, low: 0.16, high: 0.84, foot: 0.74, head: 0.84, rim: false },
    bumper: 'split', mirror: 'frame', steps: 2, handrail: 'long', visor: false, roofLamps: true, horns: false,
  },
  'heavy-tandem': {
    rakeDeg: 7, corner: 0.12, bow: 0.08, roofEdge: 0.1, chin: 0.02, lamp: 'tiered',
    grille: { slats: 6, low: 0.06, high: 0.88, foot: 0.52, head: 0.72, rim: true },
    bumper: 'step', mirror: 'frame-front', steps: 2, handrail: 'long', visor: true, roofLamps: true, horns: true,
  },
}
