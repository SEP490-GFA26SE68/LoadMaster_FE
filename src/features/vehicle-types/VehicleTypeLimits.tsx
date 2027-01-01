import { DEFAULT_MAX_COG_OFFSET_RATIO } from '@/domain/models'
import { useFormat, useT } from '@/lib/i18n'
import { ratioToPercent } from './vehicle-type-form'

/** Ô "Giới hạn" của bảng loại xe (cả hai nguồn): hai nhóm trục mỗi số một nhãn, độ lệch trọng tâm chỉ hiện khi khác mặc định. */
export function VehicleTypeLimits({ frontAxleLimitKg, rearAxleLimitKg, maxCogOffsetRatio }: {
  frontAxleLimitKg?: number
  rearAxleLimitKg?: number
  maxCogOffsetRatio: number
}) {
  const t = useT()
  return (
    <span className="grid w-fit grid-cols-[auto_auto] gap-x-3 text-caption">
      <span className="text-ink-3">{t('vehicleTypes.limits.front')}</span>
      <AxleLimit kilograms={frontAxleLimitKg} />
      <span className="text-ink-3">{t('vehicleTypes.limits.rear')}</span>
      <AxleLimit kilograms={rearAxleLimitKg} />
      {maxCogOffsetRatio === DEFAULT_MAX_COG_OFFSET_RATIO ? null : <CogOffset ratio={maxCogOffsetRatio} />}
    </span>
  )
}

function AxleLimit({ kilograms }: { kilograms: number | undefined }) {
  const t = useT()
  const format = useFormat()
  return kilograms === undefined
    ? <span className="text-right text-ink-3">{t('vehicleTypes.limits.noAxleLimit')}</span>
    : <span className="text-right font-mono text-ink-1 tabular-nums">{format.weight(kilograms)}</span>
}

function CogOffset({ ratio }: { ratio: number }) {
  const t = useT()
  const format = useFormat()
  return (
    <span className="col-span-2 whitespace-normal text-ink-3">
      {t('vehicleTypes.limits.cogOffset', { percent: format.percent(ratioToPercent(ratio)) })}
    </span>
  )
}
