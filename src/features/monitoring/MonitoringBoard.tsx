import { useMemo } from 'react'
import { RouteMap, pathFromEncodedPolylines } from '@/components/map'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody, CardHeader, CardMeta, CardTitle } from '@/components/ui/Card'
import { useT } from '@/lib/i18n'
import type { MonitoringBoard as Board, LiveMonitoring, MonitoringTrip } from './monitoring-api'
import { MonitoringTripList } from './MonitoringTripList'
import { MonitoringTripPanel } from './MonitoringTripPanel'
import { matchesFilter, selectedTripId, tripSummary, type MonitoringFilter } from './monitoring-view'
import { useMonitoringCapabilities } from './useMonitoringQuery'
import { useFleetMonitoringQuery } from './useTrackingQuery'
import { useTripRoutePathQuery } from '@/features/trips/useRouteQuery'

/**
 * Thân của tab "Chuyến đang chạy" (FE-6-10): bản đồ, danh sách cạnh nó và chi tiết của chuyến đang chọn. **Chỉ thành phần này đọc
 * giám sát theo nhịp của kho** (`useFleetMonitoringQuery`: nhiều nhất một lần mỗi giây, gỡ màn là hết nhịp) — dải tiêu đề và tab của
 * màn không vẽ lại theo từng điểm vị trí. Truy vấn giữ nguyên tham chiếu của chuyến không đổi, nên dòng danh sách (`memo`) và bản đồ
 * (so nội dung) chỉ vẽ lại phần có điều gì đổi.
 */
export function MonitoringBoard({ board, filter, requestedTripId, onToggleFilter, onClearFilter, onSelectTrip }: {
  board: Board
  filter: MonitoringFilter
  /** Mã chuyến trên URL; chuyến không còn hiện thì chọn chuyến đầu danh sách. */
  requestedTripId: string | null
  onToggleFilter: (name: keyof MonitoringFilter) => void
  onClearFilter: () => void
  onSelectTrip: (tripId: string) => void
}) {
  const fleet = useFleetMonitoringQuery(true).data
  const byId = new Map((fleet ?? []).map((live) => [live.tripId, live]))
  const summaries = board.trips.map((trip) => ({ trip, summary: tripSummary(trip, byId.get(trip.tripId)) }))
  const visible = summaries.filter(({ summary }) => matchesFilter(summary, filter)).map(({ trip }) => trip)
  const counts = {
    late: summaries.filter(({ summary }) => summary.lateRisk).length,
    incidents: summaries.filter(({ summary }) => summary.activeExceptions > 0).length,
  }
  const selectedId = selectedTripId(visible, requestedTripId)
  const selected = visible.find((trip) => trip.tripId === selectedId)

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_26rem] items-stretch gap-3 max-lg:grid-cols-1">
        <FleetMap fleet={fleet ?? []} selected={selected} />
        <MonitoringTripList
          liveOf={(tripId) => byId.get(tripId)}
          visible={visible}
          counts={counts}
          filter={filter}
          onToggle={onToggleFilter}
          onClear={onClearFilter}
          selectedId={selectedId}
          onSelect={onSelectTrip}
        />
      </div>
      {selected ? <MonitoringTripPanel key={selected.tripId} trip={selected} live={byId.get(selected.tripId)} userNames={board.userNames} /> : null}
    </div>
  )
}

/**
 * Bản đồ chuyến đang chọn: tuyến, kho, điểm giao và **chỉ** xe của chuyến đó (điểm GPS máy chủ nhận, nhãn "mã chuyến · GPS/Mô phỏng").
 * Chọn chuyến khác thì các xe kia biến; khung nhìn gồm kho, điểm giao và GPS của chuyến đó. Vị trí mô phỏng mang MOCK RESULT; backend chỉ khi tự báo mock.
 */
function FleetMap({ fleet, selected }: { fleet: readonly LiveMonitoring[]; selected: MonitoringTrip | undefined }) {
  const t = useT()
  const caps = useMonitoringCapabilities()
  const mock = !caps.backend || fleet.some((live) => live.isMockResult)
  const liveSelected = selected ? fleet.find((live) => live.tripId === selected.tripId) : undefined
  const location = liveSelected?.location
  const source = location ? t(`monitoring.location.sources.${location.source}`) : ''
  const vehicle = selected && location
    ? {
        name: t('monitoring.map.vehicle', { trip: selected.tripId, name: selected.vehicleName, source }),
        tag: t('monitoring.map.tag', { trip: selected.tripId, source }),
        lat: location.lat,
        lng: location.lng,
        heading: location.heading,
      }
    : undefined
  const stops = useMemo(
    () => (selected?.stops ?? []).flatMap((stop) => (stop.lat === undefined || stop.lng === undefined ? [] : [{ id: stop.id, number: stop.number, name: stop.name, lat: stop.lat, lng: stop.lng }])),
    [selected?.stops],
  )
  const depot = selected?.depot
  const pathFallback = useMemo(() => ({
    depot: depot ? { lat: depot.lat, lng: depot.lng } : undefined,
    stops: stops.map((stop) => ({ lat: stop.lat, lng: stop.lng })),
  }), [depot, stops])
  const routePathQuery = useTripRoutePathQuery(selected?.tripId ?? '', pathFallback, Boolean(selected && stops.length > 0), caps.backend)
  // GET monitoring `routeLegs` is the active RoutePlan after reroute confirm — never let the cached fallback path win over it.
  const monitoringPath = useMemo(() => {
    const legs = liveSelected?.routeLegs
    if (!legs?.length) return undefined
    const path = pathFromEncodedPolylines(
      [...legs].sort((a, b) => a.legSequence - b.legSequence).map((leg) => leg.polyline),
    )
    return path.length > 1 ? path : undefined
  }, [liveSelected?.routeLegs])
  const path = monitoringPath ?? routePathQuery.data
  const hasPosition = selected === undefined || vehicle !== undefined || fleet.length === 0
  return (
    <Card className="flex h-full min-w-0 flex-col">
      <CardHeader>
        <CardTitle as="h2">{t('monitoring.map.title')}</CardTitle>
        {mock ? <Badge shape="tag" tone="mock">MOCK RESULT</Badge> : null}
        <CardMeta className="basis-full">{t('monitoring.map.note')}</CardMeta>
      </CardHeader>
      <CardBody className="flex min-h-0 flex-1 flex-col gap-2.5">
        {hasPosition ? null : (
          <p role="status" className="m-0 text-small text-ink-2">
            {t(caps.backend ? 'monitoring.backend.noPosition' : 'monitoring.map.noPosition', { id: selected?.tripId ?? '' })}
          </p>
        )}
        {routePathQuery.isError && !monitoringPath ? (
          <p role="alert" className="m-0 text-small text-danger">{t('monitoring.map.pathFailed', { id: selected?.tripId ?? '' })}</p>
        ) : null}
        <RouteMap
          label={t('monitoring.map.label')}
          className="min-h-112 flex-1"
          depot={selected?.depot}
          stops={stops}
          vehicle={vehicle}
          followVehicle={vehicle !== undefined}
          path={path}
        />
      </CardBody>
    </Card>
  )
}
