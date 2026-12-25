import type { ReactNode } from 'react'
import { RestraintNote } from '@/components/plan-metrics/RestraintNote'
import { gt } from '@/domain/geometry'
import { useFormat, useT, type MessageKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { AxleNotChecked } from '../overlays/AxleRows'
import { IndicatorTagChip } from '../overlays/IndicatorCard'
import { DARK_SCOPE, MUTED, StopMark } from '../panels/scene-ui'
import { formatRoundedDuration } from '../operations/handling-format'
import { heaviestAxle, tripTotals } from './drive-panel-facts'
import type { DriveDistance, DriveRoute } from './drive-route'
import { distanceText } from './drive-text'
import type { DriveLeg, DriveRun } from './drive-types'

type Column = { readonly id: string; readonly label: MessageKey; readonly numeric?: boolean }

const STOP: Column = { id: 'stop', label: 'plannerDrive.summary.stop' }
const PACKAGES: Column = { id: 'packages', label: 'plannerDrive.summary.packages', numeric: true }
const MOVED: Column = { id: 'moved', label: 'plannerDrive.summary.moved', numeric: true }
const AT_RISK: Column = { id: 'atRisk', label: 'plannerDrive.summary.atRisk', numeric: true }
const AXLE: Column = { id: 'axle', label: 'plannerDrive.summary.axle', numeric: true }
const LEG: Column = { id: 'leg', label: 'plannerDrive.summary.leg', numeric: true }

/** Đường kẻ giữa hai hàng: khối dọc kẻ ở hàng, dạng bảng kẻ ở ô — ô của hàng dính đáy phải mang theo đường kẻ và nền của nó. */
const ROW = 'block border-t border-glass-dark-border lg:table-row'
const CELL = 'lg:table-cell lg:border-t lg:border-glass-dark-border lg:px-3 lg:py-2'

/** Số và đơn vị của nó luôn cùng một dòng; ô chật thì xuống dòng ở giữa hai phần. */
const KEEP = 'whitespace-nowrap'

/**
 * Một ô: ở màn hẹp hàng thành khối dọc nên ô tự mang nhãn cột, số không vừa cùng dòng với nhãn thì xuống dòng dưới. `role` viết ra vì đổi `display`
 * làm trình duyệt bỏ nghĩa bảng.
 */
function Cell({ column, colSpan, children }: { column: Column; colSpan?: number; children: ReactNode }) {
  const t = useT()
  return <td role="cell" colSpan={colSpan} className={cn('flex flex-wrap items-baseline gap-x-4', CELL, column.numeric && 'lg:text-right')}>
    <span className={cn('lg:hidden', MUTED)}>{t(column.label)}</span>
    <span className={cn('ml-auto text-right', column.numeric && 'font-mono tabular-nums')}>{children}</span>
  </td>
}

/** Km và thời gian chạy: tiêu đề cột đã nói đó là gì nên ô chỉ còn hai số. */
function DistanceCell({ distance: { km, seconds } }: { distance: DriveDistance }) {
  const t = useT()
  const format = useFormat()
  return <><span className={KEEP}>{t('plannerDrive.summary.km', { km: format.decimal(km) })}</span>{' · '}<span className={KEEP}>{formatRoundedDuration(seconds, t, format)}</span></>
}

/** Tải của nhóm trục nặng nhất trên một chặng, vượt giới hạn thì có chữ. */
function AxleCell({ leg }: { leg: DriveLeg }) {
  const t = useT()
  const format = useFormat()
  const heaviest = heaviestAxle(leg.axles)
  if (!heaviest) return null
  const { group, load: { loadKg, limitKg } } = heaviest
  const over = limitKg !== undefined && gt(loadKg, limitKg)
  return <span className={cn('lg:whitespace-nowrap', over && 'text-amber-200')}>
    <span className={cn('mr-1 font-sans', KEEP, !over && MUTED)}>{t(`viewer.axles.groups.${group}`)}</span>{' '}
    <span className={KEEP}>{limitKg === undefined ? t('viewer.axles.loadNoLimit', { load: format.weight(loadKg) })
      : t('viewer.axles.loadOfLimit', { load: format.weight(loadKg), limit: format.weight(limitKg) })}</span>
    {over ? <b className="ml-2 font-sans font-semibold">{t('viewer.axles.over', { over: format.weight(loadKg - limitKg) })}</b> : null}
  </span>
}

/**
 * Tổng kết khi xe giao xong điểm cuối: mỗi điểm một hàng, hàng cuối là cả chuyến — dính đáy khi bảng phải cuộn và nói chuyến có mấy điểm. Cột nào
 * không có nguồn thì bỏ, thay bằng một câu lý do. Hẹp hơn 1.024 px thì mỗi hàng là một khối dọc, từ 768 px xếp hai cột. Đứng ở nửa dưới khung 3D, xe
 * trống vẫn thấy ở trên; con trỏ ở lại nút "Chạy lại" của thanh chạy.
 */
export function DriveSummary({ run: { stops, suggestedOrder }, legs, route, estimated, mockRoute, stale }: {
  run: DriveRun
  legs: readonly (DriveLeg | null)[]
  route: DriveRoute
  estimated: boolean
  mockRoute: boolean
  stale: boolean
}) {
  const t = useT()
  const format = useFormat()
  const first = legs[0] ?? null
  const distances = route.status === 'ready' ? route.legs : null
  const totals = tripTotals(stops, distances)
  const columns = [STOP, PACKAGES, MOVED,
    ...(first && !first.restraint ? [] : [AT_RISK]), ...(first && first.axles.status !== 'computed' ? [] : [AXLE]), ...(distances ? [LEG] : [])]
  const has = (column: Column) => columns.includes(column)
  const pending = t('plannerDrive.computing')
  return <section data-drive-summary tabIndex={0} aria-label={t('plannerDrive.summary.title')}
    className={cn('absolute inset-x-3 bottom-3 z-20 mx-auto max-h-[min(75%,34rem)] max-w-[70rem] overflow-y-auto rounded-xl border border-glass-dark-border bg-panel-dark p-4 text-body-lg motion-safe:animate-[lm-fade-in_250ms_var(--ease-standard)] xl:text-small', DARK_SCOPE)}>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2 className="font-display text-body-lg font-[650] text-sky-text">{t('plannerDrive.summary.title')}</h2>
      <IndicatorTagChip tag={estimated ? 'estimate' : 'mock'} />
      {suggestedOrder ? <span data-drive-suggested className={MUTED}>{t('plannerDrive.suggestedOrder')}</span> : null}
    </div>
    {stale ? <p data-drive-stale className="mt-1 text-amber-200">{t('viewer.plan.staleBanner')}</p> : null}
    <table role="table" className="mt-3 block w-full border-separate border-spacing-0 lg:table">
      <thead role="rowgroup" className="sr-only lg:not-sr-only lg:table-header-group">
        <tr role="row">
          {columns.map((column) => <th key={column.id} role="columnheader" scope="col" className={cn('pb-2 text-left font-semibold lg:px-3', MUTED, column.numeric && 'lg:text-right')}>{t(column.label)}</th>)}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-x-6 lg:table-row-group">
        {stops.map((stop, index) => {
          const leg = legs[index] ?? null
          return <tr key={stop.stopNumber} role="row" data-drive-summary-stop={stop.stopNumber} style={{ animationDelay: `${Math.min(index, 7) * 70}ms` }}
            className={cn('py-2.5 motion-safe:animate-[lm-fade-in_280ms_var(--ease-standard)_both] lg:py-0', ROW)}>
            <th role="rowheader" scope="row" className={cn('flex items-center gap-2 pb-1 text-left font-semibold text-sky-text', CELL)}>
              <span className="flex items-center gap-2"><StopMark stop={stop.stopNumber} />{stop.stopName}</span>
            </th>
            <Cell column={PACKAGES}>{format.integer(stop.order.length)}</Cell>
            <Cell column={MOVED}>{format.integer(stop.movedIds.length)}</Cell>
            {has(AT_RISK) ? <Cell column={AT_RISK}>{leg?.restraint ? <span className={KEEP}>{format.integer(leg.restraint.looseCount)} / {format.integer(leg.onBoard)}</span> : pending}</Cell> : null}
            {has(AXLE) ? <Cell column={AXLE}>{leg ? <AxleCell leg={leg} /> : pending}</Cell> : null}
            {distances ? <Cell column={LEG}>{distances[index] ? <DistanceCell distance={distances[index]} /> : null}</Cell> : null}
          </tr>
        })}
        <tr role="row" data-drive-summary-total className={cn('pt-2.5 font-semibold text-sky-text md:max-lg:col-span-2 lg:sticky lg:-bottom-4 lg:z-10 lg:bg-panel-dark', ROW)}>
          <th role="rowheader" scope="row" className={cn('block pb-1 text-left', CELL)}>{t('plannerDrive.summary.total', { count: stops.length })}</th>
          <Cell column={PACKAGES}>{format.integer(totals.unloaded)}</Cell>
          <Cell column={MOVED}>{format.integer(totals.moved)}</Cell>
          {has(AT_RISK) ? <td role="cell" className={cn('hidden', CELL)} /> : null}
          {has(AXLE) && !totals.distance ? <td role="cell" className={cn('hidden', CELL)} /> : null}
          {totals.distance ? <Cell column={LEG} colSpan={has(AXLE) ? 2 : 1}><DistanceCell distance={totals.distance} /></Cell> : null}
        </tr>
      </tbody>
    </table>
    <div className={cn('mt-3 flex flex-col gap-1', MUTED)}>
      {mockRoute && distances ? <p className="flex items-center gap-2">{t('plannerDrive.summary.leg')}<IndicatorTagChip tag="mock" /></p> : null}
      {distances ? null : <p>{distanceText(route, 0, t, format)}</p>}
      {first?.axles.status === 'unavailable' ? <AxleNotChecked reason={first.axles.reason} /> : null}
      {first?.restraint ? <RestraintNote restraint={first.restraint} /> : first ? <p>{t('planMetrics.restraint.unavailable')}</p> : null}
    </div>
  </section>
}
