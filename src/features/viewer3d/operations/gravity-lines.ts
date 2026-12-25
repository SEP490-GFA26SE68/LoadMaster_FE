import type { VehicleConfig } from '@/domain/models'
import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import type { cargoCenterOfMass } from './operations-model'

/** Ba số của G theo chữ: cách vách trước (X), lệch ngang so với giữa thùng (|Y − W/2|), cao trên sàn (Z). `null` khi xe không còn hàng. */
export function gravityLines(
  mass: ReturnType<typeof cargoCenterOfMass>, vehicle: Pick<VehicleConfig, 'innerWidthCm'>, t: TFunction, format: Pick<Formatter, 'length'>,
): readonly string[] | null {
  if (!mass) return null
  return [
    t('plannerPhysics.gravity.fromFront', { value: format.length(mass.position.x) }),
    t('plannerPhysics.gravity.lateral', { value: format.length(Math.abs(mass.position.y - vehicle.innerWidthCm / 2)) }),
    t('plannerPhysics.gravity.height', { value: format.length(mass.position.z) }),
  ]
}
