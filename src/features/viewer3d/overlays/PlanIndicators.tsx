import type { ReactNode } from 'react'
import { RestraintNote } from '@/components/plan-metrics/RestraintNote'
import type { PlanStopMetrics } from '@/domain/plan-metrics'
import type { DeadlineStatus } from '@/domain/routing'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { GlassChip, MUTED, StopMark, type GlassChipTone } from '../panels/scene-ui'
import type { PlanMetricsView } from '../plan-metrics-view'
import type { SceneStop } from '../scene-input'
import { IndicatorCard } from './IndicatorCard'

/** Mức hạn: kịp hạn xanh lá, sát hạn hổ phách, trễ hạn dự kiến đỏ — luôn kèm chữ (như chi tiết chuyến, FE-4b-09). */
const DEADLINE_TONE: Readonly<Record<DeadlineStatus, GlassChipTone>> = { OK: 'ok', AT_RISK: 'warn', MISSED: 'bad' }

function Card({ title, mock, children }: { title: string; mock: boolean; children: ReactNode }) {
  return <IndicatorCard title={title} tag={mock ? 'mock' : undefined}>{children}</IndicatorCard>
}

/** Số mã kiện ghi ra ở thứ tự dỡ của một điểm giao; phần còn lại thành "và n kiện nữa". */
const SHOWN_CODES = 6

/** Câu nói vì sao không có chỉ số, hoặc chỉ số là của bản đã lưu chứ chưa tính phần đang chỉnh tay. */
function MetricsSource({ plan }: { plan: PlanMetricsView }) {
  const t = useT()
  if (plan.absence) return <p className={MUTED}>{t(`planMetrics.none.${plan.absence}`)}</p>
  return plan.savedOnly ? <p className="text-amber-200">{t('planMetrics.savedOnly')}</p> : null
}

/**
 * Chỉ số theo điểm giao ở hộp Chi tiết: mỗi điểm có số kiện, đoạn chiều dài thùng hàng của điểm đang nằm, kiện xa cửa nhất và thứ tự dỡ;
 * dòng cuối nói hàng các điểm có nằm chung chiều dài thùng không. Phương án không có chỉ số thì chỉ có câu nói vì sao.
 */
export function StopMetricsPanel({ plan, stops, isMockResult }: { plan: PlanMetricsView; stops: readonly SceneStop[]; isMockResult: boolean }) {
  const t = useT()
  const format = useFormat()
  const { metrics } = plan
  return (
    <Card title={t('planMetrics.stops.title')} mock={metrics !== null && isMockResult}>
      <MetricsSource plan={plan} />
      {metrics ? <>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {metrics.stops.map((stop) => (
            <li key={stop.stop} data-stop-metrics={stop.stop} className="flex items-start gap-2">
              <StopMark stop={stop.stop} decorative />
              <StopLines stop={stop} name={stops.find(({ number }) => number === stop.stop)?.name ?? ''} />
            </li>
          ))}
        </ul>
        <p className={MUTED}>
          {metrics.stopOverlapCm > 0
            ? t('planMetrics.stops.overlap', { length: format.length(metrics.stopOverlapCm) })
            : t('planMetrics.stops.noOverlap')}
        </p>
      </> : null}
    </Card>
  )
}

function StopLines({ stop, name }: { stop: PlanStopMetrics; name: string }) {
  const t = useT()
  const format = useFormat()
  const { unloadOrder } = stop
  const codes = unloadOrder?.slice(0, SHOWN_CODES).join(', ')
  const rest = (unloadOrder?.length ?? 0) - SHOWN_CODES
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-sky-text">{t('planMetrics.stops.stop', { number: stop.stop, name })}</span>
      <span className={MUTED}>{t('planMetrics.stops.packages', { count: stop.packageCount })} · {format.weight(stop.weightKg)}</span>
      <span className={MUTED}>{t('planMetrics.stops.range', { start: format.length(stop.startXCm), end: format.length(stop.endXCm) })}</span>
      <span className={MUTED}>{t('planMetrics.stops.farthest', { distance: format.length(stop.farthestFromDoorCm) })}</span>
      <span className={cn('wrap-anywhere', MUTED)}>
        {codes === undefined
          ? t('planMetrics.stops.noUnloadOrder')
          : t('planMetrics.stops.unloadOrder', { codes: rest > 0 ? t('planMetrics.stops.unloadMore', { codes, count: rest }) : codes })}
      </span>
    </div>
  )
}

/**
 * Cảnh báo ổn định khi phanh gấp và vào cua ở hộp Chi tiết: hai số riêng (dễ đổ, dễ trượt) kèm giả định của phép tính. Chỉ là cảnh báo để
 * chèn buộc, không chặn duyệt; phương án chưa được kiểm thì nói vậy, không ghi 0.
 */
export function RestraintPanel({ plan, isMockResult }: { plan: PlanMetricsView; isMockResult: boolean }) {
  const t = useT()
  const restraint = plan.metrics?.restraint ?? null
  return (
    <Card title={t('planMetrics.restraint.title')} mock={restraint !== null && isMockResult}>
      <MetricsSource plan={plan} />
      {plan.metrics && !restraint ? <p className={MUTED}>{t('planMetrics.restraint.unavailable')}</p> : null}
      {restraint ? <>
        {restraint.looseCount === 0 ? <p className="font-semibold text-sky-text">{t('planMetrics.restraint.none')}</p> : (
          <ul className="m-0 flex list-none flex-col gap-1 p-0 font-semibold">
            <li data-tip-count={restraint.tipCount} className={restraint.tipCount > 0 ? 'text-amber-200' : 'text-sky-text'}>
              {t('planMetrics.restraint.tip', { count: restraint.tipCount })}
            </li>
            <li data-slide-count={restraint.slideCount} className={restraint.slideCount > 0 ? 'text-amber-200' : 'text-sky-text'}>
              {t('planMetrics.restraint.slide', { count: restraint.slideCount })}
            </li>
          </ul>
        )}
        <RestraintNote restraint={restraint} className={MUTED} />
      </> : null}
    </Card>
  )
}

/**
 * Mức hạn của từng điểm giao ở hộp Chi tiết (FE-5b-07): giờ đến dự kiến và mức hạn theo tuyến đã tối ưu của chuyến (kết quả của mock
 * tối ưu tuyến, kèm MOCK RESULT; `mock={false}` khi giờ đến do máy chủ tính). Điểm không có hạn ghi rõ là không có hạn; chuyến chưa tối
 * ưu tuyến thì chỉ có một câu, không có giờ nào.
 */
export function DeadlinePanel({ stops, mock = true }: { stops: readonly SceneStop[]; mock?: boolean }) {
  const t = useT()
  const format = useFormat()
  const routed = stops.some((stop) => stop.eta !== undefined)
  return (
    <Card title={t('viewer.deadlines.title')} mock={routed && mock}>
      {routed ? (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {stops.map((stop) => (
            <li key={stop.number} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <StopMark stop={stop.number} decorative />
              <span className="min-w-0 flex-1 text-sky-text">{t('viewer.deadlines.stop', { number: stop.number, name: stop.name })}</span>
              {stop.deadlineStatus
                ? <GlassChip tone={DEADLINE_TONE[stop.deadlineStatus]} size="tag">{t(`common.deadlineStatuses.${stop.deadlineStatus}`)}</GlassChip>
                : <span className={MUTED}>{t('viewer.deadlines.noDeadline')}</span>}
              {stop.eta ? <span className={cn('w-full pl-7.5 tabular-nums', MUTED)}>{t('viewer.deadlines.eta', { time: format.time(stop.eta), date: format.date(stop.eta) })}</span> : null}
            </li>
          ))}
        </ul>
      ) : <p className={MUTED}>{t('viewer.deadlines.noRoute')}</p>}
    </Card>
  )
}
