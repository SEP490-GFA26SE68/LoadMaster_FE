import { UPRIGHT_ORIENTATIONS } from '@/domain/geometry'
import type { HandlingClass, OrientationCode } from '@/domain/models'
import { PACKAGING_KINDS, type PackagingKind } from '@/types/packaging-kind'

/**
 * Một kiện mang bề mặt nào và dấu nào, đổi thành bốn số của thuộc tính instance `packageSurface` cho shader (`cargo-surface-glsl.ts`).
 * Chỉ vẽ điều dữ liệu nói: bao bì chưa khai (hay mã lạ) là mặt trơn, loại hàng vắng là không có dấu.
 */

/** Dấu vẽ được, theo thứ tự ô trong ảnh dấu. Bốn dấu đầu là loại hàng; loại `STANDARD` không có dấu. */
export const CARGO_MARKS = ['FRAGILE', 'REFRIGERATED', 'HAZARDOUS', 'HIGH_VALUE', 'UPRIGHT'] as const
export type CargoMark = (typeof CARGO_MARKS)[number]

/** Bề mặt của kiện chưa khai bao bì: đứng sau sáu loại bao bì. */
export const PLAIN_SURFACE = PACKAGING_KINDS.length

export type MarkedCargo = {
  packaging?: PackagingKind
  handlingClass?: HandlingClass
  fragile: boolean
  keepUpright?: boolean
  orientation: OrientationCode
}

/** Mũi tên hướng lên chỉ đúng khi hướng đặt giữ chiều cao danh nghĩa thẳng đứng. */
export function standsUpright(orientation: OrientationCode) {
  return UPRIGHT_ORIENTATIONS.includes(orientation)
}

/** Các dấu của kiện từ trái sang phải: loại hàng, ly vỡ khi kiện dễ vỡ mà loại hàng nói điều khác, hướng lên. */
export function cargoMarks({ handlingClass, fragile, keepUpright, orientation }: MarkedCargo): readonly CargoMark[] {
  const own = CARGO_MARKS.find((mark) => mark === handlingClass)
  const marks: CargoMark[] = own ? [own] : []
  if (fragile && own !== 'FRAGILE') marks.push('FRAGILE')
  if (keepUpright && standsUpright(orientation)) marks.push('UPRIGHT')
  return marks
}

/** `[bề mặt, dấu thứ nhất, dấu thứ hai + 8 × dấu thứ ba, độ sáng của tấm nhãn]`; số của dấu là vị trí trong `CARGO_MARKS` cộng 1. */
export function cargoSurface(cargo: MarkedCargo): [number, number, number, number] {
  const kind = cargo.packaging ? PACKAGING_KINDS.indexOf(cargo.packaging) : -1
  const [first = 0, second = 0, third = 0] = cargoMarks(cargo).map((mark) => CARGO_MARKS.indexOf(mark) + 1)
  return [kind < 0 ? PLAIN_SURFACE : kind, first, second + third * 8, 1]
}

/** Bố cục tấm nhãn trên mặt bên, mét hoặc phần của cạnh tấm. Shader đọc đúng các số này. */
export const MARK_LAYOUT = {
  /** Cạnh tấm so với cạnh ngắn của mặt, trần, và cỡ nhỏ nhất còn đọc được. */
  fill: 0.28, max: 0.16, min: 0.04,
  /** Hình thoi hàng nguy hiểm không quá 10 cm: dưới cỡ nhãn vận chuyển thật, để không ai coi đó là nhãn pháp lý. */
  hazardMax: 0.1,
  margin: 0.2, gap: 0.12,
  /** Ba dấu thì thu lại và nhường chỗ của nhãn địa chỉ. */
  crowded: 0.9, labelWidth: 0.71, labelHeight: 0.5,
} as const

/** Cạnh một tấm dấu trên mặt bên `width` × `height` mét; 0 là mặt quá nhỏ, không vẽ. */
export function markSize(width: number, height: number, marks: number) {
  const size = Math.min(MARK_LAYOUT.max, MARK_LAYOUT.fill * Math.min(width, height)) * (marks > 2 ? MARK_LAYOUT.crowded : 1)
  return size < MARK_LAYOUT.min ? 0 : size
}

/** Phần mặt bên bị tấm trắng che. Màu điểm giao phải còn từ 80 %. */
export function whiteCoverage(width: number, height: number, marks: number, label: boolean) {
  const plates = marks + (label && marks < 3 ? MARK_LAYOUT.labelWidth * MARK_LAYOUT.labelHeight : 0)
  return (plates * markSize(width, height, marks) ** 2) / (width * height)
}

/** Lệch sáng tối đa giữa các kiện cùng điểm giao. */
export const TINT_RANGE = 0.04

/** Hệ số sáng riêng của một kiện, suy từ mã nên không đổi giữa các lần vẽ (băm FNV-1a). Nhân lên màu tuyến tính. */
export function cargoTint(id: string) {
  let hash = 0x811c9dc5
  for (let index = 0; index < id.length; index++) hash = Math.imul(hash ^ id.charCodeAt(index), 0x01000193) >>> 0
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d) >>> 0
  hash = (hash ^ (hash >>> 12)) >>> 0
  return 1 + TINT_RANGE * ((hash / 0xffffffff) * 2 - 1)
}
