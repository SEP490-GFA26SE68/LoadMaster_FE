import { gt } from '@/domain/geometry'

/**
 * Kiện có chở được bằng xe nào của công ty không (form kiện của máy chủ) — hàm thuần, chỉ để cảnh báo, không chặn lưu. Hai điều kiện cần:
 * khối lượng không quá tải trọng của mọi xe, và có ít nhất một hướng đặt được phép mà kiện nằm gọn trong lòng thùng của một xe. Không xét
 * cửa, vật cản hay hàng khác trên xe.
 */

export type FleetBox = {
  readonly name: string
  readonly lengthCm: number
  readonly widthCm: number
  readonly heightCm: number
  readonly payloadKg: number
}

export type FleetFitWarning =
  | { readonly code: 'TOO_HEAVY'; readonly weightKg: number; readonly vehicle: FleetBox }
  | { readonly code: 'TOO_LARGE'; readonly lengthCm: number; readonly widthCm: number; readonly heightCm: number; readonly vehicle: FleetBox }

export type FleetFitPackage = {
  readonly lengthCm: number | undefined
  readonly widthCm: number | undefined
  readonly heightCm: number | undefined
  readonly weightKg: number | undefined
  readonly orientation: string
  readonly uprightOnly: boolean
}

/** Mã hướng của ô Hướng đặt (0–5, cùng thứ tự tên): kích thước theo X, Y, Z từ dài (l), rộng (w), cao (h). */
const ROTATIONS: readonly ((l: number, w: number, h: number) => readonly [number, number, number])[] = [
  (l, w, h) => [l, w, h],
  (l, w, h) => [l, h, w],
  (l, w, h) => [w, l, h],
  (l, w, h) => [w, h, l],
  (l, w, h) => [h, l, w],
  (l, w, h) => [h, w, l],
]
const NAMES = ['LWH', 'LHW', 'WLH', 'WHL', 'HLW', 'HWL']
const UPRIGHT = [0, 2]

/** Các hướng được phép: ô Hướng đặt (mã hay tên; trống hay đọc không được là cả sáu), giữ thẳng đứng thì chỉ hai hướng đứng. */
export function allowedRotations(orientation: string, uprightOnly: boolean): number[] {
  const tokens = orientation.split(',').map((token) => token.trim().toUpperCase()).filter((token) => token !== '')
  const ids = tokens.map((token) => (/^[0-5]$/.test(token) ? Number(token) : NAMES.indexOf(token)))
  const listed = ids.length > 0 && ids.every((id) => id >= 0) ? [...new Set(ids)] : [0, 1, 2, 3, 4, 5]
  if (!uprightOnly) return listed
  const upright = listed.filter((id) => UPRIGHT.includes(id))
  return upright.length > 0 ? upright : UPRIGHT
}

const positive = (value: number | undefined): value is number => value !== undefined && Number.isFinite(value) && value > 0
const volume = (box: FleetBox) => box.lengthCm * box.widthCm * box.heightCm

/** Cảnh báo theo đội xe; đội xe rỗng hay thiếu số của kiện thì không cảnh báo điều đó. */
export function fleetFitWarnings(pkg: FleetFitPackage, fleet: readonly FleetBox[]): FleetFitWarning[] {
  if (fleet.length === 0) return []
  const warnings: FleetFitWarning[] = []
  const { lengthCm, widthCm, heightCm, weightKg } = pkg
  if (positive(weightKg) && fleet.every((box) => gt(weightKg, box.payloadKg))) {
    const heaviest = fleet.reduce((best, box) => (box.payloadKg > best.payloadKg ? box : best))
    warnings.push({ code: 'TOO_HEAVY', weightKg, vehicle: heaviest })
  }
  if (positive(lengthCm) && positive(widthCm) && positive(heightCm)) {
    const rotations = allowedRotations(pkg.orientation, pkg.uprightOnly).map((id) => ROTATIONS[id]!(lengthCm, widthCm, heightCm))
    const fits = fleet.some((box) => rotations.some(([x, y, z]) => !gt(x, box.lengthCm) && !gt(y, box.widthCm) && !gt(z, box.heightCm)))
    if (!fits) {
      const largest = fleet.reduce((best, box) => (volume(box) > volume(best) ? box : best))
      warnings.push({ code: 'TOO_LARGE', lengthCm, widthCm, heightCm, vehicle: largest })
    }
  }
  return warnings
}
