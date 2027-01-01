import { StopMarker } from '@/components/map'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { LiveMonitoring, MonitoringTrip } from './monitoring-api'
import { DeadlineChip } from './monitoring-chips'
import { deadlineLevel, doneWithoutTime } from './monitoring-view'
import { useMoment } from './useMoment'

/**
 * Đoạn đường sau lưng mốc số, nối từ dòng trên xuống dòng dưới; dòng đầu bắt đầu và dòng cuối dừng ở mốc của nó. Trên máy bàn nét thuộc ô
 * tên (`::before` của `<tr>` tự thành một ô thừa của bảng), trên điện thoại thuộc cả khối để chạy qua các dòng giờ bên dưới tên.
 */
const ROW_LINE = cn(
  'max-md:relative max-md:z-0 max-md:before:absolute max-md:before:inset-y-0 max-md:before:left-3.25 max-md:before:-z-1 max-md:before:w-0.5',
  'max-md:first:before:top-6 max-md:last:before:bottom-auto max-md:last:before:h-6',
)
const CELL_LINE = cn(
  'md:relative md:z-0 md:before:absolute md:before:inset-y-0 md:before:left-3.25 md:before:-z-1 md:before:w-0.5',
  'md:group-first:before:top-6 md:group-last:before:bottom-auto md:group-last:before:h-6',
)
/** Dưới 768 px mỗi điểm là một khối: tên, rồi giờ đến, hạn và mức hạn thẳng cột dưới tên. Từ 768 px là dòng bảng. */
const CELL = 'text-ink-1 tabular-nums md:px-3 md:py-2.5 max-md:pl-9.5'

/**
 * Giờ đến của từng điểm so với hạn. Cùng một bảng cho mọi khổ màn: trên điện thoại các ô xếp dọc nên đọc được giờ đến mà không phải cuộn
 * ngang. Đường nối các mốc xanh lá tới điểm đã giao xong, xám ở phần còn phải đi.
 */
export function MonitoringStopTable({ trip, live }: { trip: MonitoringTrip; live: LiveMonitoring | undefined }) {
  const t = useT()
  const moment = useMoment()
  const etaOf = new Map((live?.stops ?? []).map((stop) => [stop.stopId, stop]))
  // Không điểm nào có hạn thì bảng không có hai cột hạn, thay vì "Không có hạn" ở mọi dòng
  const deadlineOf = (stop: MonitoringTrip['stops'][number]) => etaOf.get(stop.id)?.deadline ?? stop.deadline
  const hasDeadline = trip.stops.some((stop) => deadlineOf(stop) !== undefined)
  const head = 'px-3 py-2 font-semibold'

  return (
    <div className="relative md:overflow-x-auto">
      <table className="w-full border-collapse text-body max-md:block md:min-w-160">
        <caption className="sr-only">{t('monitoring.panel.stops.title')}</caption>
        <thead className="max-md:sr-only">
          <tr className="border-b border-border text-left text-caption font-semibold text-ink-2">
            <th scope="col" className="py-2 pr-3 font-semibold">{t('monitoring.panel.stops.columns.stop')}</th>
            <th scope="col" className={head}>{t('monitoring.panel.stops.columns.eta')}</th>
            {hasDeadline ? (
              <>
                <th scope="col" className={head}>{t('monitoring.panel.stops.columns.deadline')}</th>
                <th scope="col" className={head}>{t('monitoring.panel.stops.columns.status')}</th>
              </>
            ) : null}
          </tr>
        </thead>
        <tbody className="max-md:block">
          {trip.stops.map((stop) => {
            const eta = etaOf.get(stop.id)
            const done = stop.completedAt !== undefined || doneWithoutTime(stop, live)
            const level = eta ? deadlineLevel(eta) : null
            const deadline = deadlineOf(stop)
            return (
              <tr key={stop.id} className={cn(ROW_LINE, done ? 'max-md:before:bg-green-500' : 'max-md:before:bg-n-300', 'group border-b border-line-soft last:border-b-0 max-md:block max-md:py-2.5')}>
                <th scope="row" className={cn(CELL_LINE, done ? 'md:before:bg-green-500' : 'md:before:bg-n-300', 'text-left font-medium text-ink-1 max-md:block md:py-2.5 md:pr-3')}>
                  <span className="flex items-center gap-2.5">
                    <span aria-hidden className="flex-none"><StopMarker number={stop.number} /></span>
                    <span>
                      <span className="sr-only">{t('common.stop', { number: stop.number })} · </span>{stop.name}
                    </span>
                  </span>
                </th>
                <td className={cn(CELL, 'max-md:block')}>
                  {stop.completedAt !== undefined
                    ? t('monitoring.panel.stops.completed', { time: moment(stop.completedAt) })
                    : done
                      ? t('monitoring.backend.completed')
                      : eta?.eta === undefined
                        ? t('monitoring.list.noEta')
                        : eta.arrived ? t('monitoring.panel.stops.arrived', { time: moment(eta.eta) }) : moment(eta.eta)}
                </td>
                {hasDeadline ? (
                  <>
                    <td
                      data-label={t('monitoring.panel.stops.columns.deadline')}
                      className={cn(CELL, deadline === undefined ? 'max-md:hidden' : "max-md:block max-md:before:mr-1.5 max-md:before:text-ink-3 max-md:before:content-[attr(data-label)]")}
                    >
                      {deadline === undefined ? '—' : moment(deadline)}
                    </td>
                    <td className={cn(CELL, 'max-md:block')}>{!done && level !== null ? <DeadlineChip status={level} /> : null}</td>
                  </>
                ) : null}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
