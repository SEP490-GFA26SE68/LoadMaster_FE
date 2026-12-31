import { HowComputed } from '@/components/HowComputed'
import { RESTRAINT_ASSUMPTIONS } from '@/domain/plan-metrics'
import { useFormat, useT } from '@/lib/i18n'

/** Thứ tự các giả định trên màn. */
const ASSUMPTIONS = ['shape', 'weight', 'stacking', 'vehicle', 'unloading', 'motion', 'order', 'oneVehicle', 'axle'] as const

/** "Giả định khi tính" của Thiết lập tối ưu bản máy chủ: những điều bộ tối ưu coi là đúng khi xếp thử, thu gọn tới khi điều phối viên mở. */
export function SetupAssumptions() {
  const t = useT()
  const format = useFormat()
  const params = {
    braking: format.decimal(RESTRAINT_ASSUMPTIONS.brakingG),
    cornering: format.decimal(RESTRAINT_ASSUMPTIONS.corneringG),
    friction: format.decimal(RESTRAINT_ASSUMPTIONS.friction),
  }
  const entries = ASSUMPTIONS.map((key) => ({
    key,
    label: t(`optimizationAssumptions.items.${key}.label`),
    text: key === 'motion' ? t('optimizationAssumptions.items.motion.text', params) : t(`optimizationAssumptions.items.${key}.text`),
  }))
  return <HowComputed entries={entries} toggleLabel={t('optimizationAssumptions.title')} className="mt-3" />
}
