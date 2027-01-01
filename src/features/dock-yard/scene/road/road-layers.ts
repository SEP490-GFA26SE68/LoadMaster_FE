/** Bố cục của cảnh đường. Mỗi lớp phong cảnh là một dải ảnh lặp theo mét; lớp càng xa càng ít px cho một mét nên trôi càng chậm. */

/** Cỡ gốc của ảnh: số px của một mét ở làn đường. */
const BASE_METRE = 64
/** Xe dài 9,7 m (ảnh gồm cả bóng). */
export const TRUCK_M = 9.7
/** Biển báo cao 6,95 và rộng 4,9 lần cỡ biển. */
const SIGN = { width: 4.9, height: 6.95 }
/** Hai dòng: giờ kèm chữ, rồi thước. */
const BAR_PX = 116

export type RoadLayer = {
  readonly name: 'ridge' | 'hills' | 'fields' | 'lane'
  /** Sau chừng này mét thì ảnh lặp lại. */
  readonly period: number
  /** Px của một mét, chiều cao ảnh và chân lớp so với vệt bánh — đều ở cỡ gốc. */
  readonly density: number
  readonly height: number
  readonly foot: number
}

export const ROAD_LAYERS: readonly RoadLayer[] = [
  { name: 'ridge', period: 3200, density: 0.66, height: 228, foot: 282 },
  { name: 'hills', period: 3200, density: 0.74, height: 197, foot: 276 },
  { name: 'fields', period: 150, density: 7.6, height: 156.6, foot: 192 },
  { name: 'lane', period: 24, density: BASE_METRE, height: 755.2, foot: -176 },
]
/** Cụm nhà không lặp liền nhau mà đặt rời từng chỗ trên một vòng dài. */
export const HOUSES = { density: 4.3, length: 374, height: 256, foot: 286, loop: 1200, at: [60, 470, 840] } as const

export type RoadLayout = {
  readonly metre: number
  /** Tỷ lệ của các lớp xa: thu chậm hơn làn đường để màn nhỏ vẫn còn phong cảnh. */
  readonly far: number
  readonly bar: number
  /** Vệt bánh xe, tính từ đáy cảnh. */
  readonly ground: number
  /** Mép trái của xe. */
  readonly truck: number
  readonly sign: number
  readonly signHeight: number
  /** Chỗ biển đứng khi xe ở đúng mốc. */
  readonly signAt: number
  readonly compact: boolean
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export function roadLayout({ width, height, panel }: { width: number; height: number; panel: number }): RoadLayout {
  const room = width - panel
  const compact = room < 560
  if (compact) {
    // Màn hẹp: biển lấy phần đủ cho chữ trước, xe nhận phần còn lại; cột biển ngắn đi cho vừa chiều cao
    const sign = clamp(room * 0.086, 28, 40)
    const metre = Math.min((room - 24 - SIGN.width * sign) / TRUCK_M, 30)
    const ground = BAR_PX + metre * 1.25
    const signHeight = Math.min(height - ground - 1.3 * metre - 8, SIGN.height * sign)
    return { metre, far: 0.44, bar: BAR_PX, ground, truck: 10, sign, signHeight, signAt: room - 6 - 2.45 * sign, compact }
  }
  const metre = clamp(Math.min(height * 0.0711, Math.max(room * 0.058, 33)), 30, 84)
  const ground = BAR_PX + metre * 1.25
  const long = TRUCK_M * metre
  const sign = clamp(metre, 44, 76)
  const truck = Math.max(12, Math.min(room * 0.46 - long / 2, room - 16 - long - SIGN.width * sign))
  const signAt = Math.min(truck + long + 2.5 * sign, room - 2.5 * sign)
  return { metre, far: Math.max(metre / BASE_METRE, 0.7), bar: BAR_PX, ground, truck, sign, signHeight: SIGN.height * sign, signAt, compact }
}

export const layerScale = (name: RoadLayer['name'] | 'houses', { metre, far }: RoadLayout) => (name === 'lane' ? metre / BASE_METRE : far)

/** Chân lớp so với đáy cảnh: làn đường theo vệt bánh, lớp xa dựng tiếp từ mép trên của lề đường. */
export function layerBottom({ name, foot }: { name: RoadLayer['name'] | 'houses'; foot: number }, layout: RoadLayout): number {
  const verge = 192 * (layout.metre / BASE_METRE)
  return name === 'lane' ? layout.ground + foot * layerScale(name, layout) : layout.ground + verge + (foot - 192) * layout.far
}

/** Lớp đã trôi bao nhiêu px trong chu kỳ của nó khi xe đi được `metres`. */
export function loopOffset(layer: RoadLayer, layout: RoadLayout, metres: number): number {
  const scale = layer.density * layerScale(layer.name, layout)
  const wrapped = ((metres % layer.period) + layer.period) % layer.period
  return wrapped * scale
}

const SUNRISE = 365
const SUNSET = 1070

/** Chỗ của mặt trời theo phút trong ngày: `x` từ trái sang phải, `y` từ chân trời (0) lên đỉnh (1); `null` ban đêm. */
export function sunAt(minute: number): { readonly x: number; readonly y: number } | null {
  const day = (minute - SUNRISE) / (SUNSET - SUNRISE)
  if (day < 0 || day > 1) return null
  return { x: 0.06 + 0.9 * day, y: Math.sin(Math.PI * day) }
}
