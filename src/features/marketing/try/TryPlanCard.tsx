import { Check } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { PlanThumbnail, type ThumbnailBuild } from '@/components/PlanThumbnail'
import { Badge } from '@/components/ui/Badge'
import { Skeleton } from '@/components/ui/Skeleton'
import type { PlanLabel, PlanObjective } from '@/domain/models'
import { useFormat, useT } from '@/lib/i18n'
import { planMetricText } from '@/lib/plan-metric-rows'
import { cn } from '@/lib/utils'
import { PlanHow } from '../how/PlanHow'
import { Odometer, useRevealMotion } from '../reveal'
import { TRY_BUILD, tryBuildTimeline } from './try-build'
import { TRY_METRICS, type TryOutcome, type TryPlan } from './try-outcome'
import './try.css'

/** Nhãn và số cùng hàng khi vừa, không thì số xuống dòng dưới, vẫn dồn phải: thẻ hẹp nhất rộng khoảng 200 px. */
const ROW = 'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-t border-line-soft py-2'
const LABEL = 'm-0 text-small text-ink-2 pointer-coarse:text-body-lg'
const VALUE = 'm-0 ml-auto flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-right'
const FIGURE = 'font-mono text-body whitespace-nowrap text-ink-strong tabular-nums pointer-coarse:text-body-lg'
/** Vạch giữ chỗ cho số chưa có (trước lần chạy đầu, trong lúc tính): `aria-hidden`, câu ở cột kết quả nói vì sao chưa có. */
const BAR = 'block h-5 w-14 rounded-sm bg-n-100'
const THUMB = 'h-[132px] rounded-md'
/** Mảnh của nhịp dựng (`try.css`); `reveal-piece` để lưới an toàn của trang giới thiệu (focus) đưa thẳng về hình cuối. */
const PIECE = 'reveal-piece'

/** Mốc của một mảnh thành biến CSS (`--drop-at`, `--pop-at`…). */
function at(name: `--${string}`, ms: number): CSSProperties {
  return { [name]: `${Math.round(ms)}ms` } as CSSProperties
}
/** Đầu thẻ: chữ cái lớn và mục tiêu của phương án (`runs.objectives`) — `<h4>` để trình đọc màn hình nhảy giữa các thẻ. */
function PlanHeading({ label, objective, extra }: { label: PlanLabel; objective: PlanObjective; extra?: ReactNode }) {
  const t = useT()
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h4 className="m-0 flex items-baseline gap-2">
        <span aria-hidden className="font-display text-h1 leading-none font-bold text-ink-strong font-stretch-112%">{label}</span>
        <span className="sr-only">{t('landingTry.results.plan', { label })}:</span>
        <span className="text-small font-semibold text-balance text-ink-2 pointer-coarse:text-body-lg">{t(`runs.objectives.${objective}`)}</span>
      </h4>
      {extra}
    </div>
  )
}

/** Thẻ giữ chỗ trong pha "đang tính": phương án này chưa tới lượt, đang được xếp, hay đã xếp xong. */
export type TryPlanStage = 'pending' | 'current' | 'done'

/**
 * Thẻ giữ chỗ của một phương án trước khi có số: đầu thẻ thật, hình và số là vạch. Trong pha "đang tính" (`stage`), thẻ đang được xếp có
 * viền azure và dải sáng chạy ngang trên hình và vạch (`Skeleton`), thẻ đã xếp xong có dấu kiểm cạnh tên (chỉ là hình — danh sách bước ở
 * cột kết quả nói bằng chữ). Dưới 640 px chỉ còn đầu thẻ, không khung — cột kết quả xếp chúng thành hàng chữ: ba khối vạch chồng nhau dài
 * hơn hai màn hình điện thoại mà không nói thêm gì.
 */
export function TryPlanPlaceholder({ label, objective, rows, stage }: {
  label: PlanLabel
  objective: PlanObjective
  rows: readonly string[]
  stage?: TryPlanStage
}) {
  const current = stage === 'current'
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-3 sm:rounded-lg sm:border sm:border-border sm:bg-bg sm:p-4',
        current && 'sm:border-azure-500 sm:ring-2 sm:ring-azure-500/15',
      )}
      data-stage={stage}
    >
      <PlanHeading
        label={label}
        objective={objective}
        extra={stage === 'done' ? <Check aria-hidden strokeWidth={2} className="size-4 text-azure-700" /> : null}
      />
      {current ? <Skeleton className={cn(THUMB, 'hidden sm:block')} /> : <span aria-hidden className={cn(THUMB, 'hidden bg-n-100 sm:block')} />}
      <dl className="m-0 hidden sm:block">
        {rows.map((row) => (
          <div key={row} className={ROW}>
            <dt className={LABEL}>{row}</dt>
            <dd className="m-0">{current ? <Skeleton className="h-5 w-14" /> : <span aria-hidden className={BAR} />}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Mốc chuyển động của một hàng số: lúc số bắt đầu lăn và lúc nhãn "Tốt nhất" bật lên. Không có thì số và nhãn đứng yên. */
type RowMotion = { readonly figureAt: number; readonly bestAt: number }

/**
 * Một hàng số; số tốt nhất in đậm kèm nhãn xám "Tốt nhất" (trung tính, không tô xanh hay đỏ — như màn So sánh). Có `motion` thì số lăn
 * tới số thật (`Odometer`: trình đọc màn hình chỉ nhận số cuối) và nhãn bật lên sau cùng.
 */
function Row({ label, value, best, motion }: { label: string; value: string; best: boolean; motion?: RowMotion }) {
  const t = useT()
  return (
    <div className={ROW}>
      <dt className={LABEL}>{label}</dt>
      <dd className={VALUE}>
        <span className={cn(FIGURE, best ? 'font-semibold' : 'font-normal')}>
          {motion ? <Odometer value={value} delay={motion.figureAt} /> : value}
        </span>
        {best ? (
          <Badge
            shape="tag"
            className={cn('pointer-coarse:text-body-lg', motion && cn('try-pop', PIECE))}
            style={motion ? at('--pop-at', motion.bestAt) : undefined}
          >
            {t('landingStage.plans.best')}
          </Badge>
        ) : null}
      </dd>
    </div>
  )
}

/**
 * Một phương án của lần thử: chữ cái + mục tiêu, hình đẳng cự SVG dựng từ chỗ xếp thật (màu theo điểm giao), rồi các số của chính kết quả
 * — kiện xếp được, chiều dài dùng, chồng lấn điểm giao (chỉ khi hàng có từ hai điểm giao), chiều cao trọng lượng, kiện chưa xếp theo loại
 * kèm lý do; "Tính thế nào?" mở công thức của từng số.
 *
 * Khi chuyển động bật (`useRevealMotion`), thẻ thứ `index` "dựng" lại kết quả theo nhịp của `try-build.ts`: kiện rơi vào chỗ theo thứ tự
 * xếp, vạch mảnh dưới hình chạy theo, số lăn tới số thật, nhãn bật lên sau cùng. Tắt (jsdom, giảm chuyển động) thì thẻ là hình cuối ngay.
 */
export function TryPlanCard({ outcome, plan, index = 0 }: { outcome: TryOutcome; plan: TryPlan; index?: number }) {
  const t = useT()
  const format = useFormat()
  const timeline = useRevealMotion() ? tryBuildTimeline(index, outcome.plans.length) : null
  const metrics = TRY_METRICS.filter((metric) => outcome.multiStop || metric !== 'stopOverlap')
  const motion = (row: number): RowMotion | undefined => (timeline ? { figureAt: timeline.figureAt(row), bestAt: timeline.bestAt } : undefined)
  const build: ThumbnailBuild | undefined = timeline ? { startMs: timeline.startMs, spanMs: TRY_BUILD.fillMs, className: cn('try-drop', PIECE) } : undefined
  return (
    <div role="group" aria-label={t('landingTry.results.plan', { label: plan.id })} className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-bg p-4">
      <PlanHeading label={plan.id} objective={plan.objective} />
      <div className="relative overflow-hidden rounded-md">
        <PlanThumbnail
          revisionId={t('landingTry.results.plan', { label: plan.id })}
          request={outcome.request}
          placements={plan.result.placements}
          totalCount={outcome.totalCount}
          className={THUMB}
          // Số "xếp được" nằm ngay hàng dưới: không lặp lại bằng chữ 11 px đè trên hình
          overlays={false}
          build={build}
        />
        {timeline ? (
          <span
            aria-hidden
            className={cn('try-build-bar', PIECE)}
            style={{ ...at('--build-at', timeline.startMs), ...at('--build-span', timeline.builtMs - timeline.startMs) }}
          />
        ) : null}
      </div>
      <dl className="m-0">
        {metrics.map((metric, row) => (
          <Row
            key={metric}
            label={t(`planMetrics.rows.${metric}`)}
            value={(plan.metrics && planMetricText(plan.metrics, metric, t, format)) ?? '—'}
            best={outcome.best[metric]?.has(plan.id) ?? false}
            motion={motion(row)}
          />
        ))}
      </dl>
      <PlanHow
        request={outcome.request}
        result={plan.result}
        plan={plan.metrics}
        metrics={metrics}
        subject={t('landingTry.results.plan', { label: plan.id })}
        className="-my-2"
      />
      {plan.unplaced.length > 0 ? (
        <div className="flex flex-col gap-1">
          <p className="m-0 text-small font-semibold text-ink-2 pointer-coarse:text-body-lg">{t('landingTry.results.unplacedTitle')}</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {plan.unplaced.map((item) => (
              <li key={`${item.kind}-${item.reason}`} className="text-small text-pretty text-ink-2 pointer-coarse:text-body-lg">
                {t('landingTry.results.unplacedRow', {
                  kind: item.kind + 1,
                  count: format.integer(item.count),
                  // Bản thử coi cửa sau là cả mặt cắt lòng thùng: "không lọt cửa" ở đây là kiện lớn hơn mặt cắt đó
                  reason: item.reason === 'DOOR_TOO_SMALL' ? t('landingTry.results.doorTooSmall') : t(`viewer.unplacedReasons.${item.reason}`),
                })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
