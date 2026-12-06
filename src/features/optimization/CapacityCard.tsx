import { Gauge } from 'lucide-react'
import type { ReactNode } from 'react'

import { Banner } from '@/components/Banner'
import { Card } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'

import { issuesOf, type CapacityCheck, type CapacityIssueCode } from './capacity-check'
import { capacityAmount, capacityIssueText } from './capacity-text'

type Unit = 'm3' | 'kg' | 'm2'
const VALUE_KEY = { m3: 'capacityCheck.volumeValue', kg: 'capacityCheck.weightValue', m2: 'capacityCheck.floorValue' } as const

/**
 * Thẻ "Sức chở" của Thiết lập tối ưu (máy chủ): tổng hàng, phần "Bắt buộc xếp" và sàn của kiện không chồng được so với xe của chuyến, đúng
 * số máy chủ trả (không MOCK RESULT; số nào vắng thì bỏ dòng đó). Issue chặn: lý do (`reasonId`, nút chạy trỏ tới bằng `aria-describedby`)
 * kèm cách sửa. Issue cảnh báo: banner nói vẫn chạy được, ra phương án một phần.
 */
export function CapacityCard({ check, reasonId }: { check: CapacityCheck; reasonId: string }) {
  const t = useT()
  const blocking = issuesOf(check, 'BLOCKING')
  const warnings = issuesOf(check, 'WARNING')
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
      {blocking.length > 0 ? (
        <Banner tone="danger">
          <div className="flex flex-col gap-2">
            <p id={reasonId} className="font-medium">{t('capacityCheck.blocked')}</p>
            <CapacityIssueList check={check} codes={blocking} />
            <CapacityFixes />
          </div>
        </Banner>
      ) : null}
      {blocking.length === 0 && warnings.length > 0 ? (
        <Banner tone="warning">
          <div className="flex flex-col gap-2">
            <p className="font-medium">{t('capacityCheck.warning')}</p>
            <CapacityIssueList check={check} codes={warnings} />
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
  if (check.mustLoadCount !== null && check.mustLoadCount > 0) rows.push({
    key: 'mustLoad',
    label: t('capacityCheck.rows.mustLoad', { count: check.mustLoadCount }),
    values: [measure('volume', check.mustLoadVolumeM3, check.vehicleVolumeM3, 'm3'), measure('weight', check.mustLoadWeightKg, check.vehiclePayloadKg, 'kg')],
  })
  if (check.nonStackableCount !== null && check.nonStackableCount > 0) rows.push({
    key: 'nonStackable',
    label: t('capacityCheck.rows.nonStackable', { count: check.nonStackableCount }),
    values: [measure('floor', check.nonStackableFootprintM2, check.floorAreaM2, 'm2', check.mustLoadNonStackableFootprintM2)],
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
function measure(kind: 'volume' | 'weight' | 'floor', cargo: number | null, vehicle: number | null, unit: Unit, mustLoadArea: number | null = null) {
  if (cargo === null || vehicle === null) return null
  return <Measure key={kind} kind={kind} cargo={cargo} vehicle={vehicle} unit={unit} mustLoadArea={mustLoadArea} />
}

function Measure({ kind, cargo, vehicle, unit, mustLoadArea }: {
  kind: 'volume' | 'weight' | 'floor'
  cargo: number
  vehicle: number
  unit: Unit
  mustLoadArea: number | null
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
      {mustLoadArea !== null && mustLoadArea > 0 ? (
        <span className="text-small text-ink-2">{t('capacityCheck.mustLoadFloor', { area: format.decimal(mustLoadArea) })}</span>
      ) : null}
    </dd>
  )
}

export function CapacityIssueList({ check, codes }: { check: CapacityCheck; codes: readonly CapacityIssueCode[] }) {
  const t = useT()
  const format = useFormat()
  return (
    <ul data-capacity-issues className="m-0 flex list-disc flex-col gap-1 pl-5">
      {codes.map((code) => <li key={code} data-capacity-issue={code}>{capacityIssueText(code, check, t, format)}</li>)}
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
        <li>{t('capacityCheck.fixes.mustLoad')}</li>
        <li>{t('capacityCheck.fixes.stack')}</li>
      </ul>
    </div>
  )
}
