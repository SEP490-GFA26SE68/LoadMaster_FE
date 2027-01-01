import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'

import type { CapacityCheck, CapacityIssueCode } from './capacity-check'

type Pair = { readonly cargo: number | null; readonly vehicle: number | null }
type Unit = 'm3' | 'kg' | 'm2'

/** Hai số của mỗi mã: phần hàng bị so và sức chở của xe. */
function pairOf(code: CapacityIssueCode, check: CapacityCheck): Pair & { readonly unit: Unit } {
  switch (code) {
    case 'CARGO_VOLUME_EXCEEDS': return { cargo: check.cargoVolumeM3, vehicle: check.vehicleVolumeM3, unit: 'm3' }
    case 'CARGO_WEIGHT_EXCEEDS': return { cargo: check.cargoWeightKg, vehicle: check.vehiclePayloadKg, unit: 'kg' }
    case 'NON_STACKABLE_FLOOR_EXCEEDS': return { cargo: check.nonStackableFootprintM2, vehicle: check.floorAreaM2, unit: 'm2' }
  }
}

/** Thước đo của thẻ "Sức chở" có vẽ hai số của mã: đủ số, xe có sức chở và hàng của thước đo đó có mặt trong thẻ. */
export function hasMeasure(code: CapacityIssueCode, check: CapacityCheck): boolean {
  const { cargo, vehicle } = pairOf(code, check)
  const listed = code === 'NON_STACKABLE_FLOOR_EXCEEDS' ? (check.nonStackableCount ?? 0) > 0 : check.cargoCount !== null
  return listed && cargo !== null && vehicle !== null && vehicle > 0
}

/** Số theo ngôn ngữ: m³, m² một chữ số thập phân (đơn vị nằm trong câu), kg kèm đơn vị. */
export const capacityAmount = (value: number, unit: Unit, format: Formatter) => (unit === 'kg' ? format.weight(value) : format.decimal(value))

/** Câu của một mã issue kèm hai số; máy chủ không gửi đủ số thì câu không số. */
export function capacityIssueText(code: CapacityIssueCode, check: CapacityCheck, t: TFunction, format: Formatter): string {
  const { cargo, vehicle, unit } = pairOf(code, check)
  if (cargo === null || vehicle === null) return t(`capacityCheck.issuesPlain.${code}`)
  return t(`capacityCheck.issues.${code}`, { cargo: capacityAmount(cargo, unit, format), vehicle: capacityAmount(vehicle, unit, format) })
}
