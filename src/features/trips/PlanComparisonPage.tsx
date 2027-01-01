import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useCan } from '@/features/auth/useCan'
import { usePreloadPlanner } from '@/features/viewer3d/usePreloadPlanner'
import { useT } from '@/lib/i18n'
import { BackendRouteComparePage } from './BackendRouteComparePage'
import { BackendRunComparisonPage } from './BackendRunComparisonPage'
import { CandidateComparison } from './CandidateComparison'
import { PlanCompareEmpty } from './PlanCompareEmpty'
import { PlanCompareHero } from './PlanCompareHero'
import { PlanCompareSkeleton } from './PlanCompareSkeleton'
import { revisionCards } from './revision-comparison'
import { RevisionComparison } from './RevisionComparison'
import { TRIPS_CAPABILITIES } from './trips-capabilities'
import { useRunComparisonQuery } from './usePlanCompareQuery'
import { useTripDetailQuery, useTripRevisionsQuery } from './useTripsQuery'

/** Tham số URL chọn lần chạy để so ba phương án ứng viên của nó (FE-5b-06). */
const RUN_PARAM = 'lan-chay'

/**
 * So sánh phương án `/chuyen/:tripId/so-sanh`. Có `?lan-chay=<mã lần chạy>` (FE-5b-06, D-77) thì là ba phương án ứng viên của lần chạy
 * đó — ba thẻ A · B · C, bảng chỉ số, mức hạn các điểm một lần (`CandidateComparison`); màn Thiết lập tối ưu mở thẳng vào đây khi chạy xong.
 * Không có thì là mọi phương án đã lưu của chuyến như D-37 (`SavedPlansView`). Nhóm `trips` nối backend thì là các phương án của
 * máy chủ (`BackendRunComparisonPage`).
 */
export function PlanComparisonPage() {
  usePreloadPlanner()
  const [searchParams] = useSearchParams()
  if (TRIPS_CAPABILITIES.backend && searchParams.get('tuyen')) return <BackendRouteComparePage />
  return TRIPS_CAPABILITIES.backend ? <BackendRunComparisonPage /> : <StorePlanComparisonPage />
}

function StorePlanComparisonPage() {
  const { tripId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const runId = searchParams.get(RUN_PARAM)
  return runId === null ? <SavedPlansView tripId={tripId} /> : <RunComparisonView tripId={tripId} runId={runId} />
}

function RunComparisonView({ tripId, runId }: { tripId: string; runId: string }) {
  const t = useT()
  const query = useRunComparisonQuery(tripId, runId)
  const detail = useTripDetailQuery(tripId)
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PlanCompareHero tripId={tripId} detail={detail.data} runPlans={query.data?.run ? query.data.run.plans?.length ?? 0 : undefined} loading={query.isPending || detail.isPending} />
      {query.isPending ? (
        <div className="min-h-0 flex-1 overflow-hidden px-shell py-6"><PlanCompareSkeleton kind="run" /></div>
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-4 px-shell py-6">
          <span className="text-body-lg font-semibold">{t('trips.compare.errorTitle')}</span>
          <Button variant="secondary" asChild>
            <Link to="/chuyen">{t('trips.compare.backToTrips')}</Link>
          </Button>
        </div>
      ) : (
        <CandidateComparison tripId={tripId} runId={runId} data={query.data} />
      )}
    </div>
  )
}

/** Mọi phương án đã lưu của chuyến; chưa đủ hai bản thì là trạng thái rỗng dẫn tới Thiết lập tối ưu. */
function SavedPlansView({ tripId }: { tripId: string }) {
  const t = useT()
  const query = useTripRevisionsQuery(tripId)
  // Trạng thái, xe của dải trời — cùng khoá với Chi tiết chuyến nên thường đã có sẵn trong cache
  const detail = useTripDetailQuery(tripId)
  const cards = useMemo(() => (query.data ? revisionCards(query.data.trip, query.data.revisions) : []), [query.data])
  const can = useCan()
  // Chuyến đã sang pha vận hành, hay người xem không được chạy tối ưu (D-45, LM-088): bỏ lối tới Thiết lập tối ưu
  const canRun = query.data?.trip.phase === 'planning' && can('optimization.run')

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PlanCompareHero tripId={tripId} detail={detail.data} revisionCount={query.data ? cards.length : undefined} loading={query.isPending || detail.isPending} />

      {query.isPending ? (
        <div className="min-h-0 flex-1 overflow-hidden px-shell py-6"><PlanCompareSkeleton kind="saved" /></div>
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-4 px-shell py-6">
          <span className="text-body-lg font-semibold">{t('trips.compare.errorTitle')}</span>
          <Button variant="secondary" asChild>
            <Link to="/chuyen">{t('trips.compare.backToTrips')}</Link>
          </Button>
        </div>
      ) : cards.length < 2 ? (
        <PlanCompareEmpty tripId={tripId} cards={cards} canRun={canRun} />
      ) : (
        <RevisionComparison tripId={tripId} cards={cards} canRun={canRun} />
      )}
    </div>
  )
}
