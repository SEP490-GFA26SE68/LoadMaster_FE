import { Plus } from 'lucide-react'
import { RouteMap } from '@/components/map'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import { useFormat, useT } from '@/lib/i18n'
import { RemoveAllRequirementsButton, RemoveRequirementButton } from './BackendTripWriteActions'
import { routeCompareDepot } from './route-compare-map'
import { serverRoutePath } from './server-route-path'
import { serverStopEtas } from './server-stop-rows'
import { ServerStopList } from './ServerStopList'
import { ServerStopOrderPanel } from './ServerStopOrderPanel'
import { arrangedRows } from './stop-order-draft'
import { StopOrderClosing } from './StopOrderClosing'
import type { StopItem } from './trip-summary'
import type { BackendActiveRoutePlan, BackendTripDetail } from './trips-backend-api'
import type { ServerRouteOptimizer } from './useServerRouteOptimizer'
import type { StopOrder } from './useStopOrder'

/**
 * Thẻ sơ đồ tuyến của chuyến trên máy chủ: khối ba cách chọn thứ tự (như kho mẫu), dưới là danh sách điểm giao đứng cạnh bản đồ. Mỗi điểm
 * chỉ hiện ở đây — sắp thứ tự, gỡ yêu cầu giao, thêm yêu cầu giao cũng ở đây. Xe đã rời kho hoặc chuyến đã huỷ thì chỉ còn danh sách và
 * bản đồ, kèm lời báo nếu chuyện đó xảy ra ngay sau khi bấm chốt. Giờ đến, mức hạn, quãng đường chỉ có khi thứ tự **đang lưu** đã chốt:
 * đang sắp dở thì các số cũ không còn đúng với thứ tự trên màn nên ẩn, bản đồ nối thẳng theo thứ tự đang sắp.
 */
export function BackendTripRouteCard({ detail: { trip, stops }, rows, order, routePlan, routePlanFailed = false, optimizer, canEdit, canRemove, onAssign }: {
  detail: Pick<BackendTripDetail, 'trip' | 'stops'>
  /** Các điểm của `detail.stops` thành dòng của sơ đồ, theo thứ tự đang lưu. */
  rows: readonly StopItem[]
  order: StopOrder
  /** `null` khi thứ tự đang lưu chưa có tuyến; `undefined` khi đang đọc hoặc đọc lỗi. */
  routePlan: BackendActiveRoutePlan | null | undefined
  /** Đọc tuyến đã lưu thất bại (khác "chưa có tuyến"): màn nói ra, bản đồ nối thẳng. */
  routePlanFailed?: boolean
  optimizer: ServerRouteOptimizer
  canEdit: boolean
  /** Gỡ được yêu cầu giao khỏi chuyến. */
  canRemove: boolean
  /** Vắng khi chuyến không còn nhận yêu cầu giao. */
  onAssign?: () => void
}) {
  const t = useT()
  const format = useFormat()
  const planning = trip.status === 'DRAFT' || trip.status === 'PLANNED'
  const beforeDeparture = planning || trip.status === 'LOADING'
  const confirmed = trip.status !== 'DRAFT'
  const shown = order.changed ? arrangedRows(rows, order.ids) : rows
  const etas = confirmed && !order.changed ? serverStopEtas(stops) : undefined
  const late = beforeDeparture ? [...(etas?.values() ?? [])].filter(({ deadlineStatus }) => deadlineStatus === 'MISSED').length : 0
  const departure = isoFromBackendOrNull(trip.departureTime)
  const depot = routeCompareDepot(trip)
  const mapStops = shown.flatMap(({ id, number, name, lat, lng }) => (lat === undefined || lng === undefined ? [] : [{ id, number, name, lat, lng }]))
  const tripId = String(trip.id)
  const canRemoveAll = canRemove && stops.some((stop) => stop.deliveryRequirementId != null)

  return (
    <Card>
      <section aria-label={t('trips.route.title')}>
        {beforeDeparture ? (
          <ServerStopOrderPanel confirmed={confirmed} routePlan={routePlan} stops={rows} depotMissing={!depot} late={late} order={order} optimizer={optimizer} canEdit={canEdit} />
        ) : (
          <>
            <CardHeader><CardTitle as="h2">{t('trips.route.title')}</CardTitle></CardHeader>
            <StopOrderClosing order={order} />
          </>
        )}
        {stops.length === 0 ? (
          <div className="px-4.5 py-8 text-center">
            <p className="m-0 font-medium">{t('trips.detail.noStops')}</p>
            <p className="m-0 mt-2 text-body text-text-2">{t('trips.detail.noStopsHint')}</p>
          </div>
        ) : (
          <div className="grid gap-x-5 gap-y-4 px-4.5 pt-3 pb-4.5 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col">
              <ServerStopList
                stops={shown}
                server={stops}
                etas={etas}
                departureDay={departure === null ? undefined : format.dayMonth(departure)}
                departureTime={beforeDeparture && departure !== null ? format.time(departure) : undefined}
                depotName={trip.originName}
                flagMissingCoordinates={planning}
                underway={!beforeDeparture}
                cancelled={trip.status === 'CANCELLED'}
                readOnly={!canEdit}
                onReorder={canEdit ? order.arrange : undefined}
                onMove={canEdit ? order.move : undefined}
                actionOf={(stop) => (canRemove && stop.deliveryRequirementId != null
                  ? <RemoveRequirementButton tripId={tripId} requirementId={String(stop.deliveryRequirementId)} />
                  : null)}
              />
              {onAssign || canRemoveAll ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {onAssign ? <Button type="button" variant="secondary" size="sm" onClick={onAssign}><Plus className="size-4" aria-hidden />{t('trips.assign.title')}</Button> : null}
                  {canRemoveAll ? <RemoveAllRequirementsButton tripId={tripId} /> : null}
                </div>
              ) : null}
            </div>
            <div className="flex min-w-0 flex-col gap-2 lg:max-h-[36rem]">
              {routePlanFailed ? <p role="alert" className="text-small text-danger">{t('backendTripRoute.routePlanFailed')}</p> : null}
              {depot ? (
                <RouteMap
                  label={t('trips.routePlan.map', { id: trip.tripCode })}
                  className="h-80 lg:h-auto lg:min-h-80 lg:flex-1"
                  depot={depot}
                  stops={mapStops}
                  path={order.changed || !confirmed ? undefined : serverRoutePath(routePlan?.legs)}
                />
              ) : <p className="text-small text-ink-3">{t('backendTripRoute.missingDepotCoordinates')}</p>}
              {mapStops.length < rows.length ? (
                <p className="text-small text-ink-3">{t('backendTripRoute.missingStopCoordinates', { count: rows.length - mapStops.length })}</p>
              ) : null}
            </div>
          </div>
        )}
      </section>
    </Card>
  )
}
