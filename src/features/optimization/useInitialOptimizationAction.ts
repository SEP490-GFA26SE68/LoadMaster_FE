import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { isApiError } from '@/lib/api-client'
import { createBackendOptimizationJob } from './optimization-api'
import {
  clearOptimizationAction, isDefinitiveRejection, reservedJobId, restoreOptimizationAction, saveOptimizationAction,
  type InitialOptimizationAction, type OptimizationActionScope,
} from './initial-optimization-action'

type Notice = 'uncertain' | 'conflict' | 'storage' | 'rejected' | null

/** Một lần bấm: chạy thường, giữ ghim của một phương án, hay chạy lại với hạt giống mới (không đi cùng giữ ghim). */
export type OptimizationStartOptions = { readonly keepPinsFromPlanId?: string; readonly rerun?: boolean }

/** One mounted instance belongs to exactly one user/company/trip (the screen keys that boundary). */
export function useInitialOptimizationAction(scope: OptimizationActionScope) {
  const [restored] = useState(() => {
    try {
      const action = restoreOptimizationAction(scope)
      return { action, notice: action && (!action.jobId || action.dispatchStatus === 'UNKNOWN') ? 'uncertain' as Notice : null }
    }
    catch { return { action: null, notice: 'storage' as Notice } }
  })
  const [action, setAction] = useState<InitialOptimizationAction | null>(restored.action)
  const [notice, setNotice] = useState<Notice>(restored.notice)
  // Lời từ chối dứt khoát của máy chủ (hết credit, chạy lại không còn được): hành động đã bỏ, màn nói lý do bằng câu của app
  const [rejection, setRejection] = useState<unknown>(null)
  const active = useRef(action)
  const locked = useRef(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  const mutation = useMutation({
    retry: false, // A retry is an explicit action using the immutable snapshot below.
    networkMode: 'always', // Mất mạng thì báo ngay: giữ lại rồi tự gửi khi có mạng là chạy và trừ credit lúc không ai bấm
    mutationFn: ({ snapshot, controller }: { snapshot: InitialOptimizationAction; controller: AbortController }) =>
      createBackendOptimizationJob(snapshot.request.tripId, snapshot.key, controller.signal, snapshot.request.keepPinsFromPlanId, snapshot.request.rerun === true),
    onSuccess: (job, { snapshot, controller }) => {
      if (controller.signal.aborted || active.current?.key !== snapshot.key) return
      const acknowledged = { ...snapshot, jobId: job.job_id, dispatchStatus: job.dispatch_status }
      active.current = acknowledged
      setAction(acknowledged)
      try {
        saveOptimizationAction(scope, acknowledged)
        setNotice(job.dispatch_status === 'UNKNOWN' ? 'uncertain' : null)
      } catch { setNotice('storage') }
    },
    onError: (error, { controller, snapshot }) => {
      if (controller.signal.aborted || active.current?.key !== snapshot.key) return
      const id = reservedJobId(error, scope.tripId)
      if (id !== null) {
        const rejected = { ...snapshot, jobId: id }
        active.current = rejected
        setAction(rejected)
        try { saveOptimizationAction(scope, rejected); setNotice('rejected') }
        catch { setNotice('storage') }
        return // Known reserved job: GET, never POST a replacement.
      }
      if (isDefinitiveRejection(error)) {
        // Máy chủ không tạo job và không giữ khoá: bỏ hành động để lần bấm sau là một hành động mới (khoá mới), không kẹt ở "thử lại"
        clearOptimizationAction(scope, snapshot.key)
        active.current = null
        setAction(null)
        setNotice(null)
        setRejection(error)
        return
      }
      setNotice(isApiError(error) && error.status === 409 ? 'conflict' : 'uncertain')
    },
    onSettled: () => { locked.current = false },
  })

  function submit(snapshot: InitialOptimizationAction) {
    const controller = new AbortController()
    request.current = controller
    locked.current = true // Synchronous, before React renders the pending state.
    setRejection(null)
    mutation.mutate({ snapshot, controller })
  }

  function handleStartNew(resolvedJobId: string | null, options: OptimizationStartOptions = {}) {
    if (locked.current || notice === 'storage') return
    const previous = active.current
    if (previous && (!previous.jobId || previous.jobId !== resolvedJobId)) return
    try {
      const next: InitialOptimizationAction = {
        key: crypto.randomUUID(),
        request: {
          tripId: scope.tripId,
          ...(options.rerun ? { rerun: true as const } : options.keepPinsFromPlanId ? { keepPinsFromPlanId: options.keepPinsFromPlanId } : {}),
        },
      }
      saveOptimizationAction(scope, next) // Persist BEFORE POST, even if the response will be lost.
      active.current = next
      setAction(next)
      setNotice(null)
      submit(next)
    } catch { setNotice('storage') }
  }

  function handleRetry() {
    const snapshot = active.current
    // Once a job is acknowledged, retry means GET/poll in the caller, never another POST.
    if (locked.current || notice === 'storage' || !snapshot || snapshot.jobId) return
    submit(snapshot)
  }

  // Job của hành động có sẵn từ trước khi màn mở: màn không tự mở hộp hay chuyển trang cho lần chạy cũ đã xong
  return { action, notice, rejection, restoredJobId: restored.action?.jobId ?? null, isPending: mutation.isPending, handleStartNew, handleRetry }
}
