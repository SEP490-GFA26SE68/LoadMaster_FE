import { Gauge } from 'lucide-react'
import type { ReactNode } from 'react'

import { Banner } from '@/components/Banner'
import { Card } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'

import type { CapacityCheck } from './capacity-check'
import { capacityAmount, capacityIssueText } from './capacity-text'

type Unit = 'm3' | 'kg' | 'm2'
const VALUE_KEY = { m3: 'capacityCheck.volumeValue', kg: 'capacityCheck.weightValue', m2: 'capacityCheck.floorValue' } as const

/**
 * Thẻ "Sức chở" của Thiết lập tối ưu (máy chủ): tổng hàng và sàn của kiện không chồng được so với xe của chuyến, đúng số máy chủ trả (không
 * MOCK RESULT; số nào vắng thì bỏ dòng đó). Hàng vượt xe thì banner cảnh báo: vẫn chạy được, phương án sẽ thiếu kiện và chưa duyệt được.
 */
export function CapacityCard({ check }: { check: CapacityCheck }) {
  const t = useT()
  return (
    <Card data-capacity-card className="flex flex-col gap-3 px-7 py-4.5 max-sm:px-4">
      <div className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 font-display text-h3 font-[650] text-ink-strong">
          <Gauge className="size-4 text-primary" strokeWidth={1.5} aria-hidden />{t('capacityCheck.title')}
        </h2>
        <p className="text-small text-ink-2">
          {check.vehicleName ? t('capacityCheck.description', { vehicle: check.vehicleName }) : t('capacityCheck.descriptionNoVehicle')}
        </p>
      </div>
      <CapacityRows check={check} />
      {check.issues.length > 0 ? (
        <Banner tone="warning">
          <div className="flex flex-col gap-2">
            <p className="font-medium">{t('capacityCheck.warning')}</p>
            <CapacityIssueList check={check} />
            <CapacityFixes />
          </div>
        </Banner>
      ) : null}
    </Card>
  )
}

function CapacityRows({ check }: { check: CapacityCheck }) {
  const t = useT()
  const rows: { key: string; label: string; values: ReactNode[] }[] = []
  if (check.cargoCount !== null) rows.push({
    key: 'cargo',
    label: t('capacityCheck.rows.cargo', { count: check.cargoCount }),
    values: [measure('volume', check.cargoVolumeM3, check.vehicleVolumeM3, 'm3'), measure('weight', check.cargoWeightKg, check.vehiclePayloadKg, 'kg')],
  })
  if (check.nonStackableCount !== null && check.nonStackableCount > 0) rows.push({
    key: 'nonStackable',
    label: t('capacityCheck.rows.nonStackable', { count: check.nonStackableCount }),
    values: [measure('floor', check.nonStackableFootprintM2, check.floorAreaM2, 'm2')],
  })
  if (rows.length === 0) return null
  return (
    <dl className="m-0 grid gap-3 sm:grid-cols-3">
      {rows.map((row) => (
        <div key={row.key} data-capacity-row={row.key} className="flex flex-col gap-1">
          <dt className="text-small font-medium text-ink-2">{row.label}</dt>
          {row.values}
        </div>
      ))}
    </dl>
  )
}

/** Một dòng "75,7 / 25,7 m³" kèm chữ "Vượt" khi hàng lớn hơn xe; thiếu một trong hai số thì không có dòng. */
function measure(kind: 'volume' | 'weight' | 'floor', cargo: number | null, vehicle: number | null, unit: Unit) {
  if (cargo === null || vehicle === null) return null
  return <Measure key={kind} kind={kind} cargo={cargo} vehicle={vehicle} unit={unit} />
}

function Measure({ kind, cargo, vehicle, unit }: {
  kind: 'volume' | 'weight' | 'floor'
  cargo: number
  vehicle: number
  unit: Unit
}) {
  const t = useT()
  const format = useFormat()
  return (
    <dd data-capacity-measure={kind} className="m-0 flex flex-col text-body">
      <span>
        <span className="text-ink-3">{t(`capacityCheck.${kind}`)}: </span>
        <span className="font-mono tabular-nums text-ink-1">
          {t(VALUE_KEY[unit], { cargo: capacityAmount(cargo, unit, format), vehicle: capacityAmount(vehicle, unit, format) })}
        </span>
        {cargo > vehicle ? <span className="ml-2 font-medium text-warning">{t('capacityCheck.over')}</span> : null}
      </span>
    </dd>
  )
}

export function CapacityIssueList({ check }: { check: CapacityCheck }) {
  const t = useT()
  const format = useFormat()
  return (
    <ul data-capacity-issues className="m-0 flex list-disc flex-col gap-1 pl-5">
      {check.issues.map((code) => <li key={code} data-capacity-issue={code}>{capacityIssueText(code, check, t, format)}</li>)}
    </ul>
  )
}

export function CapacityFixes() {
  const t = useT()
  return (
    <div className="flex flex-col gap-1">
      <p className="text-small font-medium">{t('capacityCheck.fixHeading')}</p>
      <ul data-capacity-fixes className="m-0 flex list-disc flex-col gap-1 pl-5">
        <li>{t('capacityCheck.fixes.split')}</li>
        <li>{t('capacityCheck.fixes.stack')}</li>
      </ul>
    </div>
  )
}
