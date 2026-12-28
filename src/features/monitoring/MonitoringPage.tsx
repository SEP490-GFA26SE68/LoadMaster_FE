import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { TabCount, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs'
import { useCan } from '@/features/auth/useCan'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { EscalationTab } from './EscalationTab'
import { EtaRiskToasts } from './EtaRiskWatcher'
import { MonitoringBoard } from './MonitoringBoard'
import { ESCALATION_TAB, INCIDENT_PARAM, LATE_PARAM, TAB_PARAM, TRIP_PARAM, type MonitoringFilter } from './monitoring-view'
import { useMonitoringBoardQuery, useMonitoringCapabilities } from './useMonitoringQuery'
import { useFleetMonitoringQuery } from './useTrackingQuery'

const FILTER_PARAMS: Readonly<Record<keyof MonitoringFilter, string>> = { late: LATE_PARAM, incidents: INCIDENT_PARAM }

/**
 * Giám sát `/giam-sat` (FE-6-10, D-86) — điều phối viên và quản lý công ty (`monitoring.view`). Tab "Chuyến đang chạy": bản đồ các xe
 * Đang vận chuyển, danh sách cạnh nó (cũng là bản thay thế bản đồ cho trình đọc màn hình) và chi tiết của chuyến đang chọn. Người có
 * `deadlines.renegotiate` (quản lý công ty) có thêm tab "Sự cố cần xử lý" (FE-6-12); người khác không có dải tab. Tab, chuyến đang chọn
 * và hai công tắc lọc nằm trên URL. Trang này chỉ đọc phần ít đổi của các chuyến: vị trí và ETA theo nhịp của kho đọc ở các thành phần
 * con, nên dải tiêu đề không vẽ lại theo từng điểm vị trí. Dữ liệu từ backend: tab "Sự cố cần xử lý" chỉ đọc (máy chủ chưa có gia
 * hạn), và toast nguy cơ trễ hạn chỉ hiện trên màn này (`EtaRiskToasts`).
 */
export function MonitoringPage() {
  const t = useT()
  const can = useCan()
  const caps = useMonitoringCapabilities()
  const board = useMonitoringBoardQuery()
  const [params, setParams] = useSearchParams()
  // Tab của quản lý công ty: người giữ `deadlines.renegotiate`; kho mẫu và máy chủ đều nhận hạn mới
  const canRenegotiate = caps.escalation && can('deadlines.renegotiate')
  const tab = canRenegotiate && params.get(TAB_PARAM) === ESCALATION_TAB ? 'escalations' : 'trips'
  const filter: MonitoringFilter = { late: params.get(LATE_PARAM) === '1', incidents: params.get(INCIDENT_PARAM) === '1' }
  const trips = board.data?.trips ?? []
  const hasTrips = trips.length > 0

  function update(change: (next: URLSearchParams) => void) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      change(next)
      return next
    }, { replace: true })
  }
  const setOrDelete = (next: URLSearchParams, name: string, value: string | null) => (value === null ? next.delete(name) : next.set(name, value))

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => update((next) => setOrDelete(next, TAB_PARAM, value === 'escalations' ? ESCALATION_TAB : null))}
      className="flex min-w-0 flex-1 flex-col"
    >
      <PageHero
        title={t('monitoring.title')}
        meta={board.isSuccess ? t('monitoring.count', { count: trips.length }) : undefined}
        description={t('pageHero.monitoring')}
      >
        {canRenegotiate && hasTrips ? (
          <TabsList tone="sky" aria-label={t('monitoring.tabs.label')}>
            <TabsTrigger value="trips">{t('monitoring.tabs.trips')}<TabCount>{trips.length}</TabCount></TabsTrigger>
            <TabsTrigger value="escalations">{t('monitoring.tabs.escalations')}<EscalationCount /></TabsTrigger>
          </TabsList>
        ) : null}
      </PageHero>

      {board.isSuccess ? <BoardSync shown={trips.map((trip) => trip.tripId).join(',')} /> : null}
      {caps.backend ? <EtaRiskToasts /> : null}
      <div className="min-h-0 flex-1 overflow-auto px-shell py-6">
        {board.isPending ? (
          <div role="status" aria-label={t('monitoring.loading')} className="flex justify-center py-16"><Spinner /></div>
        ) : board.isError ? (
          <EmptyState
            mascot="error"
            title={t('monitoring.errorTitle')}
            description={dataErrorMessage(board.error, t)}
            action={<Button variant="secondary" loading={board.isFetching} onClick={() => void board.refetch()}>{t('monitoring.retry')}</Button>}
          />
        ) : !hasTrips ? (
          <EmptyState
            mascot="empty"
            title={t('monitoring.empty.title')}
            description={t('monitoring.empty.description')}
            action={can('trips.view') ? <Button asChild><Link to="/chuyen">{t('monitoring.empty.openTrips')}</Link></Button> : undefined}
          />
        ) : (
          <TabsContent value={tab} className="outline-none">
            {tab === 'escalations' ? (
              <EscalationTab board={board.data} />
            ) : (
              <MonitoringBoard
                board={board.data}
                filter={filter}
                requestedTripId={params.get(TRIP_PARAM)}
                onToggleFilter={(name) => update((next) => setOrDelete(next, FILTER_PARAMS[name], filter[name] ? null : '1'))}
                onClearFilter={() => update((next) => Object.values(FILTER_PARAMS).forEach((name) => next.delete(name)))}
                onSelectTrip={(tripId) => update((next) => next.set(TRIP_PARAM, tripId))}
              />
            )}
          </TabsContent>
        )}
      </div>
    </Tabs>
  )
}

/**
 * Giữ bảng giám sát khớp với kho: chuyến vừa xuất phát hoặc vừa giao xong làm danh sách đang chạy của kho khác bảng đang hiện, khi đó
 * đọc lại bảng — một lần cho mỗi lần lệch. Không vẽ gì; đứng riêng để màn chưa có chuyến nào vẫn thấy chuyến đầu tiên xuất phát.
 */
function BoardSync({ shown }: { shown: string }) {
  const client = useQueryClient()
  const running = useFleetMonitoringQuery(true).data?.map((live) => live.tripId).join(',')
  useEffect(() => {
    if (running !== undefined && running !== shown) void client.invalidateQueries({ queryKey: ['trips', 'monitoring-board'] })
  }, [client, running, shown])
  return null
}

/** Số sự cố đã chuyển lên mà quản lý công ty chưa nhập hạn mới, trên tab của họ: đọc giám sát ở đây để chỉ con số này vẽ lại theo nhịp của kho. */
function EscalationCount() {
  const fleet = useFleetMonitoringQuery(true).data ?? []
  const count = fleet.flatMap((live) => live.exceptions).filter((exception) => exception.status === 'ESCALATED' && exception.renegotiation === undefined).length
  return <TabCount tone={count > 0 ? 'warn' : 'neutral'}>{count}</TabCount>
}
