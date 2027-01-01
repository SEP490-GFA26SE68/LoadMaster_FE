import { useRef } from 'react'
import { toast } from 'sonner'
import { dataErrorMessage, useT } from '@/lib/i18n'
import type { DeliveryView } from './delivery-progress'
import type { IssueFormValues } from './issue-form.schema'
import { useArriveMutation, useCompleteStopMutation, useReportIssueMutation, useStartDeliveryMutation } from './useDriverQueries'
import { labelOf } from './useUnloadScan'

/**
 * Thao tác của tài xế ở điểm giao (LM-087, FE-6-06), ghi thẳng vào kho (D-47): xuất phát, "Đã đến", báo sự cố, hoàn tất điểm (sau hộp
 * hỏi lại `CompleteStopDialog`) — dỡ hàng đi qua hộp đối chiếu (`useUnloadScan`). Màn cảm ứng không bật toast thành công khi chính màn
 * đã cho thấy kết quả (banner giờ đến, dòng kiện, bước kế tiếp): chỉ ghi lỗi (lỗi của kho) và cảnh báo khách từ chối mới có toast.
 */
export function useDeliveryStop(tripId: string, view: DeliveryView | undefined) {
  const t = useT()
  const start = useStartDeliveryMutation(tripId)
  const arrival = useArriveMutation(tripId)
  const report = useReportIssueMutation(tripId)
  const complete = useCompleteStopMutation(tripId)
  // Khoá đồng bộ: `isPending` chỉ có ở lần vẽ sau, hai cú bấm cùng một nhịp đều lọt qua nó
  const startSent = useRef(false)
  const arrivalSent = useRef(false)
  const reportSent = useRef(false)
  const completeSent = useRef(false)

  function showError(error: unknown) {
    toast.error(dataErrorMessage(error, t))
  }

  function startDelivery() {
    if (startSent.current) return
    startSent.current = true
    void start.mutateAsync().catch(showError).finally(() => { startSent.current = false })
  }

  /** Ghi giờ đến điểm đang giao: từ lúc này mới dỡ hàng được. */
  function arrive() {
    if (view?.mode !== 'delivering' || arrivalSent.current) return
    arrivalSent.current = true
    const number = view.stop.number
    void arrival.mutateAsync(number).catch(showError).finally(() => { arrivalSent.current = false })
  }

  /** `true` khi kho đã ghi sự cố. */
  async function reportIssue({ packageInstanceId, kind, note }: IssueFormValues): Promise<boolean> {
    if (!view || reportSent.current) return false
    reportSent.current = true
    try {
      await report.mutateAsync({ stopNumber: view.stop.number, packageInstanceId, kind, note })
      toast.warning(t('driver.issue.recorded', { id: labelOf(view, packageInstanceId) }), { description: t('driver.issue.recordedDescription') })
      return true
    } catch (error) {
      showError(error)
      return false
    } finally {
      reportSent.current = false
    }
  }

  /** `true` khi kho đã hoàn tất điểm đang giao; lỗi thì toast và `false` — hộp hỏi lại giữ nguyên. Không có toast thành công: màn sang điểm kế tiếp. */
  async function completeStop(): Promise<boolean> {
    if (!view || completeSent.current) return false
    completeSent.current = true
    try {
      await complete.mutateAsync(view.stop.number)
      return true
    } catch (error) {
      showError(error)
      return false
    } finally {
      completeSent.current = false
    }
  }

  return {
    startDelivery,
    starting: start.isPending,
    arrive,
    arriving: arrival.isPending,
    reportIssue,
    reporting: report.isPending,
    completeStop,
    completing: complete.isPending,
  }
}
