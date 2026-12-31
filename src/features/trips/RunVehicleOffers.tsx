import { useQueryClient } from '@tanstack/react-query'
import { Truck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Banner } from '@/components/Banner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import type { LoadPlan, OptimizationJob } from '@/features/optimization/load-plans-backend-api'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { isBackendTripEditable } from './backend-trip-edit'
import { placedSummary } from './run-plan-cards'
import { useBackendTripDetailQuery } from './useTripsQuery'
import { useChangeTripVehicleMutation } from './useTripVehicleQuery'
import { useTripVehicleSuggestionsQuery } from './useVehicleSuggestionsQuery'
import type { VehicleSchedule } from './vehicle-schedule'
import { nextLargerVehicle } from './vehicle-suggestion'
import { cargoRefusalOf } from './vehicle-suggestions-api'
import { VehicleScheduleNotes } from './VehicleScheduleNotes'
import { CargoRefusal } from './VehicleSuggestionParts'

type Offer = { readonly vehicleId: string; readonly name: string; readonly schedule: VehicleSchedule }

/**
 * Đề nghị đổi xe ở màn So sánh của một lần chạy (Review 3 giai đoạn 5), chỉ khi phương án của lần chạy còn hiệu lực và chuyến còn Nháp / Đã
 * lập kế hoạch: (1) lần chạy (gói Toàn diện AI) tìm thấy xe nhỏ hơn cũng xếp đủ (`smallerVehicle` của job) → khối "Xe nhỏ hơn cũng xếp đủ";
 * (2) phương án đầy nhất còn thiếu kiện → khối đề nghị xe lớn hơn kế tiếp chọn được, đọc từ gợi ý xe của chuyến (G11). Nút phụ "Đổi sang xe
 * này" (quyền `trips.edit`) hỏi lại trước: đổi xe làm phương án hiện tại lỗi thời, phải chạy lại tối ưu. Xe đề nghị trùng lịch với chuyến khác thì cảnh báo ở cả khối đề nghị
 * và hộp hỏi lại, không chặn.
 */
export function RunVehicleOffers({ tripParam, plans, job }: { tripParam: string; plans: readonly LoadPlan[]; job: OptimizationJob | undefined }) {
  const t = useT()
  const format = useFormat()
  const stale = plans.some((plan) => plan.stale)
  // Mã số của chuyến lấy từ phương án (không đổi mã trên URL ở đây: lượt đổi mã dùng chung khoá với màn, lỗi của nó sẽ thành lỗi của màn)
  const tripId = stale ? '' : plans[0]?.tripId ?? ''
  const detail = useBackendTripDetailQuery(tripId)
  const trip = detail.data?.trip
  const editable = trip !== undefined && isBackendTripEditable(trip.status)
  const placed = placedSummary(plans)
  const smaller = job?.smallerVehicle ?? null
  const short = placed !== null && placed.max < placed.total
  const suggestions = useTripVehicleSuggestionsQuery(tripId, editable && smaller === null && short)
  if (!editable || trip === undefined || placed === null) return null

  if (smaller !== null && smaller.vehicleId !== String(trip.vehicleId)) {
    return (
      <OfferBlock tone="info" title={t('vehicleSuggest.offer.smallerTitle')} tripId={tripId} tripParam={tripParam} tripCode={trip.tripCode}
        offer={{ vehicleId: smaller.vehicleId, name: smaller.name, schedule: smaller.schedule }}>
        {t('vehicleSuggest.offer.smallerBody', { name: smaller.name, placed: format.integer(smaller.placed), total: format.integer(smaller.total) })}
      </OfferBlock>
    )
  }
  if (!short || smaller !== null) return null
  const counts = { placed: format.integer(placed.max), total: format.integer(placed.total) }
  if (suggestions.isPending) {
    return <p role="status" className="flex items-center gap-2 text-small text-ink-2"><Spinner />{t('vehicleSuggest.offer.largerLoading')}</p>
  }
  // Máy chủ chưa có gợi ý dạng mới, hay đọc lỗi: không đề nghị gì (không đoán xe)
  if (!suggestions.data) return null
  const larger = nextLargerVehicle(suggestions.data)
  return (
    <OfferBlock tone="warning" title={t('vehicleSuggest.offer.largerTitle')} tripId={tripId} tripParam={tripParam} tripCode={trip.tripCode}
      offer={larger ? { vehicleId: larger.vehicle.id, name: larger.vehicle.name, schedule: larger.schedule } : null}>
      {larger
        ? t('vehicleSuggest.offer.largerBody', {
          ...counts,
          name: larger.vehicle.name,
          dimensions: format.dimensions(larger.vehicle.innerLengthCm, larger.vehicle.innerWidthCm, larger.vehicle.innerHeightCm),
          payload: format.weight(larger.vehicle.maxPayloadKg),
        })
        : t('vehicleSuggest.offer.largerNone', counts)}
    </OfferBlock>
  )
}

function OfferBlock({ tone, title, tripId, tripParam, tripCode, offer, children }: {
  tone: 'info' | 'warning'
  title: string
  tripId: string
  tripParam: string
  tripCode: string
  offer: Offer | null
  children: string
}) {
  const t = useT()
  const role = useAuthSafe()?.user?.role
  const navigate = useNavigate()
  const client = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const change = useChangeTripVehicleMutation(tripId)
  const refusal = change.isError ? cargoRefusalOf(change.error) : null

  function handleConfirm() {
    if (!offer) return
    change.mutate(offer.vehicleId, {
      onSuccess: () => {
        // Phương án của lần chạy đọc theo mã trên URL: làm mới để thanh lỗi thời hiện ngay
        void client.invalidateQueries({ queryKey: ['trips', tripParam] })
        setConfirming(false)
        toast.success(t('vehicleSuggest.offer.done', { name: offer.name }), {
          action: { label: t('vehicleSuggest.offer.openSetup'), onClick: () => void navigate(`/chuyen/${encodeURIComponent(tripCode)}/toi-uu`) },
        })
      },
    })
  }

  return (
    <div data-vehicle-offer={offer?.vehicleId ?? ''}>
      <Banner
        tone={tone}
        action={offer && can(role, 'trips.edit') ? (
          <Button type="button" variant="secondary" size="sm" onClick={() => setConfirming(true)}
            aria-label={t('vehicleSuggest.offer.switchNamed', { name: offer.name })}>
            <Truck strokeWidth={1.5} />{t('vehicleSuggest.offer.switch')}
          </Button>
        ) : undefined}
      >
        <span className="block font-semibold">{title}</span>
        {children}
        <VehicleScheduleNotes schedule={offer?.schedule} className="mt-1" />
      </Banner>
      {offer ? (
        <ConfirmDialog
          open={confirming}
          onOpenChange={(open) => { if (!open) change.reset(); setConfirming(open) }}
          title={t('vehicleSuggest.offer.confirmTitle', { name: offer.name })}
          description={t('vehicleSuggest.offer.confirmDescription')}
          cancelLabel={t('vehicleSuggest.offer.keep')}
          confirmLabel={t('vehicleSuggest.offer.confirm')}
          pending={change.isPending}
          onConfirm={handleConfirm}
        >
          <VehicleScheduleNotes schedule={offer.schedule} className="px-7 pb-4" />
          {change.isError ? (
            <div className="px-7 pb-4">
              {refusal ? <CargoRefusal reasons={refusal} /> : <p role="alert" className="text-small text-danger">{dataErrorMessage(change.error, t)}</p>}
            </div>
          ) : null}
        </ConfirmDialog>
      ) : null}
    </div>
  )
}
