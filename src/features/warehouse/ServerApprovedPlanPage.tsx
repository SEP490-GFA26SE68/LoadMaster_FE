import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, RefreshCw } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { TouchTopBar } from '@/components/TouchTopBar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { TouchAssistant } from '@/features/marketing/assistant/TouchAssistant'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { fetchServerApprovedPlan } from './warehouse-server-api'
import { serverLoadingView } from './server-loading'
import { ServerPlanPreview } from './ServerPlanPreview'
import { ServerPlanPackageList } from './ServerPlanPackageList'
import { ServerPositionGuide } from './ServerPositionGuide'
import { ServerGuideConfirmation } from './ServerGuideConfirmation'
import { previewGeometryKey } from './warehouse-position-guide'
import type { ServerLoadingSession } from './warehouse-dto'

export function ServerApprovedPlanPage({ tripId }: { tripId: string }) {
  const t = useT()
  const [writing, setWriting] = useState(false)
  const [openedAt] = useState(() => Date.now())
  const query = useQuery({
    queryKey: ['warehouse', 'server', 'approved-plan', tripId],
    queryFn: () => fetchServerApprovedPlan(tripId),
    staleTime: 0, retry: false, refetchIntervalInBackground: false,
    refetchInterval: (q) => writing || q.state.status === 'error' || Date.now() - openedAt > 20 * 60_000 ? false : 10_000,
  })
  const state = (['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] as const).find((value) => value === query.data?.executionStatus)
  const stateLabel = state ? t(`serverWarehouse.guide.states.${state}`) : null
  return <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-app text-body-lg text-ink-strong">
    <TouchTopBar
      leading={<Button asChild variant="skySolid" size="touch" className="w-14 flex-none px-0"><Link to="/kho" aria-label={t('warehouse.backToList')}><ChevronLeft className="size-7" strokeWidth={2} aria-hidden /></Link></Button>}
      assistant={<TouchAssistant />}
      trailing={<Button variant="skySolid" size="touch" disabled={query.isFetching || writing} onClick={() => void query.refetch()}><RefreshCw strokeWidth={2} aria-hidden />{t('serverWarehouse.guide.refresh')}</Button>}
    >
      <h1 className="m-0 min-w-0 font-display text-h2 leading-6 font-bold text-balance text-sky-text font-stretch-106%">{query.data?.code ?? t('serverWarehouse.guide.sceneTitle')}</h1>
      {stateLabel ? <span className="text-sky-text-2">{stateLabel}</span> : null}
    </TouchTopBar>
    {query.isError ? <main className="grid min-h-0 flex-1 place-items-center overflow-y-auto p-4">
        <Card role="alert" className="w-full max-w-200">
          <EmptyState mascot="error" className="[&_span+span]:text-body-lg" title={t('serverWarehouse.guide.loadErrorTitle')} description={dataErrorMessage(query.error, t)} />
        </Card>
      </main> :
      query.data ? <PlanView tripId={tripId} session={query.data} fetching={query.isFetching || writing} setWriting={setWriting}
        refresh={async () => {
          const result = await query.refetch({ throwOnError: true })
          if (!result.data) throw new Error('Missing warehouse session')
          return result.data
        }} /> :
        <main role="status" className="grid flex-1 place-items-center">{t('warehouse.loading')}</main>}
  </div>
}

function PlanView({ tripId, session, fetching, setWriting, refresh }: {
  tripId: string; session: ServerLoadingSession; fetching: boolean
  setWriting: (value: boolean) => void; refresh: () => Promise<ServerLoadingSession>
}) {
  const t = useT()
  const geometryKey = useMemo(() => previewGeometryKey(session), [session])
  // Outcome updates preserve inspection. A plan/execution/geometry change requires explicit review.
  const identity = JSON.stringify([session.loadPlanId, session.executionId, geometryKey])
  const [review, setReview] = useState({ identity, accepted: true })
  if (review.identity !== identity) setReview({ identity, accepted: false })
  const [selection, setSelection] = useState({ geometryKey, id: null as string | null, changed: false })
  if (selection.geometryKey !== geometryKey) setSelection({ geometryKey, id: null, changed: true })
  const selectedId = selection.geometryKey === geometryKey ? selection.id : null
  const selected = session.placements.find((p) => p.id === selectedId)
  const view = serverLoadingView(session)
  const actualNext = session.executionStatus === 'IN_PROGRESS' && !session.completed ? view.current : undefined
  return <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1fr)_26rem] lg:overflow-hidden">
    <div className="flex min-h-120 min-w-0 flex-col gap-3 lg:overflow-y-auto">
      {selection.changed ? <p role="status" className="m-0 rounded-lg border border-border bg-bg p-3">{t('serverWarehouse.guide.planChanged')}</p> : null}
      <ServerPlanPreview session={session} selectedId={selectedId} onSelect={(id) => setSelection({ ...selection, id })} />
    </div>
    <aside className="flex min-h-0 flex-col gap-4 lg:overflow-y-auto">
      <section className="rounded-lg border border-border bg-bg p-4">
        <h2 className="m-0 text-h3 font-semibold">{t('serverWarehouse.guide.selection')}</h2>
        <p className="my-2">{t('serverWarehouse.guide.backendProgress', { count: view.done, total: view.total })}</p>
        <p className="my-2">{session.stagingRequired && !session.stagingComplete ? t('serverWarehouse.guide.stagingFirst') : actualNext ? t('serverWarehouse.guide.actualNext', { code: actualNext.packageCode ?? actualNext.name, step: actualNext.sequence }) : t('serverWarehouse.guide.noNext')}</p>
        <Button variant="secondary" size="touch" aria-pressed={selectedId === null} onClick={() => setSelection({ ...selection, id: null })}>{t('serverWarehouse.guide.allPackages')}</Button>
      </section>
      {review.identity !== identity || !review.accepted ? <section role="status" className="rounded-lg border border-border bg-bg p-4">
        <p>{t('serverWarehouse.guide.sessionChanged')}</p>
        <Button size="touch" onClick={() => setReview({ identity, accepted: true })}>{t('serverWarehouse.guide.reviewSession')}</Button>
      </section> : <ServerGuideConfirmation key={identity} tripId={tripId} session={session} fetching={fetching} refresh={refresh} setWriting={setWriting} />}
      <Button asChild variant="secondary" size="touch"><Link to={session.executionId ? '/kho?chuyen=' + encodeURIComponent(tripId) : '/kho'}>{t(session.executionId ? 'serverWarehouse.guide.backToExecution' : 'serverWarehouse.guide.startFromList')}</Link></Button>
      {selected ? <ServerPositionGuide box={session.box} placement={selected} /> : null}
      <ServerPlanPackageList key={geometryKey} session={session} selectedId={selectedId} onSelect={(id) => setSelection({ ...selection, id })} />
    </aside>
  </main>
}
