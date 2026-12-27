import type { ReactNode } from 'react'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Banner } from '@/components/Banner'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

import type { CapacityCheck } from './capacity-check'
import { capacityAmount, capacityIssueText, hasFigures } from './capacity-text'

type Unit = 'm3' | 'kg' | 'm2'
type Kind = 'volume' | 'weight' | 'floor'
const VALUE_KEY = { m3: 'capacityCheck.volumeValue', kg: 'capacityCheck.weightValue', m2: 'capacityCheck.floorValue' } as const

/**
 * Phần "Sức chở" của thẻ tóm tắt ở Thiết lập tối ưu (máy chủ): thể tích, khối lượng và sàn của kiện không chồng được so với xe của chuyến,
 * mỗi số một thước đo — đúng số máy chủ trả (không MOCK RESULT; số nào vắng thì bỏ dòng đó).
 */
export function CapacityCard({ check }: { check: CapacityCheck }) {
  const t = useT()
  return (
    <section data-capacity-card className="flex flex-col gap-4">
      <h2 className="font-display text-h3 leading-5.5 font-[650] text-ink-strong font-stretch-106%">{t('capacityCheck.title')}</h2>
      {check.cargoCount === null ? null : (
        <Row name="cargo">
          <Measure kind="volume" cargo={check.cargoVolumeM3} vehicle={check.vehicleVolumeM3} unit="m3" />
          <Measure kind="weight" cargo={check.cargoWeightKg} vehicle={check.vehiclePayloadKg} unit="kg" />
        </Row>
      )}
      {check.nonStackableCount === null || check.nonStackableCount === 0 ? null : (
        <Row name="nonStackable" label={t('capacityCheck.rows.nonStackable', { count: check.nonStackableCount })}>
          <Measure kind="floor" cargo={check.nonStackableFootprintM2} vehicle={check.floorAreaM2} unit="m2" />
        </Row>
      )}
    </section>
  )
}

/** Hàng vượt xe: vẫn chạy được, phương án sẽ thiếu kiện và chưa duyệt được; kèm cách sửa. Nằm dưới nút chạy để nút không bị đẩy xuống. */
export function CapacityWarning({ check }: { check: CapacityCheck }) {
  const t = useT()
  if (check.issues.length === 0) return null
  // Vượt chỗ nào thước đo đã nói; chỉ mã không đủ số (không có thước đo) mới cần câu riêng
  const untold = check.issues.filter((code) => !hasFigures(code, check))
  return (
    <Banner tone="warning">
      <div className="flex flex-col gap-2">
        <p className="font-medium">{t('capacityCheck.warning')}</p>
        {untold.length > 0 ? <CapacityIssueList check={{ ...check, issues: untold }} /> : null}
        <CapacityFixes />
      </div>
    </Banner>
  )
}

/** Hàng `cargo` là cả chuyến (số kiện và tên xe đã ở phần "Hàng và xe") nên không có nhãn. */
function Row({ name, label, children }: { name: string; label?: string; children: ReactNode }) {
  return (
    <div data-capacity-row={name} className="flex flex-col gap-4">
      {label ? <p className="text-small font-medium text-ink-2">{label}</p> : null}
      {children}
    </div>
  )
}

/** Một thước đo "Thể tích 40%" kèm "10 / 25 m³"; hàng lớn hơn xe thì tô hổ phách và có chữ "Vượt". Thiếu một trong hai số thì không có. */
function Measure({ kind, cargo, vehicle, unit }: { kind: Kind; cargo: number | null; vehicle: number | null; unit: Unit }) {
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
      <ProgressBar name={t(`capacityCheck.${kind}`)} value={percent} tone={over ? 'warning' : 'primary'} />
      <p className="flex justify-between gap-3 text-fine text-ink-3 tabular-nums">
        <span>{t(VALUE_KEY[unit], { cargo: capacityAmount(cargo, unit, format), vehicle: capacityAmount(vehicle, unit, format) })}</span>
        {over ? <span className="font-medium text-warning">{t('capacityCheck.over')}</span> : null}
      </p>
    </div>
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
