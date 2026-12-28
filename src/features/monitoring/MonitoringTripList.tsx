import { TriangleAlert } from 'lucide-react'
import { memo, useEffect, useRef, useState } from 'react'
import { VehicleName } from '@/components/VehicleName'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { LiveMonitoring, MonitoringTrip } from './monitoring-api'
import { DeadlineChip } from './monitoring-chips'
import { MONITORING_TRIP_PAGE_SIZE, pageIndexOfTrip, pagedTrips, tripSummary, type MonitoringFilter } from './monitoring-view'
import { MonitoringPager } from './MonitoringPager'

/**
 * Danh sách chuyến Đang vận chuyển cạnh bản đồ (FE-6-10): xe, tài xế, điểm tiếp, giờ đến dự kiến, điều cần xử lý (sự cố, trễ hoặc sát
 * hạn) — và là **bản thay thế bản đồ** cho trình đọc màn hình (bản đồ là hình `aria-hidden`). Hai dòng mỗi trang cho khung cao bằng card bản đồ; hai công tắc
 * lọc "Có nguy cơ trễ" và "Có sự cố" kèm số chuyến của từng loại (0 thì không số). Chọn một dòng là chọn chuyến của bản đồ và của phần chi tiết bên dưới.
 */
export function MonitoringTripList({ liveOf, visible, counts, filter, onToggle, onClear, selectedId, onSelect }: {
  liveOf: (tripId: string) => LiveMonitoring | undefined
  /** Chuyến qua bộ lọc, theo thứ tự của bảng giám sát. */
  visible: readonly MonitoringTrip[]
  counts: { late: number; incidents: number }
  filter: MonitoringFilter
  onToggle: (name: keyof MonitoringFilter) => void
  onClear: () => void
  selectedId: string | null
  onSelect: (tripId: string) => void
}) {
  const t = useT()
  const format = useFormat()
  const [pageIndex, setPageIndex] = useState(0)
  const selectedRef = useRef<string | null>(null)
  useEffect(() => {
    const selectedChanged = selectedId !== selectedRef.current
    selectedRef.current = selectedId
    setPageIndex((current) => {
      if (selectedChanged) {
        const selectedPage = pageIndexOfTrip(visible, selectedId)
        if (selectedPage !== null) return selectedPage
      }
      return pagedTrips(visible, current).pageIndex
    })
  }, [selectedId, visible])
  const page = pagedTrips(visible, pageIndex)
  const chips = [
    { name: 'late' as const, label: t('monitoring.list.filters.late'), count: counts.late },
    { name: 'incidents' as const, label: t('monitoring.list.filters.incidents'), count: counts.incidents },
  ]
  return (
    <Card className="flex h-full min-h-0 min-w-0 flex-col">
      <CardHeader>
        <CardTitle as="h2">{t('monitoring.list.title')}</CardTitle>
        <div role="group" aria-label={t('monitoring.list.filters.label')} className="flex basis-full flex-wrap gap-2">
          {chips.map(({ name, label, count }) => (
            <button
              key={name}
              type="button"
              aria-pressed={filter[name]}
              onClick={() => onToggle(name)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-small font-medium transition-colors duration-(--dur-fast) ease-standard',
                'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                filter[name] ? 'border-primary bg-primary-bg text-primary' : 'border-border bg-bg text-ink-2 hover:bg-surface',
              )}
            >
              {label}
              {count > 0 ? <>{' '}<span className="font-semibold tabular-nums">{format.integer(count)}</span></> : null}
            </button>
          ))}
        </div>
      </CardHeader>
      {visible.length === 0 ? (
        <div className="flex flex-1 flex-col items-start gap-2 p-4.5">
          <p className="m-0 text-small text-ink-2">{t('monitoring.list.noMatch')}</p>
          <Button variant="secondary" size="sm" onClick={onClear}>{t('monitoring.list.clear')}</Button>
        </div>
      ) : (
        <ul aria-label={t('monitoring.list.title')} className="m-0 flex min-h-0 flex-1 list-none flex-col p-0">
          {page.items.map((trip) => (
            <TripRow key={trip.tripId} trip={trip} live={liveOf(trip.tripId)} selected={trip.tripId === selectedId} onSelect={onSelect} />
          ))}
        </ul>
      )}
      <MonitoringPager
        pageIndex={page.pageIndex}
        pageCount={page.pageCount}
        pageSize={MONITORING_TRIP_PAGE_SIZE}
        total={visible.length}
        label={t('monitoring.list.pagination')}
        onPageChange={setPageIndex}
      />
    </Card>
  )
}

/**
 * Một chuyến của danh sách, ba dòng chữ: mã + tên, xe + tài xế, điểm tiếp + giờ đến. Tối đa một chip và chỉ khi có điều cần xử lý: sự cố
 * trước, rồi trễ hạn, rồi sát hạn; chuyến kịp hạn hay không có hạn thì không nói gì. `memo`: lần đọc giám sát mới chỉ vẽ lại
 * dòng của chuyến có điều gì đổi.
 */
const TripRow = memo(function TripRow({ trip, live, selected, onSelect }: {
  trip: MonitoringTrip
  live: LiveMonitoring | undefined
  selected: boolean
  onSelect: (tripId: string) => void
}) {
  const t = useT()
  const format = useFormat()
  const { next, worst, activeExceptions } = tripSummary(trip, live)
  const stopLine = next === null
    ? t('monitoring.list.noStop')
    : t(next.arrived ? 'monitoring.list.atStop' : 'monitoring.list.nextStop', { number: format.integer(next.number), name: next.name })
  return (
    <li className="border-b border-line-soft last:border-b-0">
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => onSelect(trip.tripId)}
        className={cn(
          'flex w-full min-w-0 flex-col gap-1 px-4.5 py-3 text-left transition-colors duration-(--dur-fast) ease-standard',
          'outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
          selected ? 'bg-primary-bg shadow-[inset_3px_0_0_var(--primary)]' : 'hover:bg-surface',
        )}
      >
        <span className="flex min-h-6.5 items-center gap-2">
          <span className="flex-none font-mono text-small font-medium text-ink-2 tabular-nums">{trip.tripId}</span>
          <span title={trip.name} className="min-w-0 flex-1 truncate font-semibold text-ink-strong">{trip.name}</span>
          {activeExceptions > 0 ? (
            <Badge tone="warning" className="flex-none">
              <TriangleAlert aria-hidden className="size-3.5" strokeWidth={1.75} />
              {t('monitoring.list.incidents', { count: activeExceptions })}
            </Badge>
          ) : worst === 'MISSED' || worst === 'AT_RISK' ? <span className="flex-none"><DeadlineChip status={worst} /></span> : null}
        </span>
        <span className="truncate text-small text-ink-2">
          {trip.vehicleName === '' ? null : <><VehicleName name={trip.vehicleName} />{' · '}</>}
          {trip.driverName === null ? t('monitoring.list.noDriver') : t('monitoring.list.driver', { name: trip.driverName })}
        </span>
        <span className="flex text-small text-ink-1">
          <span title={stopLine} className="min-w-0 truncate">{stopLine}</span>
          {next === null ? null : (
            <>
              <span aria-hidden className="flex-none whitespace-pre">{' · '}</span>
              <span className="flex-none tabular-nums">
                {next.eta === undefined ? t('monitoring.list.noEta') : t(next.arrived ? 'monitoring.list.arrived' : 'monitoring.list.eta', { time: format.time(next.eta) })}
              </span>
            </>
          )}
        </span>
      </button>
    </li>
  )
})
