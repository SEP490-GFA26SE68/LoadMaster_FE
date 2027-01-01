import { CircleCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { StopDot } from '@/components/StopChip'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { MyTripRow, MyTripStop } from './my-trips'
import { serverStopListTimings } from './server-stop-timing'
import { stopListTimings, type StopListTimings } from './stop-timing'
import { EtaSourceLine, StopListTime } from './StopTimingParts'
import { useDriverStopTimesQuery, useDriverTripMonitoringQuery } from './useDriverQueries'

/** Đường nối các mốc số sau lưng danh sách: xanh lá ở điểm đã giao, xám ở phần còn phải đi; dòng đầu và dòng cuối chỉ nửa đoạn. */
const ROUTE_LINE = cn(
  'relative z-0 before:absolute before:inset-y-0 before:left-3.25 before:-z-1 before:w-0.5',
  'first:before:top-6 last:before:bottom-auto last:before:h-6',
)

/**
 * Các điểm của chuyến trong thẻ "Chuyến của tôi" (V2.3 đợt 6; chỉ nhóm Đang vận chuyển và Xếp xong — chờ xuất phát): mỗi điểm một dòng
 * — số điểm trên màu điểm giao, tên, số kiện của phương án — và điểm đã hoàn tất có dấu kiểm kèm chữ cho trình đọc màn hình (trạng thái
 * không chỉ nằm ở màu hay hình).
 *
 * Điểm chưa hoàn tất có thêm dòng giờ dưới tên (`stopListTimings`, cùng luật với thẻ liên hệ của màn điểm giao): "Dự kiến HH:mm" — chuyến Đang
 * vận chuyển tính từ vị trí xe, đọc lại theo nhịp kho trả; chuyến xếp xong theo tuyến đã tối ưu — hoặc "Đã đến HH:mm", kèm mức hạn bằng chữ khi
 * điểm có hạn. Dưới danh sách một dòng nguồn kèm MOCK RESULT. Chuyến không có tuyến thì chỉ còn giờ đã đến thật.
 */
export function MyTripStops({ row }: { row: Pick<MyTripRow, 'id' | 'status' | 'stops' | 'schedule'> }) {
  const delivering = row.status === 'IN_TRANSIT'
  const live = useDriverTripMonitoringQuery(row.id, delivering && row.schedule.routePlan !== undefined)
  return <MyTripStopList tripId={row.id} stops={row.stops} timings={stopListTimings(row.schedule, delivering ? live.data : undefined)} />
}

/**
 * Cùng danh sách theo máy chủ (`GET /api/driver/trips/{id}/stops`): tên, số kiện của điểm, đã hoàn tất, giờ đến kế hoạch / thật / dự kiến từ
 * GPS và hạn giao — giờ máy chủ tính nên không kèm MOCK RESULT. Máy chủ chưa trả gì (đang đọc, lỗi) thì hiện `fallback`.
 */
export function ServerMyTripStops({ tripId, tripCode, fallback = null }: { tripId: string; tripCode: string; fallback?: ReactNode }) {
  const query = useDriverStopTimesQuery(tripId)
  if (!query.data || query.data.stops.length === 0) return fallback
  const stops = query.data.stops.map((stop): MyTripStop => ({ number: stop.number, name: stop.name, packageCount: stop.packageCount, done: stop.done }))
  return <MyTripStopList tripId={tripCode} stops={stops} timings={serverStopListTimings(query.data)} mock={false} />
}

function MyTripStopList({ tripId, stops, timings, mock = true }: {
  tripId: string
  stops: readonly MyTripStop[]
  timings: StopListTimings
  mock?: boolean
}) {
  const t = useT()
  return (
    <>
      <ol aria-label={t('driver.list.stopsLabel', { tripId })} className="m-0 flex list-none flex-col border-t border-line-soft p-0">
        {stops.map((stop) => {
          const timing = timings.byStop.get(stop.number)
          return (
            <li
              key={stop.number}
              data-state={stop.done ? 'done' : 'waiting'}
              className={cn(
                ROUTE_LINE,
                stop.done ? 'before:bg-green-500' : 'before:bg-n-300',
                'grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-line-soft py-2 last:border-b-0',
              )}
            >
              <StopDot stop={stop.number} />
              <span className="min-w-0 font-medium text-pretty text-ink-strong">
                <span className="sr-only">{t('common.stop', { number: stop.number })} · </span>
                {stop.name}
              </span>
              <span className="flex items-center gap-3 font-medium text-ink-2">
                {t('common.packageCount', { count: stop.packageCount })}
                {stop.done ? (
                  <span className="text-badge-success-fg">
                    <CircleCheck className="size-5" strokeWidth={2} aria-hidden />
                    <span className="sr-only">{t('driver.stopList.state.done')}</span>
                  </span>
                ) : null}
              </span>
              {timing ? <StopListTime timing={timing} className="col-start-2 col-end-4" /> : null}
            </li>
          )
        })}
      </ol>
      <EtaSourceLine sources={timings.sources} mock={mock} />
    </>
  )
}
