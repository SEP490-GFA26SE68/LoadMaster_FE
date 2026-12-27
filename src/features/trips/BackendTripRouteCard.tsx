import { RouteMap } from '@/components/map'
import { CardHeader, CardTitle } from '@/components/ui/Card'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import { useFormat, useT } from '@/lib/i18n'
import { routeCompareDepot } from './route-compare-map'
import { RouteDiagram } from './RouteDiagram'
import { serverRoutePath } from './server-route-path'
import { serverStopEtas } from './server-stop-rows'
import { ServerStopOrderPanel } from './ServerStopOrderPanel'
import { arrangedRows } from './stop-order-draft'
import { StopOrderClosing } from './StopOrderClosing'
import type { StopItem } from './trip-summary'
import type { BackendActiveRoutePlan, BackendTripDetail } from './trips-backend-api'
import type { ServerRouteOptimizer } from './useServerRouteOptimizer'
import type { StopOrder } from './useStopOrder'

/**
 * Thẻ sơ đồ tuyến của chuyến trên máy chủ: cùng khối ba cách chọn thứ tự và cùng hàng điểm giao với kho mẫu, dưới là bản đồ. Xe đã rời kho
 * hoặc chuyến đã huỷ thì chỉ còn thứ tự và bản đồ, kèm lời báo nếu chuyện đó xảy ra ngay sau khi bấm chốt. Giờ đến, mức hạn, quãng đường chỉ có khi thứ tự **đang lưu** đã chốt và có tuyến: đang
 * sắp dở thì các số cũ không còn đúng với thứ tự trên màn nên ẩn, bản đồ nối thẳng theo thứ tự đang sắp.
 */
export function BackendTripRouteCard({ detail: { trip, stops }, rows, order, routePlan, routePlanFailed = false, optimizer, canEdit }: {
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
}) {
  const t = useT()
  const format = useFormat()
  const planning = trip.status === 'DRAFT' || trip.status === 'PLANNED'
  const beforeDeparture = planning || trip.status === 'LOADING'
  const confirmed = trip.status !== 'DRAFT'
  const shown = order.changed ? arrangedRows(rows, order.ids) : rows
  const etas = beforeDeparture && confirmed && !order.changed ? serverStopEtas(stops) : undefined
  const late = [...(etas?.values() ?? [])].filter(({ deadlineStatus }) => deadlineStatus === 'MISSED').length
  const departure = isoFromBackendOrNull(trip.departureTime)
  const depot = routeCompareDepot(trip)
  const mapStops = shown.flatMap(({ id, number, name, lat, lng }) => (lat === undefined || lng === undefined ? [] : [{ id, number, name, lat, lng }]))

  return (
    <RouteDiagram
      stops={shown}
      etas={etas}
      flagMissingCoordinates={planning}
      depotName={trip.originName}
      departureTime={beforeDeparture && departure !== null ? format.time(departure) : undefined}
      planBar={beforeDeparture ? (
        <ServerStopOrderPanel confirmed={confirmed} routePlan={routePlan} stops={rows} depotMissing={!depot} late={late} order={order} optimizer={optimizer} canEdit={canEdit} />
      ) : (
        <>
          <CardHeader><CardTitle as="h2">{t('trips.route.title')}</CardTitle></CardHeader>
          <StopOrderClosing order={order} />
        </>
      )}
      map={(
        <div className="space-y-2">
          {routePlanFailed ? <p role="alert" className="px-1.5 text-small text-danger">{t('backendTripRoute.routePlanFailed')}</p> : null}
          {depot ? (
            <RouteMap
              label={t('trips.routePlan.map', { id: trip.tripCode })}
              className="h-80"
              depot={depot}
              stops={mapStops}
              path={order.changed || !confirmed ? undefined : serverRoutePath(routePlan?.legs)}
            />
          ) : <p className="px-1.5 text-small text-ink-3">{t('backendTripRoute.missingDepotCoordinates')}</p>}
          {mapStops.length < rows.length ? (
            <p className="px-1.5 text-small text-ink-3">{t('backendTripRoute.missingStopCoordinates', { count: rows.length - mapStops.length })}</p>
          ) : null}
        </div>
      )}
      readOnly={!canEdit}
      onReorder={canEdit ? order.arrange : undefined}
      onMove={canEdit ? order.move : undefined}
    />
  )
}
