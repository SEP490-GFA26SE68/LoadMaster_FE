import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { VerifyCandidate, VerifyCode, VerifyOutcome } from '@/components/PackageVerify'
import { isApiError } from '@/lib/api-client'
import { dataErrorMessage, useT, type TFunction } from '@/lib/i18n'
import { isMockDbError, type ManualConfirmInput, type MockDbError, type TripLabel } from '@/lib/mock-db'
import type { DeliveryView } from './delivery-progress'
import type { StopDelivery } from './driver-plan'
import { useConfirmUnloadByQrMutation, useConfirmUnloadManuallyMutation, useConfirmUnloadStopMutation, useDriverTripLabelsQuery } from './useDriverQueries'

/**
 * Đối chiếu kiện khi dỡ (LM-104; ba mức từ FE-6-03, D-83) — cách duy nhất ghi một kiện "đã dỡ" (FE-6-06). Kho chỉ nhận kiện của điểm đang giao: quét hoặc gõ đúng mã thì ghi "đã
 * dỡ" kèm cách đối chiếu và hộp ở lại để làm kiện kế tiếp — dòng kết quả nói kiện vừa dỡ; dỡ hết kiện thì hộp tự đóng. Kiện của điểm
 * khác: nói kiện đó thuộc điểm nào, không ghi gì.
 * Nhãn không đọc được: xác nhận tay một kiện chưa dỡ của điểm này kèm lý do — ghi "đã
 * dỡ" kèm xác nhận tay chờ điều phối viên duyệt; còn chờ thì chưa hoàn tất điểm giao được (FE-6-04).
 */
export function useUnloadScan(tripId: string, view: DeliveryView | undefined, stops: readonly StopDelivery[]) {
  const t = useT()
  const labels = useDriverTripLabelsQuery(tripId)
  const scan = useConfirmUnloadByQrMutation(tripId)
  const stopScan = useConfirmUnloadStopMutation(tripId)
  const manual = useConfirmUnloadManuallyMutation(tripId)
  // Khoá đồng bộ của hộp đối chiếu một kiện (nhãn, xác nhận tay) và hộp "Dỡ cả điểm": `isPending` chỉ có ở lần vẽ sau, hai cú bấm cùng một nhịp đều lọt qua nó
  const unloadSent = useRef(false)
  const stopSent = useRef(false)
  const [open, setOpen] = useState(false)
  const [stopOpen, setStopOpen] = useState(false)
  const [result, setResult] = useState<VerifyOutcome | null>(null)
  const [stopResult, setStopResult] = useState<VerifyOutcome | null>(null)

  const labelById = useMemo(() => new Map((labels.data ?? []).map((label) => [label.packageInstanceId, label])), [labels.data])
  // Kiện xác nhận tay được: kiện của điểm này chưa dỡ và khách không từ chối, theo thứ tự dỡ
  const candidates = useMemo(
    () => [
      ...(view?.items ?? []).flatMap(({ item, unloaded, returned }): VerifyCandidate[] =>
        unloaded || returned ? [] : [{ packageInstanceId: item.id, ...(item.label ? { label: item.label } : {}), name: item.name, description: t('driver.item.order', { order: item.unloadingOrder }) }]),
    ],
    [view, t],
  )

  function setOpenState(next: boolean) {
    setResult(null)
    setOpen(next)
  }

  function setStopOpenState(next: boolean) {
    setStopResult(null)
    setStopOpen(next)
  }

  function showError(failure: unknown) {
    setResult({ tone: 'error', message: unloadScanErrorMessage(failure, t, labelById, stops) })
  }

  /** Kho đã ghi kiện `id`: nói kết quả; vừa xong kiện cuối còn chờ dỡ của điểm thì đóng hộp — không còn gì để đối chiếu. */
  function recorded(id: string, waiting: ReadonlySet<string>) {
    const item = view?.items.find((entry) => entry.item.id === id)?.item
    const name = item?.name ?? labelById.get(id)?.name ?? ''
    // Kiện của backend nói bằng mã in trên nhãn (mã tài xế vừa gõ), không bằng mã số nội bộ
    const shown = item?.label ?? id
    setResult({ tone: 'success', message: t('driver.scan.lastUnloaded', { id: shown, name }) })
    if ([...waiting].every((item) => item === id)) setOpenState(false)
  }

  const waitingIds = () => new Set([
    ...(view?.items ?? []).filter((entry) => !entry.unloaded && !entry.returned).map((entry) => entry.item.id),
  ])

  function handleVerify(input: VerifyCode) {
    if (!view || unloadSent.current) return
    unloadSent.current = true
    const waiting = waitingIds()
    setResult(null)
    scan.mutate({ stopNumber: view.stop.number, ...input }, {
      onSuccess: ({ packageInstanceId }) => recorded(packageInstanceId, waiting),
      onError: showError,
      onSettled: () => { unloadSent.current = false },
    })
  }

  function handleStopVerify(input: VerifyCode) {
    if (!view || stopSent.current) return
    stopSent.current = true
    const waiting = waitingIds()
    setStopResult(null)
    stopScan.mutate({ stopNumber: view.stop.number, ...input }, {
      onSuccess: ({ ids }) => {
        if (ids.length > 1) {
          setStopResult({ tone: 'success', message: t('driver.scan.stopUnloaded', { count: ids.length, number: view.stop.number }) })
          if ([...waiting].every((id) => ids.includes(id))) setStopOpenState(false)
          return
        }
        const only = ids[0]
        if (only === undefined) return
        const item = view.items.find((entry) => entry.item.id === only)?.item
        const shown = item?.label ?? only
        const name = item?.name ?? labelById.get(only)?.name ?? ''
        setStopResult({ tone: 'success', message: t('driver.scan.lastUnloaded', { id: shown, name }) })
        if ([...waiting].every((id) => id === only)) setStopOpenState(false)
      },
      onError: (failure) => setStopResult({ tone: 'error', message: unloadScanErrorMessage(failure, t, labelById, stops) }),
      onSettled: () => { stopSent.current = false },
    })
  }

  function handleManual(input: ManualConfirmInput) {
    if (!view || unloadSent.current) return
    unloadSent.current = true
    const waiting = waitingIds()
    setResult(null)
    manual.mutate({ stopNumber: view.stop.number, input }, {
      onSuccess: ({ packageInstanceId }) => {
        toast.warning(t('driver.scan.manualRecorded', { id: labelOf(view, packageInstanceId) }), { description: t('driver.scan.manualRecordedDescription') })
        recorded(packageInstanceId, waiting)
      },
      onError: showError,
      onSettled: () => { unloadSent.current = false },
    })
  }

  return {
    open, setOpen: setOpenState, candidates, result, pending: scan.isPending || manual.isPending, handleVerify, handleManual,
    stopOpen, setStopOpen: setStopOpenState, stopResult, stopPending: stopScan.isPending, handleStopVerify,
  }
}

/** Mã in trên nhãn của kiện `id` ở điểm đang giao (kiện của máy chủ có mã nội bộ là số); không có thì chính `id`. */
export function labelOf(view: DeliveryView | undefined, id: string): string {
  return view?.items.find((entry) => entry.item.id === id)?.item.label ?? id
}

/** Lỗi của backend khi dỡ: câu riêng kèm mã kiện tài xế đã gõ (`params.code`). */
const BACKEND_UNLOAD_ERRORS = {
  UNLOAD_CODE_UNMATCHED: 'driver.backend.codeUnmatched',
  DUPLICATE_UNLOAD: 'driver.backend.alreadyUnloaded',
  WRONG_DELIVERY_STOP: 'driver.backend.wrongStop',
} as const

/**
 * Kiện của điểm khác: câu riêng nêu điểm đúng của kiện; lỗi dỡ của backend: câu riêng kèm mã kiện (backend không nói kiện thuộc điểm
 * nào); lỗi khác dùng câu chung (`dataErrors`, `apiErrors`).
 */
function unloadScanErrorMessage(
  error: unknown,
  t: TFunction,
  labelById: ReadonlyMap<string, TripLabel>,
  stops: readonly StopDelivery[],
): string {
  if (isApiError(error) && Object.hasOwn(BACKEND_UNLOAD_ERRORS, error.code)) {
    const key = BACKEND_UNLOAD_ERRORS[error.code as keyof typeof BACKEND_UNLOAD_ERRORS]
    return t(key, { code: typeof error.params.code === 'string' ? error.params.code : '' })
  }
  // Mã trùng nhiều kiện của điểm: gõ hoặc quét mã riêng của đúng kiện
  if (isApiError(error) && error.code === 'UNLOAD_CODE_AMBIGUOUS') {
    const { code, count } = error.params
    return t('driver.backend.codeAmbiguous', { code: typeof code === 'string' ? code : '', count: typeof count === 'number' ? count : 0 })
  }
  if (isMockDbError(error) && error.code === 'QR_WRONG_STOP') {
    const { packageInstanceId, stopNumber } = (error as MockDbError<'QR_WRONG_STOP'>).params
    return t('driver.scan.wrongStop', {
      id: packageInstanceId,
      name: labelById.get(packageInstanceId)?.name ?? packageInstanceId,
      stop: stopNumber,
      stopName: stops.find((stop) => stop.number === stopNumber)?.name ?? '',
    })
  }
  return dataErrorMessage(error, t)
}
