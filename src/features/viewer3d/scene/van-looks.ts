import type { VanBodyStyle } from '@/types/vehicle-body-style'

/**
 * Nét riêng của từng kiểu van (AGENTS mục 7) — số đo ước theo ảnh xe thật cùng cỡ, không logo hay tên hãng: đèn pha, lưới tản nhiệt, gương,
 * đèn hậu, cửa lùa, gân thân. Dáng thân và cỡ bánh nằm ở `van-shape.ts`. Đơn vị m; tỉ lệ thì ghi rõ. Dữ liệu thuần.
 */
export interface VanLook {
  /** `outer`: mép ngoài của đèn theo σ (1 = góc xe) */
  readonly headlamp: { readonly kind: 'round' | 'drop' | 'slim' | 'tower'; readonly width: number; readonly height: number; readonly outer: number }
  /** `half`: nửa rộng theo nửa thân xe */
  readonly grille: { readonly place: 'slit' | 'nose' | 'bumper' | 'mouth'; readonly half: number; readonly height: number; readonly slats: number }
  /** Cao × rộng × sâu; hai mặt gương là gương lớn kèm gương cầu nhỏ */
  readonly mirror: { readonly size: readonly [number, number, number]; readonly panes: 1 | 2 }
  /** `from`: đáy đèn hậu theo chiều cao lòng thùng; `null` là ngay trên cản sau */
  readonly tailLamp: { readonly height: number; readonly from: number | null }
  /** Cửa lùa: hai bên hay chỉ bên lề (z nhỏ); rộng tối đa; ray dài chừng này phần còn lại sau cửa */
  readonly sliding: { readonly both: boolean; readonly width: number; readonly rail: number }
  /** Gân dập dọc thân theo chiều cao lòng thùng; số gân đứng giữa cửa lùa và trụ D */
  readonly ribs: { readonly belt: readonly number[]; readonly upright: number }
  /** Nẹp nhựa sẫm chân hông cao chừng này trên mép sàn, và đèn cờ hông */
  readonly cladding: number
  readonly sideMarkers: boolean
  /** Máng nước dọc mép nóc */
  readonly gutter: boolean
  /**
   * Cửa sau: kính (lề hai bên theo bề rộng tấm cửa; mép trên, mép dưới tính từ mép trên cửa theo chiều cao), tâm hốc biển số (như trên),
   * tay nắm và gờ hướng gió ở mép trên
   */
  readonly rear: VanRearLook
}

export interface VanRearLook {
  readonly glass: { readonly side: number; readonly top: number; readonly bottom: number }
  readonly plate: number
  readonly handle: 'bar' | 'strip' | 'garnish' | 'lever'
  readonly spoiler: boolean
}

export const VAN_LOOKS: Record<VanBodyStyle, VanLook> = {
  VAN_MINI_FLAT: {
    headlamp: { kind: 'round', width: 0.24, height: 0.14, outer: 0.93 },
    grille: { place: 'slit', half: 0.34, height: 0.06, slats: 0 },
    mirror: { size: [0.16, 0.12, 0.07], panes: 1 },
    tailLamp: { height: 0.18, from: null },
    sliding: { both: true, width: 0.78, rail: 0.7 },
    ribs: { belt: [0.4], upright: 0 },
    cladding: 0, sideMarkers: false, gutter: true,
    rear: { glass: { side: 0.05, top: 0.08, bottom: 0.59 }, plate: 0.8, handle: 'bar', spoiler: false },
  },
  VAN_MINI_HOOD: {
    headlamp: { kind: 'drop', width: 0.3, height: 0.16, outer: 0.965 },
    grille: { place: 'nose', half: 0.34, height: 0.06, slats: 1 },
    mirror: { size: [0.18, 0.14, 0.09], panes: 1 },
    tailLamp: { height: 0.34, from: 0.3 },
    sliding: { both: false, width: 0.85, rail: 0.55 },
    ribs: { belt: [0.36], upright: 0 },
    cladding: 0, sideMarkers: false, gutter: false,
    rear: { glass: { side: 0.14, top: 0.1, bottom: 0.45 }, plate: 0.72, handle: 'strip', spoiler: false },
  },
  VAN_MID: {
    headlamp: { kind: 'slim', width: 0.46, height: 0.12, outer: 0.985 },
    grille: { place: 'bumper', half: 0.6, height: 0.1, slats: 2 },
    mirror: { size: [0.24, 0.17, 0.1], panes: 1 },
    tailLamp: { height: 0.52, from: 0.26 },
    sliding: { both: false, width: 1.05, rail: 0.85 },
    ribs: { belt: [0.3, 0.52], upright: 0 },
    cladding: 0, sideMarkers: false, gutter: false,
    rear: { glass: { side: 0.045, top: 0.09, bottom: 0.49 }, plate: 0.76, handle: 'garnish', spoiler: true },
  },
  VAN_LARGE: {
    headlamp: { kind: 'tower', width: 0.26, height: 0.3, outer: 0.95 },
    grille: { place: 'mouth', half: 0.56, height: 0.2, slats: 3 },
    mirror: { size: [0.34, 0.18, 0.12], panes: 2 },
    tailLamp: { height: 0.78, from: 0.14 },
    sliding: { both: false, width: 1.3, rail: 0.75 },
    ribs: { belt: [0.24], upright: 3 },
    cladding: 0.09, sideMarkers: true, gutter: false,
    rear: { glass: { side: 0.14, top: 0.07, bottom: 0.46 }, plate: 0.7, handle: 'lever', spoiler: false },
  },
}
