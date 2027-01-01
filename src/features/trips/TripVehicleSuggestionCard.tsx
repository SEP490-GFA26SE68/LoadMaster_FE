import { CircleCheck, Truck } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardActions, CardBody, CardHeader, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { useTripLoadPlansQuery } from '@/features/optimization/useLoadPlansQuery'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { ChangeVehicleDialog } from './ChangeVehicleDialog'
import { useTripVehicleSuggestionsQuery } from './useVehicleSuggestionsQuery'
import { cargoSpaceCm3, type VehicleSuggestion, type VehicleSuggestions } from './vehicle-suggestion'
import { SuggestionCargoLine, SuggestionVerdictBanner, vehicleReasons } from './VehicleSuggestionParts'

/**
 * Thẻ "Gợi ý xe" của Chi tiết chuyến bản máy chủ, chuyến Nháp / Đã lập kế hoạch (Review 3 giai đoạn 5): xe đang dùng có phải xe nhỏ nhất
 * xếp đủ hàng hiện có của chuyến không (`GET /api/trips/{id}/vehicle-suggestions`); không thì nói xe gợi ý và có nút phụ "Đổi xe" mở hộp Đổi
 * xe. Xe đang dùng đã có phương án xếp đủ còn hiệu lực thì phương án đó thắng lượt xếp thử nhanh: thẻ không nói "chưa tìm ra" và chỉ mời đổi
 * sang xe nhỏ hơn. Gán, gỡ yêu cầu giao, đổi xe làm mới thẻ (khoá dưới `['trips', tripId]`). Máy chủ chưa có gợi ý dạng mới thì không có thẻ. Nơi gọi đã
 * xét quyền `trips.edit` và trạng thái.
 */
export function TripVehicleSuggestionCard({ tripId }: { tripId: string }) {
  const t = useT()
  const titleId = useId()
  const query = useTripVehicleSuggestionsQuery(tripId, true)
  const plans = useTripLoadPlansQuery(tripId).data?.plans ?? []
  const [changing, setChanging] = useState(false)
  const changeRef = useRef<HTMLButtonElement>(null)
  if (query.isSuccess && query.data === null) return null
  const suggestions = query.data ?? null
  const packed = suggestions !== null && currentIsPacked(suggestions, plans)
  const canChange = suggestions !== null && (packed ? smallerRecommended(suggestions) !== null : needsChange(suggestions))
  return (
    <Card role="region" aria-labelledby={titleId} data-vehicle-suggestion-card="">
      <CardHeader>
        <CardTitle as="h2" id={titleId}>{t('vehicleSuggest.card.title')}</CardTitle>
        {canChange ? (
          <CardActions>
            <Button ref={changeRef} type="button" variant="secondary" size="sm" onClick={() => setChanging(true)}>
              <Truck strokeWidth={1.5} />{t('vehicleSuggest.card.change')}
            </Button>
          </CardActions>
        ) : null}
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        <p className="text-small text-ink-3">{t('vehicleSuggest.card.description')}</p>
        {suggestions ? (
          <SuggestionSummary suggestions={suggestions} packed={packed} />
        ) : query.isError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-small text-danger">
            <span>{t('vehicleSuggest.card.loadError')} {dataErrorMessage(query.error, t)}</span>
            <Button type="button" variant="secondary" size="sm" onClick={() => void query.refetch()}>{t('vehicleSuggest.card.retry')}</Button>
          </div>
        ) : (
          <p role="status" className="flex items-center gap-2 text-small text-ink-2"><Spinner />{t('vehicleSuggest.card.loading')}</p>
        )}
      </CardBody>
      {canChange ? <ChangeVehicleDialog tripId={tripId} open={changing} onOpenChange={setChanging} returnFocusTo={changeRef} /> : null}
    </Card>
  )
}

/** Có xe khác chọn được mà xe đang dùng không phải xe nhỏ nhất xếp đủ. */
function needsChange(suggestions: VehicleSuggestions): boolean {
  const current = suggestions.vehicles.find((item) => item.current)
  if (current?.result === 'RECOMMENDED') return false
  return suggestions.vehicles.some((item) => item.selectable && !item.current)
}

/** Xe đang dùng đã có một phương án còn hiệu lực xếp đủ hàng của chuyến; phương án không ghi xe thì coi là của xe đang dùng. */
function currentIsPacked(suggestions: VehicleSuggestions, plans: readonly LoadPlan[]): boolean {
  const current = suggestions.vehicles.find((item) => item.current)
  if (!current) return false
  return plans.some((plan) => !plan.stale && plan.complete !== false && plan.unplaced.length === 0 && plan.placements.length > 0
    && (plan.vehicleId ?? current.vehicle.id) === current.vehicle.id)
}

/** Xe gợi ý khi nó nhỏ hơn xe đang dùng. */
function smallerRecommended(suggestions: VehicleSuggestions): VehicleSuggestion | null {
  const current = suggestions.vehicles.find((item) => item.current)
  const recommended = suggestions.vehicles.find((item) => item.vehicle.id === suggestions.recommendedVehicleId)
  if (!current || !recommended || recommended.current) return null
  return cargoSpaceCm3(recommended.vehicle) < cargoSpaceCm3(current.vehicle) ? recommended : null
}

function SuggestionSummary({ suggestions, packed }: { suggestions: VehicleSuggestions; packed: boolean }) {
  const t = useT()
  const current = suggestions.vehicles.find((item) => item.current)
  const recommended = suggestions.vehicles.find((item) => item.vehicle.id === suggestions.recommendedVehicleId)
  const smaller = packed ? smallerRecommended(suggestions) : null
  if (packed || current?.result === 'RECOMMENDED') {
    return (
      <>
        <p className="flex items-center gap-2 text-body font-semibold text-success">
          <CircleCheck aria-hidden className="size-4.5 flex-none" strokeWidth={2} />
          {t(current?.result === 'RECOMMENDED' ? 'vehicleSuggest.card.currentBest' : 'vehicleSuggest.card.currentPacked')}
        </p>
        <SuggestionCargoLine cargo={suggestions.cargo} />
        {smaller ? <RecommendedVehicleLine item={smaller} /> : null}
      </>
    )
  }
  return (
    <>
      <SuggestionVerdictBanner verdict={suggestions.verdict} />
      <SuggestionCargoLine cargo={suggestions.cargo} />
      {current ? <CurrentVehicleLine item={current} /> : null}
      {recommended && !recommended.current ? <RecommendedVehicleLine item={recommended} /> : null}
    </>
  )
}

function RecommendedVehicleLine({ item }: { item: VehicleSuggestion }) {
  const t = useT()
  return (
    <p className="text-body text-ink-strong" data-recommended-vehicle={item.vehicle.id}>
      {t('vehicleSuggest.card.recommended', { name: item.vehicle.name })}
    </p>
  )
}

/** Xe đang dùng so với hàng của chuyến: xếp đủ (lớn hơn cần), chưa xếp thử, xếp thiếu, hay bị loại kèm lý do. */
function CurrentVehicleLine({ item }: { item: VehicleSuggestion }) {
  const t = useT()
  const format = useFormat()
  if (item.result === 'EXCLUDED') {
    return (
      <div className="flex flex-col gap-0.5 text-small text-ink-2">
        <p className="font-semibold text-ink-strong">{t('vehicleSuggest.card.currentExcluded')}</p>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {vehicleReasons(item, t, format).map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
      </div>
    )
  }
  const text = item.result === 'FITS' ? t('vehicleSuggest.card.currentFits')
    : item.result === 'SHORT' && item.placed !== null && item.total !== null
      ? t('vehicleSuggest.card.currentShort', { placed: format.integer(item.placed), total: format.integer(item.total) })
      : item.result === 'NOT_TRIED' ? t('vehicleSuggest.card.currentNotTried') : null
  return text ? <p className="text-small text-ink-2">{text}</p> : null
}
