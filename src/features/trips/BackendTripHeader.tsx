import { Box, ClipboardList, PackageOpen, RefreshCw } from 'lucide-react'
import { Link } from 'react-router'
import { PageHero } from '@/components/PageHero'
import { StatusBadge, TripSubStatusTag } from '@/components/StatusBadge'
import { Button } from '@/components/ui/Button'
import { useCan } from '@/features/auth/useCan'
import { useTripLoadPlansQuery } from '@/features/optimization/useLoadPlansQuery'
import { useFormat, useT } from '@/lib/i18n'
import { plannerPath } from '@/lib/planner-path'
import { backendDateTimeText } from './backend-date-text'
import { backendTripHeadline, type HeadlineAction } from './backend-trip-headline'
import { BackendTripActionsMenu } from './BackendTripActionsMenu'
import { BackendTripDetailStepper } from './BackendTripDetailStepper'
import type { TripDetailApiResponse } from './trips-api'

/**
 * Đầu màn Chi tiết chuyến bản máy chủ: chuyến đang ở đâu (chip trạng thái + dòng phụ của phương án) và việc kế tiếp — nút chính duy nhất
 * của màn (`backendTripHeadline`). Việc ít dùng nằm sau "···". Xe và tài xế ở thẻ "Hàng và xe", không lặp ở đây.
 */
export function BackendTripHeader({ trip, stopCount, loadingCompleted, onAssign }: { trip: TripDetailApiResponse; stopCount: number; loadingCompleted?: boolean; onAssign: () => void }) {
  const t = useT()
  const format = useFormat()
  const can = useCan()
  const { data: plans, isError: plansFailed } = useTripLoadPlansQuery(String(trip.id))
  const headline = backendTripHeadline(
    { status: trip.status, stopCount, plans, plansFailed, loadingCompleted },
    { assign: can('trips.edit'), optimize: can('optimization.run'), approve: can('plans.approve') },
  )
  const setupPath = `/chuyen/${encodeURIComponent(trip.tripCode)}/toi-uu`

  return (
    <PageHero
      crumbs={[
        { label: t('trips.list.title'), to: '/chuyen' },
        { label: trip.tripCode, mono: true },
      ]}
      title={trip.tripName}
      badge={
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge status={trip.status} />
          {headline.sub ? <TripSubStatusTag sub={headline.sub} /> : null}
        </span>
      }
      description={t('serverPlans.headline.departs', { time: backendDateTimeText(trip.departureTime, format), depot: trip.originName })}
      actions={
        <>
          {headline.secondary ? (
            <Button variant="glass" asChild>
              <Link to={setupPath}><RefreshCw strokeWidth={1.5} aria-hidden />{t('serverPlans.headline.reoptimize')}</Link>
            </Button>
          ) : null}
          <BackendTripActionsMenu trip={trip} stopCount={stopCount} />
          {headline.primary ? <PrimaryAction action={headline.primary} tripCode={trip.tripCode} setupPath={setupPath} onAssign={onAssign} /> : null}
        </>
      }
    >
      <div className="pt-3 pb-5">
        <BackendTripDetailStepper trip={trip} loadingCompleted={loadingCompleted} />
      </div>
    </PageHero>
  )
}

function PrimaryAction({ action, tripCode, setupPath, onAssign }: { action: HeadlineAction; tripCode: string; setupPath: string; onAssign: () => void }) {
  const t = useT()
  switch (action.kind) {
    case 'assign':
      return <Button onClick={onAssign}><ClipboardList strokeWidth={1.5} aria-hidden />{t('trips.assign.title')}</Button>
    case 'optimize':
      return <Button asChild><Link to={setupPath}><PackageOpen strokeWidth={1.5} aria-hidden />{t('trips.loadingOptimization.run')}</Link></Button>
    case 'review':
    case 'openPlan':
      return (
        <Button asChild>
          <Link to={plannerPath({ tripId: tripCode, jobId: action.planId })}>
            <Box strokeWidth={1.5} aria-hidden />
            {t(action.kind === 'review' ? 'serverPlans.headline.review' : 'trips.detail.openPlan')}
          </Link>
        </Button>
      )
  }
}
