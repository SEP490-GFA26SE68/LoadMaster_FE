import { CheckCircle2, PackageX, ScanLine, TriangleAlert } from 'lucide-react'
import { lazy, Suspense, useId, useMemo, useState } from 'react'
import { PackageVerify } from '@/components/PackageVerify'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { isApiError } from '@/lib/api-client'
import { useDoneMoment } from '@/hooks/useDoneMoment'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { DamagedPackageDialog } from './DamagedPackageDialog'
import { placementLabel, restingCount, serverLoadingView } from './server-loading'
import { serverSessionScene } from './server-session-scene'
import { ServerDeviationDialog } from './ServerDeviationDialog'
import { ServerLoadingFinished } from './ServerLoadingFinished'
import { ServerPlacementCard, ServerPlacementList } from './ServerPlacementCard'
import { ServerSessionNotOpen } from './ServerSessionNotOpen'
import { ServerStagingStep } from './ServerStagingStep'
import { StepHeader } from './StepHeader'
import { useServerSessionActions } from './useServerSessionActions'
import { useServerLoadingSessionQuery, useServerWarehouseTripsQuery } from './useServerWarehouseQuery'
import type { ServerLoadingSession as Session } from './warehouse-server-api'
import { WarehouseEmpty } from './WarehouseEmpty'

/** Phiên không còn để mở: chuyến không ở Đang xếp hàng, hoặc máy chủ không thấy phiên xếp của chuyến. */
const UNAVAILABLE_CODES = new Set(['TRIP_NOT_LOADING', 'LOADING_EXECUTION_NOT_FOUND'])

const PositionViewer = lazy(() =>
  import('@/features/viewer3d/PositionViewer').then((m) => ({ default: m.PositionViewer })),
)

/**
 * Phiên xếp `/kho?chuyen=<mã số>` khi nhóm `warehouse` nối backend: kiện theo thứ tự xếp của phương án đã duyệt, đọc lại từ máy chủ ở thiết
 * bị nào cũng được. Phiên có bước soạn hàng thì soạn đủ trước (`ServerStagingStep`). Mỗi kiện: đối chiếu bằng quét QR hoặc mã gõ (màn kiểm
 * mã khớp kiện của bước rồi máy chủ ghi đã xếp), xác nhận tay chờ điều phối viên duyệt, ghi sai lệch vị trí, hoặc "Kiện hỏng"; xong mọi kiện
 * và không còn xác nhận tay chờ duyệt thì "Hoàn tất xếp hàng". Khung 3D vị trí kiện khi máy chủ trả lòng thùng.
 */
export function ServerLoadingSession({ tripId }: { tripId: string }) {
  const t = useT()
  const trips = useServerWarehouseTripsQuery()
  const row = trips.data?.find((entry) => entry.id === tripId)
  // Danh sách việc của kho có đủ mọi chuyến còn phiên; không đọc được danh sách thì cứ hỏi thẳng phiên
  const open = row?.stage === 'loading' || row?.stage === 'loaded'
  const query = useServerLoadingSessionQuery(tripId, open || trips.isError)
  const moment = useDoneMoment(query.data?.completed)
  if (trips.isSuccess && !open) return <ServerSessionNotOpen tripId={tripId} row={row} />
  if (query.isPending) {
    return (
      <div role="status" className="flex min-h-0 min-w-0 flex-1 items-center justify-center gap-2 bg-bg text-body-lg text-text-2"><Spinner />{t('warehouse.loading')}</div>
    )
  }
  if (query.isError) {
    const unavailable = isApiError(query.error) && UNAVAILABLE_CODES.has(query.error.code)
    return (
      <WarehouseEmpty
        tripId={tripId}
        label={row?.code ?? ''}
        mascot={unavailable ? 'warehouseWaiting' : 'error'}
        title={t(unavailable ? 'serverWarehouse.session.unavailableTitle' : 'warehouse.loadErrorTitle')}
        description={dataErrorMessage(query.error, t)}
      />
    )
  }
  const session = query.data
  if (session.completed) return <ServerLoadingFinished tripId={tripId} session={session} moment={moment} />
  if (!session.stagingComplete) return <ServerStagingStep tripId={tripId} session={session} />
  return <SessionView tripId={tripId} session={session} />
}

function SessionView({ tripId, session }: { tripId: string; session: Session }) {
  const t = useT()
  const view = serverLoadingView(session)
  const blockedId = useId()
  const [deviating, setDeviating] = useState(false)
  const current = view.current
  const {
    verifying, handleVerifyOpen, handleVerify, handleManual, result, verifyPending,
    reportingDamage, setReportingDamage, handleDamaged, damagePending, handleComplete, completing,
  } = useServerSessionActions(tripId, current)
  const scene = useMemo(() => serverSessionScene(session), [session])
  const sceneId = current === undefined ? undefined : scene?.sceneIdOf.get(current.id)

  const blocked = session.pendingManual > 0

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-app text-body-lg">
      <StepHeader
        step={view.step}
        totalSteps={view.total}
        recorded={view.done}
        tripId={tripId}
        code={session.code}
        progressLabel={t('serverWarehouse.session.progressLabel', { code: session.code })}
      />
      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto flex w-full max-w-200 flex-col gap-4">
          <p role="status" className="m-0 font-medium text-ink-2">{t('serverWarehouse.session.progress', { done: view.done, total: view.total })}</p>
          {current === undefined ? (
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-bg p-5 shadow-card">
              <p className="m-0 flex items-start gap-3 text-ink-strong">
                <CheckCircle2 className="mt-0.5 size-6 flex-none text-success" strokeWidth={1.5} aria-hidden />
                {t(view.total === 0 ? 'serverWarehouse.session.noPlacements' : 'serverWarehouse.session.allDone')}
              </p>
              {blocked ? (
                <p id={blockedId} className="m-0 flex items-start gap-3 font-medium text-badge-warning-fg">
                  <TriangleAlert className="mt-0.5 size-5 flex-none" strokeWidth={2} aria-hidden />
                  {t('serverWarehouse.session.manualBlocked', { count: session.pendingManual })}
                </p>
              ) : null}
              <Button
                variant="primary"
                size="touch"
                className="h-16 w-full"
                loading={completing}
                disabled={blocked}
                aria-describedby={blocked ? blockedId : undefined}
                onClick={handleComplete}
              >
                {t('serverWarehouse.session.complete')}
              </Button>
            </div>
          ) : (
            <ServerPlacementCard placement={current} step={view.step} total={view.total}>
              {view.currentRejected === null ? null : (
                <p role="status" className="m-0 flex items-start gap-3 rounded-lg border border-badge-warning-border bg-badge-warning-bg px-4 py-3 font-medium text-badge-warning-fg">
                  <TriangleAlert className="mt-0.5 size-5 flex-none" strokeWidth={2} aria-hidden />
                  {view.currentRejected.rejectReason
                    ? t('serverWarehouse.session.manualRejected', { reason: view.currentRejected.rejectReason })
                    : t('serverWarehouse.session.manualRejectedNoReason')}
                </p>
              )}
              <Button variant="primary" size="touch" className="h-16 w-full" onClick={() => handleVerifyOpen(true)}>
                <ScanLine strokeWidth={2} />
                {t('serverWarehouse.session.verify')}
              </Button>
              <Button variant="secondary" size="touch" className="w-full" onClick={() => setDeviating(true)}>
                {t('serverWarehouse.session.deviate')}
              </Button>
              <Button variant="secondary" size="touch" className="w-full" disabled={damagePending} onClick={() => setReportingDamage(true)}>
                <PackageX strokeWidth={2} />
                {t('warehouse.damaged.open')}
              </Button>
            </ServerPlacementCard>
          )}
          {scene !== null && current !== undefined && sceneId !== undefined ? (
            <section aria-label={t('serverWarehouse.session.viewerLabel')} className="h-96 sm:h-120">
              <Suspense fallback={<div role="status" aria-label={t('warehouse.viewerLoading')} className="grid h-full place-items-center rounded-lg bg-canvas-1"><Spinner tone="light" /></div>}>
                <PositionViewer model={scene.model} current={{ id: sceneId, step: current.sequence, stop: current.stopSequence ?? 0 }}
                  vehicleBodyStyle={scene.vehicleBodyStyle} />
              </Suspense>
            </section>
          ) : null}
          <ServerPlacementList rows={view.rows} />
        </div>
      </main>

      {current === undefined ? null : (
        <>
          <PackageVerify
            open={verifying}
            onOpenChange={handleVerifyOpen}
            codeLabel={t('serverWarehouse.session.codeLabel')}
            codeHint={t('serverWarehouse.session.codeHint')}
            title={t('serverWarehouse.session.verifyTitle', { step: view.step })}
            description={t('serverWarehouse.session.verifyDescription')}
            onVerify={handleVerify}
            candidates={[{
              packageInstanceId: current.id,
              label: placementLabel(current),
              name: current.name,
              description: current.stopSequence === null ? undefined : t('common.stop', { number: current.stopSequence }),
            }]}
            onManual={handleManual}
            result={result}
            pending={verifyPending}
          />
          <DamagedPackageDialog
            placement={reportingDamage ? { id: placementLabel(current), name: current.name, stop: current.stopSequence } : null}
            resting={restingCount(session, current)}
            onOpenChange={setReportingDamage}
            onConfirm={handleDamaged}
            pending={damagePending}
          />
          <ServerDeviationDialog key={current.id} tripId={tripId} placement={current} step={view.step} open={deviating} onOpenChange={setDeviating} />
        </>
      )}
    </div>
  )
}
