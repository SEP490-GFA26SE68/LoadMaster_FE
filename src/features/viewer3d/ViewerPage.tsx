import { createElement, useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/Button'
import { TRIPS_CAPABILITIES } from '@/features/trips/trips-capabilities'
import { useVehicleBodyStyle } from '@/features/vehicle-types/useVehicleTypesQuery'
import { useT } from '@/lib/i18n'
import { useChunk } from '@/lib/useChunk'
import type { BenchmarkSessionProps } from './BenchmarkSession'
import { BackendResultSession } from './BackendPlannerSession'
import { benchmarkSessionChunk } from './benchmark-session-chunk'
import {
  benchmarkBodyStyleFromSearch, benchmarkCountFromSearch, benchmarkObstacleCountFromSearch, benchmarkStopCountFromSearch,
} from './benchmark-url'
import { preloadLoadPlanViewer } from './load-plan-viewer-chunk'
import { PlannerErrorBoundary } from './PlannerErrorBoundary'
import { adaptResult } from './scene-input'
import { usePlanSourceQuery } from './usePlanSourceQuery'
import type { PlanSource } from './viewer-api'
import { ViewerSession } from './ViewerSession'
import { ViewerSkeleton } from './ViewerSkeleton'

/** Three.js tải song song với phương án, không chờ đọc xong phương án mới tải. */
preloadLoadPlanViewer()

/**
 * Xem phương án 3D — toàn màn, không có nav rail (theo bản design). Trang này chỉ chọn nguồn dữ liệu:
 * revision đã lưu của chuyến (LM-030, LM-049), phương án của máy chủ khi nhóm `trips` nối backend, hoặc fixture benchmark khi
 * `?debug&packages=N`.
 */
export function ViewerPage() {
  const [searchParams] = useSearchParams()
  const count = benchmarkCountFromSearch(searchParams.toString())
  const obstacles = benchmarkObstacleCountFromSearch(searchParams.toString()) ?? 0
  const stops = benchmarkStopCountFromSearch(searchParams.toString())
  const body = benchmarkBodyStyleFromSearch(searchParams.toString())
  const { tripId = '' } = useParams()
  // Lỗi lúc vẽ chỉ làm hỏng phiên đang xem: đổi chuyến hay phương án (`?revision=`) là thử vẽ lại
  return <PlannerErrorBoundary key={`${tripId}:${searchParams.get('revision') ?? ''}`} tripId={tripId}>
    {count
      ? <LazyBenchmarkSession count={count} obstacles={obstacles} stops={stops} body={body} />
      : TRIPS_CAPABILITIES.backend ? <BackendResultSession /> : <ResultSession />}
  </PlannerErrorBoundary>
}

/** Fixture đo là gói riêng: người dùng không bao giờ tải nó. */
function LazyBenchmarkSession(props: BenchmarkSessionProps) {
  const Session = useChunk(benchmarkSessionChunk)
  return Session ? createElement(Session, props) : <div className="relative h-dvh bg-canvas-1"><ViewerSkeleton packageCount={props.count} stopCount={0} /></div>
}

/** Phương án đã lưu của chuyến: revision đã duyệt mới nhất, hoặc `?revision=<jobId>`. */
function ResultSession() {
  const { tripId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const t = useT()
  const query = usePlanSourceQuery(tripId, searchParams.get('revision') ?? undefined)
  if (query.isPending) {
    return <div className="relative h-dvh bg-canvas-1"><ViewerSkeleton packageCount={0} stopCount={0} /></div>
  }
  const revision = query.data?.revision
  if (!query.data || !revision) {
    return (
      <div className="flex h-dvh flex-col bg-bg p-8">
        <EmptyState
          mascot={query.isError ? 'error' : 'empty'}
          title={query.isError ? t('viewer.plan.loadErrorTitle') : t('viewer.plan.emptyTitle')}
          description={query.isError ? t('viewer.plan.loadErrorDescription', { tripId }) : t('viewer.plan.emptyDescription')}
          action={<Button variant={query.isError ? 'secondary' : 'primary'} asChild>
            <Link to={query.isError ? '/chuyen' : `/chuyen/${tripId}/toi-uu`}>{query.isError ? t('common.backToTrips') : t('viewer.plan.toSetup')}</Link>
          </Button>}
        />
      </div>
    )
  }
  // Snapshot mới là một phiên mới: draft, lựa chọn, lát cắt và phát lại không mang sang.
  return <LoadedResult key={revision.id} source={{ trip: query.data.trip, revision, packaging: query.data.packaging }} />
}

/** Pha chuyến đọc lại mỗi lần kho trả chuyến (kho bắt đầu xếp là khoá ngay), không thuộc snapshot của revision. */
function LoadedResult({ source }: { source: PlanSource }) {
  const model = useMemo(() => adaptResult(source), [source])
  // Kiểu thân xe đọc theo loại đang gắn với xe lúc này, không theo revision: đổi kiểu ở loại xe là Planner vẽ lại ngay. Chờ lần đọc
  // đầu để khung 3D không dựng xe theo dáng tự chọn rồi đổi dáng ngay sau đó.
  const body = useVehicleBodyStyle(model.vehicle.id)
  if (!body.settled) {
    return <div className="relative h-dvh bg-canvas-1"><ViewerSkeleton packageCount={model.placements.length} stopCount={model.stops.length} /></div>
  }
  return <ViewerSession model={model} phase={source.trip.phase} source={source} vehicleBodyStyle={body.bodyStyle} />
}
