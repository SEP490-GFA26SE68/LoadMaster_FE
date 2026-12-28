import { useRef, useState } from 'react'
import { toast } from 'sonner'
import type { VerifyCode, VerifyOutcome } from '@/components/PackageVerify'
import { dataErrorMessage, useT } from '@/lib/i18n'
import type { ManualConfirmInput } from '@/lib/mock-db'
import { placementLabel } from './server-loading'
import {
  useCompleteServerLoadingMutation,
  useConfirmServerPlacementManuallyMutation,
  useConfirmServerPlacementMutation,
  useReportServerDamagedMutation,
} from './useServerWarehouseQuery'
import { codeMatches, type ServerPlacement } from './warehouse-server-api'

/**
 * Lệnh ghi của bước Xếp bản máy chủ (`ServerLoadingSession`) cho kiện của bước hiện tại: đối chiếu bằng nhãn, xác nhận tay, kiện hỏng,
 * hoàn tất xếp. Mỗi lệnh có khoá đồng bộ, nhả khi máy chủ trả lời (cả lỗi): `isPending` chỉ có ở lần vẽ sau, hai cú bấm cùng một nhịp
 * đều lọt qua nó.
 */
export function useServerSessionActions(tripId: string, current: ServerPlacement | undefined) {
  const t = useT()
  const confirm = useConfirmServerPlacementMutation(tripId)
  const complete = useCompleteServerLoadingMutation(tripId)
  const manual = useConfirmServerPlacementManuallyMutation(tripId)
  const damaged = useReportServerDamagedMutation(tripId)
  const verifySent = useRef(false)
  const damagedSent = useRef(false)
  const completeSent = useRef(false)
  const [verifying, setVerifying] = useState(false)
  const [reportingDamage, setReportingDamage] = useState(false)
  const [result, setResult] = useState<VerifyOutcome | null>(null)

  function handleVerifyOpen(next: boolean) {
    setResult(null)
    setVerifying(next)
  }

  function handleVerify({ method, code }: VerifyCode) {
    if (current === undefined) return
    if (!codeMatches(current, code, method)) {
      setResult({ tone: 'error', message: t('serverWarehouse.session.codeUnmatched', { code: code.trim(), name: current.name }) })
      return
    }
    if (verifySent.current) return
    verifySent.current = true
    confirm.mutate({ placementId: current.id, method, code }, {
      // Màn sang kiện kế tiếp ngay (thẻ, thanh tiến độ): không toast thành công; dòng kết quả trong hộp cho trình đọc màn hình
      onSuccess: () => setResult({ tone: 'success', message: t('serverWarehouse.session.confirmed', { name: current.name }) }),
      onError: (error) => setResult({ tone: 'error', message: dataErrorMessage(error, t) }),
      onSettled: () => { verifySent.current = false },
    })
  }

  function handleManual({ reason, note }: ManualConfirmInput) {
    if (current === undefined || verifySent.current) return
    verifySent.current = true
    const label = placementLabel(current)
    manual.mutate({ placementId: current.id, input: { reason, note } }, {
      onSuccess: () => {
        setVerifying(false)
        toast.warning(t('warehouse.scan.manualRecorded', { id: label }), { description: t('warehouse.scan.manualRecordedDescription') })
      },
      onError: (error) => setResult({ tone: 'error', message: dataErrorMessage(error, t) }),
      onSettled: () => { verifySent.current = false },
    })
  }

  function handleDamaged() {
    if (current === undefined || damagedSent.current) return
    damagedSent.current = true
    const label = placementLabel(current)
    damaged.mutate(current.id, {
      onSuccess: (outcome) => {
        setReportingDamage(false)
        if (outcome.outcome === 'replanned') toast.warning(t('warehouse.damaged.replan', { id: label }), { description: t('warehouse.damaged.replanDescription') })
        else toast.warning(t('warehouse.damaged.recorded', { id: label }), { description: t('warehouse.damaged.recordedDescription') })
      },
      onError: (error) => toast.error(dataErrorMessage(error, t)),
      onSettled: () => { damagedSent.current = false },
    })
  }

  function handleComplete() {
    if (completeSent.current) return
    completeSent.current = true
    complete.mutate(undefined, {
      onError: (error) => toast.error(dataErrorMessage(error, t)),
      onSettled: () => { completeSent.current = false },
    })
  }

  // Kiện cuối đã có kết quả: không còn gì để đối chiếu
  if (verifying && current === undefined) setVerifying(false)
  if (reportingDamage && current === undefined) setReportingDamage(false)

  return {
    verifying, handleVerifyOpen, handleVerify, handleManual, result, verifyPending: confirm.isPending || manual.isPending,
    reportingDamage, setReportingDamage, handleDamaged, damagePending: damaged.isPending,
    handleComplete, completing: complete.isPending,
  }
}
