import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { StopHandlingTime } from '@/domain/handling'
import type { DeadlineStatus } from '@/domain/routing'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { formatDuration, formatRoundedDuration } from '../operations/handling-format'
import type { PlannerTiming } from '../operations/handling-schedule'
import { HandlingAssumptions } from '../operations/HandlingAssumptions'
import { GlassChip, MUTED, StopMark, type GlassChipTone } from '../panels/scene-ui'
import type { SceneStop } from '../scene-input'
import { IndicatorCard, IndicatorTagChip } from './IndicatorCard'

/** Mức hạn: kịp hạn xanh lá, sát hạn hổ phách, trễ hạn dự kiến đỏ — luôn kèm chữ (như chi tiết chuyến, FE-4b-09). */
const DEADLINE_TONE: Readonly<Record<DeadlineStatus, GlassChipTone>> = { OK: 'ok', AT_RISK: 'warn', MISSED: 'bad' }

const NUMBER_CELL = 'py-2 pl-3 text-right align-middle'
const NUMBER = 'font-mono whitespace-nowrap text-sky-text tabular-nums'

/** Cột có số để vẽ. Chuyến chưa tối ưu tuyến không có giờ đến, phương án chưa xếp kiện nào không có thời gian dỡ. */
type Columns = { readonly arrival: boolean; readonly unloading: boolean }

/**
 * Giờ đến, mức hạn và thời gian dỡ của từng điểm giao ở hộp Chi tiết: một bảng, mỗi điểm một dòng, bấm dòng mới mở ngày giờ và số đầy đủ.
 * Giờ đến theo tuyến đã tối ưu của chuyến (kết quả của mock tối ưu tuyến nên mang MOCK RESULT; `mock={false}` khi máy chủ tính). Thời gian
 * dỡ (Spec vật lý 10.2) là tổng thời gian bê các kiện của điểm ra cửa sau, cộng hai lượt bê cho mỗi kiện giao sau chắn lối; giả định bốc
 * tay chưa có số đo của công ty nên luôn mang nhãn "Ước tính" và giả định nằm ngay dưới bảng (máy cảm ứng không có tooltip của thanh phát).
 * Không có số thì bỏ cả cột và nói vì sao.
 */
export function StopTimesPanel({ stops, timing, mock = true }: { stops: readonly SceneStop[]; timing: PlannerTiming; mock?: boolean }) {
  const t = useT()
  const format = useFormat()
  const pass = timing.unloading()
  const columns: Columns = { arrival: stops.some((stop) => stop.eta !== undefined), unloading: pass.stops.length > 0 }
  const byStop = new Map(pass.stops.map((entry) => [entry.stop, entry]))
  const source = 'inline-flex items-center gap-1.5'
  return (
    <IndicatorCard title={t('viewer.stopTimes.title')}>
      {columns.arrival ? null : <p className={MUTED}>{t('viewer.deadlines.noRoute')}</p>}
      {columns.unloading ? null : <p className={MUTED}>{t('viewer.stopTimes.noUnloading')}</p>}
      <div className={cn('flex flex-wrap gap-x-4 gap-y-1 empty:hidden', MUTED)}>
        {columns.arrival && mock ? <span className={source}>{t('viewer.stopTimes.arrivalSource')} <IndicatorTagChip tag="mock" /></span> : null}
        {columns.unloading ? <span className={source}>{t('viewer.stopTimes.unloading')} <IndicatorTagChip tag="estimate" /></span> : null}
      </div>
      {columns.arrival || columns.unloading ? (
        <table className="w-full border-collapse">
          <thead>
            <tr className={MUTED}>
              <th scope="col" className="pb-1 text-left font-normal">{t('viewer.stopTimes.stop')}</th>
              {columns.arrival ? <th scope="col" className={cn('pb-1 pl-3 text-right font-normal xl:whitespace-nowrap', !columns.unloading && 'pr-6.5 xl:pr-5.5')}>{t('viewer.stopTimes.arrival')}</th> : null}
              {columns.unloading ? <th scope="col" className="pr-6.5 pb-1 pl-3 text-right font-normal xl:pr-5.5 xl:whitespace-nowrap">{t('viewer.stopTimes.unloading')}</th> : null}
            </tr>
          </thead>
          <tbody>
            {stops.map((stop) => <StopRow key={stop.number} stop={stop} entry={byStop.get(stop.number)} columns={columns} />)}
          </tbody>
        </table>
      ) : null}
      {columns.unloading ? <>
        <p className="font-semibold text-sky-text">{t('plannerPhysics.unloadTime.total', { duration: formatDuration(pass.totalSeconds, t, format) })}</p>
        <p className={MUTED}>{t('plannerPhysics.unloadTime.note')}</p>
        <HandlingAssumptions className={MUTED} />
      </> : null}
    </IndicatorCard>
  )
}

function StopRow({ stop, entry, columns }: { stop: SceneStop; entry: StopHandlingTime | undefined; columns: Columns }) {
  const t = useT()
  const format = useFormat()
  const [open, setOpen] = useState(false)
  const detailsId = useId()
  const chevron = <ChevronDown aria-hidden strokeWidth={1.5}
    className={cn('size-5 flex-none text-glass-dark-muted transition-transform duration-(--dur-fast) ease-standard motion-reduce:transition-none xl:size-4', open && 'rotate-180')} />
  return <>
    {/* Cả dòng bấm được; nút ở tên điểm là chỗ của bàn phím và trình đọc màn hình, cú bấm của nó nổi lên đúng xử lý này */}
    <tr onClick={() => setOpen(!open)} className="cursor-pointer border-t border-glass-dark-border hover:bg-sky-glass">
      <th scope="row" className="h-14 py-2 text-left align-middle font-normal xl:h-auto">
        <span className="flex items-center gap-2">
          <StopMark stop={stop.number} decorative />
          <span className="flex min-w-0 flex-col items-start gap-1">
            <button type="button" aria-label={t('viewer.deadlines.stop', { number: stop.number, name: stop.name })} aria-expanded={open} aria-controls={open ? detailsId : undefined}
              className="rounded-sm text-left text-sky-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{stop.name}</button>
            {columns.arrival ? <DeadlineText stop={stop} /> : null}
          </span>
        </span>
      </th>
      {columns.arrival ? (
        <td className={NUMBER_CELL}>
          <span className="inline-flex items-center gap-1.5">
            {stop.eta ? <span className={NUMBER}>{format.time(stop.eta)}</span> : <span className={MUTED}>{t('viewer.stopTimes.noArrival')}</span>}
            {columns.unloading ? null : chevron}
          </span>
        </td>
      ) : null}
      {columns.unloading ? (
        <td className={NUMBER_CELL}>
          <span className="inline-flex items-center gap-1.5">
            {entry ? <span className={NUMBER}>{t('plannerPhysics.unloadTime.value', { duration: formatRoundedDuration(entry.seconds, t, format) })}</span>
              : <span className={MUTED}>{t('viewer.stopTimes.noPackages')}</span>}
            {chevron}
          </span>
        </td>
      ) : null}
    </tr>
    {open ? (
      <tr id={detailsId}>
        <td colSpan={1 + Number(columns.arrival) + Number(columns.unloading)} className="pb-2 pl-7.5">
          <ul className={cn('m-0 flex list-none flex-col gap-0.5 p-0 tabular-nums', MUTED)}>
            {stop.eta ? <li>{t('viewer.deadlines.eta', { time: format.time(stop.eta), date: format.date(stop.eta) })}</li> : null}
            {stop.deadline ? <li>{t('viewer.stopTimes.deadline', { time: format.time(stop.deadline), date: format.date(stop.deadline) })}</li> : null}
            {entry ? <li>{t('viewer.stopTimes.unload', { count: entry.count, duration: formatDuration(entry.seconds, t, format) })}</li> : null}
            {entry && entry.moved > 0 ? <li>{t('plannerPhysics.unloadTime.moved', { count: entry.moved })}</li> : null}
          </ul>
        </td>
      </tr>
    ) : null}
  </>
}

/** Mức hạn bằng chữ dưới tên điểm. Điểm có hạn mà chưa có giờ đến thì chưa biết mức hạn: ô giờ đến đã nói vậy, ở đây không ghi gì. */
export function DeadlineText({ stop }: { stop: SceneStop }) {
  const t = useT()
  if (stop.deadlineStatus) {
    return <GlassChip tone={DEADLINE_TONE[stop.deadlineStatus]} size="tag" className="h-auto min-h-6 text-body-lg whitespace-normal xl:h-5 xl:min-h-0 xl:text-note xl:whitespace-nowrap">
      {t(`common.deadlineStatuses.${stop.deadlineStatus}`)}
    </GlassChip>
  }
  return stop.deadline ? null : <span className={MUTED}>{t('viewer.deadlines.noDeadline')}</span>
}
