import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, CardActions, CardBody, CardHeader, CardMeta, CardTitle } from '@/components/ui/Card'
import { useT } from '@/lib/i18n'
import { BackendTripStopItem } from './BackendTripStopItem'
import { RemoveAllRequirementsButton, RemoveRequirementButton } from './BackendTripWriteActions'
import type { TripStopApiResponse } from './trips-backend-api'

/** Thẻ "Danh sách điểm giao" của Chi tiết chuyến máy chủ: từng điểm kèm nút gỡ yêu cầu giao, và nút đưa yêu cầu giao vào chuyến Nháp. */
export function BackendTripStopsCard({ tripId, stops, canRemove, onAssign }: {
  tripId: string
  stops: readonly TripStopApiResponse[]
  canRemove: boolean
  /** Vắng khi chuyến không còn nhận yêu cầu giao. */
  onAssign?: () => void
}) {
  const t = useT()
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('trips.detail.deliveryStops')}</CardTitle>
        <CardMeta>{stops.length} {t('trips.detail.stopUnit')}</CardMeta>
        <CardActions className="flex-wrap">
          {canRemove && stops.some((stop) => stop.deliveryRequirementId != null) ? <RemoveAllRequirementsButton tripId={tripId} /> : null}
          {onAssign ? (
            <Button type="button" variant={stops.length > 0 ? 'secondary' : 'primary'} onClick={onAssign}>
              <Plus className="size-4" />
              {t('trips.assign.title')}
            </Button>
          ) : null}
        </CardActions>
      </CardHeader>
      <CardBody>
        {stops.length === 0 ? (
          <div className="py-6 text-center">
            <p className="m-0 font-medium">{t('trips.detail.noStops')}</p>
            <p className="m-0 mt-2 text-body text-text-2">{t('trips.detail.noStopsHint')}</p>
          </div>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {stops.map((stop) => (
              <BackendTripStopItem
                key={stop.id}
                stop={stop}
                action={canRemove && stop.deliveryRequirementId != null ? (
                  <RemoveRequirementButton tripId={tripId} requirementId={String(stop.deliveryRequirementId)} />
                ) : null}
              />
            ))}
          </ol>
        )}
      </CardBody>
    </Card>
  )
}
