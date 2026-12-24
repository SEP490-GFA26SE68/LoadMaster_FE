import { useState } from 'react'
import { toast } from 'sonner'
import { isApiError } from '@/lib/api-client'
import { useT } from '@/lib/i18n'
import { MockDbError } from '@/lib/mock-db'
import { mergeDraft, moveStop, sameOrder } from './stop-order-draft'
import { useConfirmStopOrderMutation } from './useStopOrderQuery'

const codeOf = (error: unknown) => (isApiError(error) || error instanceof MockDbError ? error.code : null)

/**
 * Thứ tự điểm giao trên màn Chi tiết chuyến, chung cho kho mẫu và máy chủ. Kéo thả và nút mũi tên chỉ đổi bản nháp; "Chốt thứ tự" mới
 * ghi. Đổi thứ tự khi chuyến còn phương án xếp hàng dùng được thì hỏi đúng một lần (`asking`); thứ tự không đổi thì ghi luôn. Lỗi thì bản
 * nháp ở lại nguyên vẹn và không có toast thành công; chuyến không còn sửa được (kho vừa bắt đầu soạn) thì bản nháp bị bỏ.
 */
export function useStopOrder({ tripId, savedIds, hasLivePlan, canEdit }: {
  tripId: string
  savedIds: readonly string[]
  hasLivePlan: boolean
  canEdit: boolean
}) {
  const t = useT()
  const mutation = useConfirmStopOrderMutation(tripId)
  const [draft, setDraft] = useState<readonly string[] | null>(null)
  const [asking, setAsking] = useState(false)
  const [moved, setMoved] = useState<{ id: string; number: number } | null>(null)

  // Đang sắp dở thì chuyến bị khoá: thứ tự nháp không chốt được nữa nên màn về thứ tự đã lưu
  if (!canEdit && draft !== null) {
    setDraft(null)
    setMoved(null)
    setAsking(false)
  }

  const ids = mergeDraft(draft, savedIds)
  const changed = !sameOrder(ids, savedIds)

  // Lệnh chốt đang gửi thì giữ nguyên bản nháp: đổi giữa chừng là màn hiện một thứ tự khác thứ tự đang được lưu
  const arrange = (next: readonly string[]) => {
    if (mutation.isPending) return
    mutation.reset()
    setMoved(null)
    setDraft(next)
  }

  const move = (id: string, delta: -1 | 1) => {
    if (mutation.isPending) return
    const next = moveStop(ids, id, delta)
    arrange(next)
    setMoved({ id, number: next.indexOf(id) + 1 })
  }

  const reset = () => {
    mutation.reset()
    setMoved(null)
    setDraft(null)
  }

  /** `recalculate`: chốt lại đúng thứ tự đang có chỉ để tính giờ đến — báo theo việc tính được hay không. */
  const send = ({ recalculate = false } = {}) => {
    mutation.mutate(ids, {
      onSuccess: (outcome) => {
        setDraft(null)
        setMoved(null)
        setAsking(false)
        if (recalculate) {
          if (outcome.routeAvailable) toast.success(t('stopOrder.recalculated'))
          else toast.warning(t('stopOrder.stillNoRoute'))
          return
        }
        toast.success(
          t('stopOrder.done', { count: outcome.stops.length }),
          outcome.loadPlansMarkedStale ? { description: t('stopOrder.plansStale') } : undefined,
        )
      },
      onError: () => setAsking(false),
    })
  }

  return {
    /** Mã điểm theo thứ tự đang hiện: bản nháp nếu có, không thì thứ tự đã lưu. */
    ids,
    savedIds,
    changed,
    /** Điểm vừa dời bằng nút mũi tên, cho dòng đọc của trình đọc màn hình. */
    moved,
    arrange,
    move,
    reset,
    submit: () => (changed && hasLivePlan ? setAsking(true) : send()),
    recalculate: () => send({ recalculate: true }),
    asking,
    cancel: () => setAsking(false),
    accept: () => send(),
    pending: mutation.isPending,
    error: mutation.error,
    /** Danh sách điểm giao của chuyến vừa đổi ở nơi khác: lệnh chốt bị từ chối, màn đã đọc lại chuyến. */
    outdated: codeOf(mutation.error) === 'STOP_ORDER_INVALID',
    /** Lý do chưa có tuyến của lần chốt vừa rồi; rỗng khi chưa chốt lần nào trên màn này. */
    warnings: mutation.data?.warnings ?? [],
  }
}

export type StopOrder = ReturnType<typeof useStopOrder>
