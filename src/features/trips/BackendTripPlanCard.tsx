import { Box } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ThumbnailFrame } from '@/components/PlanThumbnail'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { useTripLoadPlansQuery } from '@/features/optimization/useLoadPlansQuery'
import { DARK_SCOPE, GlassSegmented } from '@/features/viewer3d/panels/scene-ui'
import { useFormat, useT } from '@/lib/i18n'
import { planMetricText } from '@/lib/plan-metric-rows'
import { cn } from '@/lib/utils'
import { featuredRun } from './featured-run'
import { planLabelText } from './run-plan-cards'
import { serverPlanThumbnail } from './server-plan-thumbnail'
import { useRunVehiclesQuery } from './useRunVehiclesQuery'

/** Chỉ số làm nên từng tiêu chí: ô thứ tư của thẻ nói đúng điều phương án đó hơn hai phương án kia. */
const OWN_METRIC = { GON_NHAT: 'usedLength', GOM_DIEM_GIAO: 'stopOverlap', VUNG_NHAT: 'tip' } as const

/**
 * Phương án của lần tối ưu đang dùng, đứng đầu Chi tiết chuyến: hình cách xếp thật, đổi A · B · C ngay tại thẻ, bốn số và lối mở 3D.
 * Chuyến chưa có phương án thì không có thẻ — đầu màn đã có nút việc kế tiếp. Xe đọc lỗi thì chỉ mất hình.
 */
export function BackendTripPlanCard({ tripId, tripCode }: { tripId: string; tripCode: string }) {
  const t = useT()
  const query = useTripLoadPlansQuery(tripId)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const run = useMemo(() => featuredRun(query.data?.plans ?? []), [query.data])
  const vehicles = useRunVehiclesQuery(tripId, run?.jobId ?? '', run?.plans ?? [])
  const plan = run ? (run.plans.find((item) => item.id === chosenId) ?? run.initial) : undefined
  const vehicle = plan && vehicles.data?.get(plan.id)
  const thumbnail = useMemo(() => (plan && vehicle ? serverPlanThumbnail(plan, vehicle) : null), [plan, vehicle])
  if (!run || !plan) return null
  const label = planLabelText(plan)
  // Hàng nút nằm đè lên góc trống của hình từ 640 px; hẹp hơn thì đứng trên hình.
  // Đọc xong mà không dựng được hình (xe lỗi, chỗ xếp thiếu số): hàng nút đứng một mình, không để khung rỗng
  const figure = thumbnail !== null || vehicles.isPending
  // Kiện đã rời mọi điểm giao (chuyến đã huỷ): Planner không vẽ được phương án, nên không mời mở 3D
  const noStop = plan.placements.some((item) => item.stopSequence === null)

  return (
    <Card className="overflow-hidden">
      <section aria-label={t('serverPlans.plans.title')}>
        <div className={cn('relative bg-canvas-1', DARK_SCOPE)}>
          <div className={cn('flex flex-wrap items-start justify-between gap-2', 'p-3', figure && 'z-1 sm:absolute sm:inset-x-3 sm:top-3 sm:p-0')}>
            {run.plans.length > 1 ? (
              <GlassSegmented
                ariaLabel={t('serverPlans.featured.choose')}
                className="flex-wrap"
                itemClassName="min-h-10 text-small pointer-coarse:min-h-14 pointer-coarse:text-body-lg xl:min-h-8"
                options={run.plans.map((item) => ({ value: item.id, label: optionLabel(item, item.planType ? t(`runs.objectives.${item.planType}`) : null) }))}
                value={plan.id}
                onChange={setChosenId}
              />
            ) : <span />}
            {noStop ? null : (
              <Button variant="glass" size="sm" asChild>
                <Link to={`/chuyen/${encodeURIComponent(tripCode)}/phuong-an?revision=${encodeURIComponent(plan.id)}`} aria-label={t('serverPlans.featured.open3dLabel', { label })}>
                  <Box aria-hidden className="size-4" strokeWidth={1.5} />
                  {t('serverPlans.featured.open3d')}
                </Link>
              </Button>
            )}
          </div>
          {figure ? <PlanFigure key={plan.id} plan={plan} thumbnail={thumbnail} /> : null}
        </div>
        {thumbnail && noStop ? (
          <p className="m-0 px-4 pt-4 text-small text-ink-3">{t('serverPlans.featured.noStop')}</p>
        ) : null}
        <PlanFacts plan={plan} />
      </section>
    </Card>
  )
}

const optionLabel = (plan: LoadPlan, objective: string | null) => [planLabelText(plan), objective].filter(Boolean).join(' ')

function PlanFigure({ plan, thumbnail }: { plan: LoadPlan; thumbnail: ReturnType<typeof serverPlanThumbnail> }) {
  const t = useT()
  const format = useFormat()
  const total = plan.placements.length + plan.unplaced.length
  if (!thumbnail) return <div className="h-[260px]" />
  return (
    <ThumbnailFrame
      thumbnail={thumbnail}
      className="h-[260px] sm:pt-12"
      totalCount={total}
      // Số kiện đã có ở ô "Xếp được" ngay dưới; chỉ còn cần nhãn khi hình không vẽ hết kiện
      overlays={thumbnail.boxes.length < thumbnail.placedCount}
      label={t('serverRun.compare.thumbnail', { label: planLabelText(plan), placed: format.integer(plan.placements.length), total: format.integer(total) })}
    />
  )
}

function PlanFacts({ plan }: { plan: LoadPlan }) {
  const t = useT()
  const format = useFormat()
  const total = plan.placements.length + plan.unplaced.length
  const own = plan.planType ? OWN_METRIC[plan.planType] : null
  const ownText = own && plan.metrics ? planMetricText(plan.metrics, own, t, format) : null

  return (
    <dl className="m-0 grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
      <Fact label={t('serverPlans.featured.placed')} value={t('serverPlans.featured.placedOf', { placed: format.integer(plan.placements.length), total: format.integer(total) })}>
        {plan.unplaced.length > 0 ? (
          <span className="text-small font-semibold text-warning">{t('serverPlans.plans.unplaced', { count: plan.unplaced.length })}</span>
        ) : plan.approved && !plan.stale ? <Badge tone="cyan">{t('serverPlans.plans.approved')}</Badge> : null}
      </Fact>
      {plan.volumePercent === null ? null : (
        <Fact label={t('serverPlans.plans.volume')} value={format.percent(plan.volumePercent)}><Meter value={plan.volumePercent} /></Fact>
      )}
      {plan.payloadPercent === null ? null : (
        <Fact label={t('serverPlans.plans.payload')} value={format.percent(plan.payloadPercent)}><Meter value={plan.payloadPercent} /></Fact>
      )}
      {own && ownText ? <Fact label={t(`planMetrics.rows.${own}`)} value={ownText} /> : null}
    </dl>
  )
}

function Fact({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1.5">
      <dt className="text-small text-ink-3">{label}</dt>
      <dd className="m-0 flex w-full flex-col items-start gap-2">
        <span className="font-display text-h2 font-[650] text-ink-strong tabular-nums">{value}</span>
        {children}
      </dd>
    </div>
  )
}

/** Thanh chỉ là hình: con số đã đứng ngay trên nó. */
const Meter = ({ value }: { value: number }) => <div aria-hidden className="w-full"><ProgressBar value={value} grow /></div>
