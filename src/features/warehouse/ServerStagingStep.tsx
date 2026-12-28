import { Hourglass, ScanLine } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { PackageVerify, type VerifyCode, type VerifyOutcome } from '@/components/PackageVerify'
import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { packageText } from '@/lib/package-name'
import type { ManualConfirmInput } from '@/lib/mock-db'
import { MissingPackageDialog } from './MissingPackageDialog'
import { placementLabel, serverStagingView, type ServerStagingRow } from './server-loading'
import { StagingList } from './StagingList'
import { StepHeader } from './StepHeader'
import { useReportServerShortageMutation, useStageServerPackageManuallyMutation, useStageServerPackageMutation } from './useServerWarehouseQuery'
import { codeMatches, type ServerLoadingSession } from './warehouse-server-api'

/**
 * Bước Soạn hàng của phiên bản máy chủ — như bản kho mẫu (`StagingStepPage`): kho đưa mọi kiện của phương án vào khu chờ và đối chiếu từng
 * kiện, không cần thứ tự (quét QR, gõ mã, hoặc xác nhận tay chờ điều phối viên duyệt). Mỗi kiện chưa soạn có "Báo thiếu": máy chủ ghi báo
 * thiếu, điều phối viên quyết tìm tiếp hay bỏ kiện ở Chi tiết chuyến. Soạn đủ thì máy chủ cho xếp và màn tự sang bước Xếp.
 *
 * `/kho` nằm trong `AppShell`: gốc flex chiếm phần chiều cao còn lại để nút đối chiếu neo đáy, vùng `main` cuộn bằng
 * lăn chuột.
 */
export function ServerStagingStep({ tripId, session }: { tripId: string; session: ServerLoadingSession }) {
  const t = useT()
  const format = useFormat()
  const view = serverStagingView(session)
  const stage = useStageServerPackageMutation(tripId)
  const stageManually = useStageServerPackageManuallyMutation(tripId)
  const report = useReportServerShortageMutation(tripId)
  // Khoá đồng bộ: `isPending` chỉ có ở lần vẽ sau, hai cú bấm cùng một nhịp đều lọt qua nó
  const stageSent = useRef(false)
  const reportSent = useRef(false)
  const [verifying, setVerifying] = useState(false)
  const [result, setResult] = useState<VerifyOutcome | null>(null)
  const [target, setTarget] = useState<ServerStagingRow | null>(null)
  const pending = stage.isPending || stageManually.isPending

  function handleVerifyOpen(next: boolean) {
    setResult(null)
    setVerifying(next)
  }

  function handleVerify({ method, code }: VerifyCode) {
    const placement = session.placements.find((item) => item.packageId !== null && codeMatches(item, code, method))
    if (placement?.packageId == null) {
      setResult({ tone: 'error', message: t('serverWarehouse.staging.codeUnknown', { code: code.trim() }) })
      return
    }
    if (stageSent.current) return
    stageSent.current = true
    const label = placementLabel(placement)
    stage.mutate({ packageId: placement.packageId, method, code }, {
      // Kiện rời danh sách chưa soạn và số đã soạn tăng ngay trên màn: không toast thành công
      onSuccess: ({ alreadyStaged }) => setResult({
        tone: 'success',
        message: t(alreadyStaged ? 'warehouse.staging.alreadyStaged' : 'warehouse.staging.lastStaged', { package: packageText(label, placement.name) }),
      }),
      onError: (error) => setResult({ tone: 'error', message: dataErrorMessage(error, t) }),
      onSettled: () => { stageSent.current = false },
    })
  }

  function handleManual({ packageInstanceId, reason, note }: ManualConfirmInput) {
    const placement = session.placements.find((item) => item.id === packageInstanceId)
    if (placement?.packageId == null || stageSent.current) return
    stageSent.current = true
    stageManually.mutate({ packageId: placement.packageId, input: { reason, note } }, {
      onSuccess: () => {
        setVerifying(false)
        toast.warning(t('warehouse.staging.manualRecorded', { id: placementLabel(placement) }), { description: t('serverWarehouse.staging.manualDescription') })
      },
      onError: (error) => setResult({ tone: 'error', message: dataErrorMessage(error, t) }),
      onSettled: () => { stageSent.current = false },
    })
  }

  function handleShortage() {
    const row = target
    if (row?.placement.packageId == null || reportSent.current) return
    reportSent.current = true
    const label = placementLabel(row.placement)
    report.mutate(row.placement.packageId, {
      onSuccess: () => {
        setTarget(null)
        toast.warning(t('warehouse.staging.shortageRecorded', { id: label }), { description: t('warehouse.staging.shortageRecordedDescription') })
      },
      onError: (error) => toast.error(dataErrorMessage(error, t)),
      onSettled: () => { reportSent.current = false },
    })
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-app text-body-lg">
      <StepHeader
        label={t('warehouse.staging.step')}
        progressLabel={t('warehouse.staging.progress')}
        step={view.staged}
        totalSteps={view.total}
        recorded={view.staged}
        tripId={tripId}
        code={session.code}
      />
      {view.openShortages > 0 ? (
        <p role="status" className="m-0 mx-3 mt-3 flex flex-none items-start gap-3 rounded-lg border border-badge-warning-border bg-badge-warning-bg px-4 py-3 font-medium text-badge-warning-fg">
          <Hourglass className="mt-0.5 size-5 flex-none" strokeWidth={2} aria-hidden />
          {t('warehouse.staging.shortages', { count: view.openShortages })}
        </p>
      ) : null}
      {view.manualPending > 0 ? (
        <p role="status" className="m-0 mx-3 mt-3 flex flex-none items-start gap-3 rounded-lg border border-badge-warning-border bg-badge-warning-bg px-4 py-3 font-medium text-badge-warning-fg">
          <Hourglass className="mt-0.5 size-5 flex-none" strokeWidth={2} aria-hidden />
          {t('serverWarehouse.staging.manualPendingBanner', { count: view.manualPending })}
        </p>
      ) : null}

      <main
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 outline-none"
      >
        <div className="mb-3 flex flex-col gap-1">
          <h1 className="font-display text-h2 font-bold text-ink-strong font-stretch-106%">{t('warehouse.staging.title', { count: format.integer(view.pending.length) })}</h1>
          <p className="m-0 text-pretty text-ink-2">{t('warehouse.staging.hint')}</p>
        </div>
        <StagingList
          items={view.pending.map((row) => ({
            id: row.placement.id,
            code: placementLabel(row.placement),
            name: row.placement.name,
            stop: row.placement.stopSequence,
            stopName: row.placement.stopName ?? null,
            waiting: row.manualPending ? t('serverWarehouse.staging.manualPending') : row.shortage === 'open' ? t('warehouse.staging.reported') : null,
            note: <StagingNote row={row} />,
          }))}
          disabled={report.isPending}
          onReport={(id) => setTarget(view.pending.find((row) => row.placement.id === id) ?? null)}
        />
      </main>

      <div className="flex-none border-t border-border bg-app px-3 py-3">
        <Button variant="primary" className="h-14 w-full gap-3 text-body-lg [&_svg]:size-6" disabled={pending} onClick={() => handleVerifyOpen(true)}>
          <ScanLine strokeWidth={2} />
          {t('warehouse.scan.open')}
        </Button>
      </div>

      <MissingPackageDialog
        placement={target === null ? null : { id: placementLabel(target.placement), name: target.placement.name, stop: target.placement.stopSequence }}
        onOpenChange={(open) => { if (!open) setTarget(null) }}
        onConfirm={handleShortage}
        pending={report.isPending}
      />
      <PackageVerify
        open={verifying}
        onOpenChange={handleVerifyOpen}
        title={t('warehouse.staging.scanTitle')}
        description={t('warehouse.staging.scanDescription', { done: format.integer(view.staged), total: format.integer(view.total) })}
        codeLabel={t('serverWarehouse.session.codeLabel')}
        codeHint={t('serverWarehouse.session.codeHint')}
        onVerify={handleVerify}
        candidates={view.pending.map(({ placement }) => ({
          packageInstanceId: placement.id,
          label: placementLabel(placement),
          name: placement.name,
          description: placement.stopSequence === null ? undefined : t('common.stop', { number: placement.stopSequence }),
        }))}
        onManual={handleManual}
        result={result}
        pending={pending}
      />
    </div>
  )
}

/** Điều kho cần biết về kiện trước khi soạn lại: xác nhận tay bị từ chối, hoặc điều phối viên bảo tìm tiếp. */
function StagingNote({ row }: { row: ServerStagingRow }) {
  const t = useT()
  return (
    <>
      {row.rejectReason === null ? null : (
        <span className="text-pretty font-medium text-badge-warning-fg">{t('serverWarehouse.staging.rejected', { reason: row.rejectReason })}</span>
      )}
      {row.shortage === 'keepSearching' ? <span className="text-pretty text-ink-2">{t('serverWarehouse.staging.keepSearching')}</span> : null}
    </>
  )
}
