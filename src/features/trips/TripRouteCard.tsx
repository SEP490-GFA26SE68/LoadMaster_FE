import { useMemo } from 'react'
import { RouteMap, pathFromEncodedPolylines } from '@/components/map'
import { useCan } from '@/features/auth/useCan'
import { LiveLocationBar } from '@/features/monitoring/LiveLocationBar'
import { useTripMonitoringQuery } from '@/features/monitoring/useTrackingQuery'
import { useT } from '@/lib/i18n'
import { vnClock, type Trip, type TripEta } from '@/lib/mock-db'
import { RouteDiagram } from './RouteDiagram'
import { arrangedRows } from './stop-order-draft'
import { StoreStopOrderPanel } from './StoreStopOrderPanel'
import type { StopRow } from './trip-summary'
import { useTripRoutePathQuery } from './useRouteQuery'
import { useStopOrder } from './useStopOrder'

/**
 * Card sơ đồ tuyến của Chi tiết chuyến cùng dữ liệu của riêng nó: khối thứ tự điểm giao (ba cách, chốt), danh sách điểm và bản đồ theo thứ
 * tự **đang hiện** — bản nháp đang sắp thì chưa có giờ đến —, giờ đến dự kiến của tuyến (FE-4b-09) khi xe chưa rời kho,
 * và — khi chuyến **Đang vận chuyển** và người xem có quyền `monitoring.view` — vị trí xe trên bản đồ kèm giờ đến tính lại từ vị trí
 * (FE-6-08, FE-6-09). Truy vấn giám sát nằm ở đây chứ không ở trang: vị trí làm mới theo nhịp của kho, chỉ card này vẽ lại, bảng kiện
 * và cột phải đứng yên.
 */
export function TripRouteCard({ tripId, trip, eta, vehicleName, stops, hasLivePlan, editable, onAddStop, onRemove, selectedStop, onSelectStop }: {
  tripId: string
  trip: Trip
  /** Tuyến của thứ tự đang lưu: `null` khi chưa có, `undefined` khi đang tải. Trang đọc cùng lúc với chuyến để card không phải chờ thêm một lượt. */
  eta: TripEta | null | undefined
  vehicleName: string
  stops: readonly StopRow[]
  /** Chuyến còn phương án xếp hàng dùng được: đổi thứ tự thì phải hỏi trước. */
  hasLivePlan: boolean
  /** Người xem sửa được chuyến và chuyến còn lập kế hoạch (D-41, D-45). */
  editable: boolean
  onAddStop: () => void
  onRemove: (stopId: string) => void
  selectedStop: number | null
  onSelectStop: (stopNumber: number | null) => void
}) {
  const t = useT()
  const can = useCan()
  const planning = trip.phase === 'planning'
  const inTransit = trip.phase === 'delivering'
  const departed = inTransit || trip.phase === 'completed'
  // Chuyến đã huỷ: không còn giờ xuất phát dự kiến, không còn thứ tự nào để chốt
  const cancelled = trip.phase === 'cancelled'
  const canConfirm = editable && can('routes.optimize')
  const savedIds = useMemo(() => stops.map((stop) => stop.id), [stops])
  const order = useStopOrder({ tripId, savedIds, confirmed: planning && trip.stopOrder !== undefined, loadPlans: hasLivePlan ? 'live' : 'none', canEdit: canConfirm })
  const shown = order.changed ? arrangedRows(stops, order.ids) : stops
  const monitoring = useTripMonitoringQuery(tripId, inTransit && can('monitoring.view')).data
  const location = inTransit ? (monitoring?.location ?? null) : null
  // Xe chưa rời kho: giờ đến dự kiến của tuyến. Đang chạy: giờ đến tính từ vị trí xe. Đã giao xong: sơ đồ chỉ còn tiến độ giao thật
  const etas = useMemo(
    () => new Map((departed ? (inTransit ? monitoring?.stops ?? [] : []) : eta?.stops ?? [])
      .flatMap((stop) => (stop.eta === undefined ? [] : [[stop.stopId, { ...stop, eta: stop.eta }] as const]))),
    [departed, inTransit, monitoring, eta],
  )
  const mapStops = useMemo(
    () => stops.flatMap((stop) => (stop.lat === undefined || stop.lng === undefined ? [] : [{ id: stop.id, number: stop.number, name: stop.name, lat: stop.lat, lng: stop.lng }])),
    [stops],
  )
  const pathFallback = useMemo(() => ({
    depot: { lat: trip.depot.lat, lng: trip.depot.lng },
    stops: mapStops.map((stop) => ({ lat: stop.lat, lng: stop.lng })),
  }), [trip.depot.lat, trip.depot.lng, mapStops])
  const routePathQuery = useTripRoutePathQuery(tripId, pathFallback, mapStops.length > 0, false)
  const monitoringPath = useMemo(() => {
    const legs = monitoring?.routeLegs
    if (!legs?.length) return undefined
    const path = pathFromEncodedPolylines(
      [...legs].sort((a, b) => a.legSequence - b.legSequence).map((leg) => leg.polyline),
    )
    return path.length > 1 ? path : undefined
  }, [monitoring?.routeLegs])
  // Đường đi đang có là của thứ tự đã lưu: bản nháp thì nối thẳng qua các điểm theo thứ tự đang sắp
  const path = monitoringPath ?? (order.changed ? undefined : routePathQuery.data)
  const place = new Map(shown.map((stop) => [stop.id, stop.number]))
  const shownMapStops = order.changed
    ? mapStops.map((stop) => ({ ...stop, number: place.get(stop.id) ?? stop.number })).sort((a, b) => a.number - b.number)
    : mapStops
  const vehicle = location
    ? { name: t('monitoring.location.vehicle', { name: vehicleName, source: t(`monitoring.location.sources.${location.source}`) }), lat: location.lat, lng: location.lng }
    : undefined

  return (
    // Trạng thái giao chỉ khi chuyến đang giao hoặc đã hoàn thành (LM-097)
    <RouteDiagram
      stops={shown}
      delivery={departed ? trip.delivery : undefined}
      depotName={trip.depot.name}
      departureTime={cancelled ? undefined : vnClock(new Date(trip.departureAt))}
      etas={order.changed ? undefined : etas}
      flagMissingCoordinates={planning}
      planBar={cancelled ? undefined : <StoreStopOrderPanel trip={trip} eta={eta} stops={stops} order={order} hasLivePlan={hasLivePlan} canEdit={canConfirm} />}
      map={mapStops.length > 0 ? (
        <>
          {location ? <LiveLocationBar location={location} isMockResult={monitoring?.isMockResult ?? false} /> : null}
          <RouteMap
            label={t('trips.routePlan.map', { id: tripId })}
            className="h-80 lg:h-auto lg:min-h-80 lg:flex-1"
            depot={{ name: trip.depot.name, lat: trip.depot.lat, lng: trip.depot.lng }}
            stops={shownMapStops}
            vehicle={vehicle}
            path={path}
          />
        </>
      ) : undefined}
      onAddStop={editable ? onAddStop : undefined}
      readOnly={!editable}
      onReorder={canConfirm ? order.arrange : undefined}
      onMove={canConfirm ? order.move : undefined}
      onRemove={onRemove}
      selectedStop={selectedStop}
      onSelectStop={onSelectStop}
    />
  )
}
