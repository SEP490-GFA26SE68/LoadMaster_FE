import { ProgressBar } from '@/components/ui/ProgressBar'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { capacityAmount } from './capacity-text'

type Unit = 'm3' | 'kg' | 'm2'
type Kind = 'volume' | 'weight' | 'floor'
const VALUE_KEY = { m3: 'capacityCheck.volumeValue', kg: 'capacityCheck.weightValue', m2: 'capacityCheck.floorValue' } as const

/**
 * Một thước đo "Thể tích 40%" kèm "10 / 25 m³" của phần "Sức chở"; hàng lớn hơn xe thì tô hổ phách và có chữ "Vượt". Thiếu một
 * trong hai số thì không có.
 */
export function CapacityMeasure({ kind, cargo, vehicle, unit }: {
  kind: Kind
  cargo: number | null
  vehicle: number | null
  unit: Unit
}) {
  const t = useT()
  const format = useFormat()
  if (cargo === null || vehicle === null || vehicle <= 0) return null
  const over = cargo > vehicle
  const percent = (cargo / vehicle) * 100
  return (
    <div data-capacity-measure={kind} className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-small text-ink-2">{t(`capacityCheck.${kind}`)}</span>
        <span className={cn('font-display text-body-lg leading-5 font-bold tabular-nums', over ? 'text-warning' : 'text-ink-strong')}>{format.integer(Math.round(percent))}%</span>
      </div>
      <ProgressBar name={t(`capacityCheck.${kind}`)} value={percent} tone={over ? 'warning' : 'primary'} grow />
      <p className="flex justify-between gap-3 text-fine text-ink-3 tabular-nums">
        <span>{t(VALUE_KEY[unit], { cargo: capacityAmount(cargo, unit, format), vehicle: capacityAmount(vehicle, unit, format) })}</span>
        {over ? <span className="font-medium text-warning">{t('capacityCheck.over')}</span> : null}
      </p>
    </div>
  )
}
