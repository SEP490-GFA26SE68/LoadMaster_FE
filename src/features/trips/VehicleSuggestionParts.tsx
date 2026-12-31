import { TriangleAlert } from 'lucide-react'
import { Banner, type BannerTone } from '@/components/Banner'
import { VehicleName } from '@/components/VehicleName'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { RadioGroup, RadioGroupItem } from '@/components/ui/RadioGroup'
import { VehicleStatusBadge } from '@/features/fleet/VehicleStatusBadge'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { hasScheduleNotes } from './vehicle-schedule'
import { ScheduleNoteItems } from './VehicleScheduleNotes'
import { trialFill, type SuggestionCargo, type SuggestionReason, type SuggestionVerdict, type VehicleSuggestion, type VehicleSuggestions } from './vehicle-suggestion'

type Format = ReturnType<typeof useFormat>

/** Mã kiện không lọt xe liệt kê nguyên; nhiều hơn thì "… và N kiện khác". Máy chủ đếm theo kiện, không theo dòng kiện. */
const LISTED_PACKAGES = 3

/** Câu của một lý do loại xe. Thể tích, khối lượng, tải trục dùng chung câu với hộp Đổi xe (`trips.vehicleChange.reasons`). */
export function suggestionReasonText(reason: SuggestionReason, t: TFunction, format: Format): string {
  switch (reason.code) {
    case 'CARGO_TOO_LARGE': {
      const listed = format.list(reason.packageIds.slice(0, LISTED_PACKAGES))
      const packages = reason.count > LISTED_PACKAGES && reason.packageIds.length > 0
        ? t('vehicleSuggest.reasons.morePackages', { list: listed, more: format.integer(reason.count - Math.min(LISTED_PACKAGES, reason.packageIds.length)) })
        : listed
      return t('vehicleSuggest.reasons.CARGO_TOO_LARGE', { count: reason.count, packages })
    }
    case 'CARGO_VOLUME_EXCEEDED':
      return t('trips.vehicleChange.reasons.CARGO_VOLUME_EXCEEDED', { total: format.volumeM3(reason.totalCm3), cargo: format.volumeM3(reason.cargoCm3) })
    case 'CARGO_WEIGHT_EXCEEDED':
      return t('trips.vehicleChange.reasons.CARGO_WEIGHT_EXCEEDED', { total: format.weight(reason.totalKg), max: format.weight(reason.maxPayloadKg) })
    case 'AXLE_CAPACITY_EXCEEDED':
      return t('trips.vehicleChange.reasons.AXLE_CAPACITY_EXCEEDED', { total: format.weight(reason.totalKg), capacity: format.weight(reason.capacityKg) })
    case 'VEHICLE_BUSY':
      return reason.tripCode === null ? t('vehicleSuggest.reasons.VEHICLE_BUSY_OTHER') : t('vehicleSuggest.reasons.VEHICLE_BUSY', { tripCode: reason.tripCode })
    case 'VEHICLE_NOT_AT_WAREHOUSE':
      return t('vehicleSuggest.reasons.VEHICLE_NOT_AT_WAREHOUSE')
    case 'VEHICLE_UNAVAILABLE':
      return t(`vehicleSuggest.reasons.VEHICLE_UNAVAILABLE.${reason.status ?? 'other'}`)
    case 'PACKING_SHORT':
      return t('vehicleSuggest.reasons.PACKING_SHORT', { placed: format.integer(reason.placed), total: format.integer(reason.total) })
    case 'PACKING_CANNOT_FIT':
      return t('vehicleSuggest.reasons.PACKING_CANNOT_FIT')
    case 'UNKNOWN':
      return t('vehicleSuggest.reasons.unknown')
  }
}

/** Lý do của một xe không chọn được; xe bị loại mà mọi mã đều lạ (đã bỏ) vẫn có một câu, không để xe mờ mà không lý do. */
export function vehicleReasons(item: VehicleSuggestion, t: TFunction, format: Format): string[] {
  const reasons = item.reasons.map((reason) => suggestionReasonText(reason, t, format))
  if (reasons.length === 0 && !item.selectable) return [t('vehicleSuggest.reasons.unknown')]
  return reasons
}

const RESULT_TONE: Record<Exclude<VehicleSuggestion['result'], 'EXCLUDED'>, BadgeTone> = {
  RECOMMENDED: 'success',
  FITS: 'neutral',
  NOT_TRIED: 'neutral',
  SHORT: 'warning',
}

/** Nhãn kết quả xếp thử của một xe; xe bị loại không có nhãn (lý do nói thay). Số kiện nằm ở `TrialFillLine`, không nhắc lại ở nhãn. */
export function SuggestionResultTag({ item }: { item: VehicleSuggestion }) {
  const t = useT()
  if (item.result === 'EXCLUDED') return null
  return <Badge shape="tag" tone={RESULT_TONE[item.result]} data-suggestion-result={item.result}>{t(`vehicleSuggest.results.${item.result}`)}</Badge>
}

/** "Xếp 24/24 kiện · hàng chiếm 61,8% thể tích"; thiếu kiện hay thiếu số thì chỉ có số kiện, chưa xếp thử thì không có dòng (nhãn đã nói). */
function TrialFillLine({ item, cargo }: { item: VehicleSuggestion; cargo: SuggestionCargo }) {
  const t = useT()
  const format = useFormat()
  const fill = trialFill(item, cargo)
  if (fill === null) return null
  const counts = { placed: format.integer(fill.placed), total: format.integer(fill.total) }
  return (
    <p data-trial-fill="" className="text-small text-ink-2 tabular-nums">
      {fill.percent === null
        ? t('vehicleSuggest.vehicles.packed', counts)
        : t('vehicleSuggest.vehicles.packedFill', { ...counts, percent: format.percent(fill.percent) })}
    </p>
  )
}

const VERDICT_TONE: Record<SuggestionVerdict, BannerTone> = {
  RECOMMENDED: 'info',
  NOT_FOUND: 'warning',
  CANNOT_FIT: 'danger',
  NO_VEHICLE: 'danger',
  UNCHECKED: 'neutral',
}

/** Một dòng kết luận theo `verdict`: "chưa tìm ra" và "chắc chắn không vừa" nói rõ là hai chuyện khác nhau. */
export function SuggestionVerdictBanner({ verdict }: { verdict: SuggestionVerdict }) {
  const t = useT()
  return <Banner tone={VERDICT_TONE[verdict]} className="text-small">{t(`vehicleSuggest.verdict.${verdict}`)}</Banner>
}

/** Hàng mà các xe được so với: số kiện, khối lượng, thể tích — đúng số máy chủ trả. */
export function SuggestionCargoLine({ cargo }: { cargo: SuggestionCargo }) {
  const t = useT()
  const format = useFormat()
  return (
    <p className="text-small text-ink-2 tabular-nums">
      {t('vehicleSuggest.vehicles.cargo', { count: format.integer(cargo.count), weight: format.weight(cargo.totalKg), volume: format.volumeM3(cargo.totalCm3) })}
    </p>
  )
}

/**
 * Danh sách xe gợi ý thành nhóm radio, đúng thứ tự máy chủ trả. Xe không chọn được mờ kèm lý do bằng chữ ngay dưới tên (nối vào ô chọn bằng
 * `aria-describedby`). `blockCurrent`: hộp Đổi xe — xe đang dùng không chọn lại được, ghi "Xe đang dùng cho chuyến này".
 */
export function VehicleSuggestionRows({ suggestions, value, onChange, label, idPrefix, blockCurrent = false, describedBy }: {
  suggestions: VehicleSuggestions
  value: string
  onChange: (vehicleId: string) => void
  label: string
  idPrefix: string
  blockCurrent?: boolean
  describedBy?: string
}) {
  return (
    <RadioGroup aria-label={label} aria-describedby={describedBy} value={value} onValueChange={onChange} className="gap-2">
      {suggestions.vehicles.map((item) => (
        <SuggestionRow key={item.vehicle.id} id={`${idPrefix}-${item.vehicle.id}`} item={item} cargo={suggestions.cargo} blocked={blockCurrent && item.current} />
      ))}
    </RadioGroup>
  )
}

function SuggestionRow({ id, item, cargo, blocked }: { id: string; item: VehicleSuggestion; cargo: SuggestionCargo; blocked: boolean }) {
  const t = useT()
  const format = useFormat()
  const { vehicle } = item
  const selectable = item.selectable && !blocked
  const notes = [...(blocked ? [t('vehicleSuggest.currentNote')] : []), ...vehicleReasons(item, t, format)]
  const notesId = `${id}-notes`
  const hasNotes = notes.length > 0 || hasScheduleNotes(item.schedule)
  return (
    <div
      data-vehicle-suggestion={vehicle.id}
      data-selectable={selectable}
      className={cn('flex items-start gap-3 rounded-md border px-3.5 py-3', selectable ? 'border-border bg-bg' : 'border-border bg-surface')}
    >
      <RadioGroupItem id={id} value={vehicle.id} disabled={!selectable} className="mt-0.5" aria-describedby={hasNotes ? notesId : undefined} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <label htmlFor={id} className={cn('min-w-0 text-body font-semibold', selectable ? 'cursor-pointer text-ink-strong' : 'text-ink-2')}>
            <VehicleName name={vehicle.name} />
          </label>
          <span className="flex flex-wrap items-center gap-1.5">
            {item.current && !blocked ? <Badge shape="tag" tone="info">{t('vehicleSuggest.current')}</Badge> : null}
            <SuggestionResultTag item={item} />
            {item.status === null ? null : <VehicleStatusBadge status={item.status} />}
          </span>
        </div>
        <p className="text-small text-ink-3 tabular-nums">
          {t('vehicleSuggest.vehicles.spec', {
            dimensions: format.dimensions(vehicle.innerLengthCm, vehicle.innerWidthCm, vehicle.innerHeightCm),
            payload: format.weight(vehicle.maxPayloadKg),
          })}
        </p>
        <TrialFillLine item={item} cargo={cargo} />
        {hasNotes ? (
          <ul id={notesId} className="m-0 flex list-none flex-col gap-0.5 p-0 text-small text-ink-2">
            {notes.map((note) => <li key={note}>{note}</li>)}
            <ScheduleNoteItems schedule={item.schedule} />
          </ul>
        ) : null}
      </div>
    </div>
  )
}

/** Lý do máy chủ từ chối xe (`VEHICLE_CANNOT_CARRY_CARGO`): câu chung rồi từng lý do. */
export function CargoRefusal({ reasons }: { reasons: readonly SuggestionReason[] }) {
  const t = useT()
  const format = useFormat()
  return (
    <div role="alert" className="flex flex-col gap-1 text-small text-ink-2">
      <p className="flex items-center gap-1.5 font-semibold text-ink-strong">
        <TriangleAlert aria-hidden className="size-4 flex-none text-warning" strokeWidth={1.75} />
        {t('vehicleSuggest.refused')}
      </p>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0 pl-5.5">
        {reasons.map((reason) => {
          const text = suggestionReasonText(reason, t, format)
          return <li key={text}>{text}</li>
        })}
      </ul>
    </div>
  )
}
