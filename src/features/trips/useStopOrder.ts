import { useState } from 'react'
import { toast } from 'sonner'
import { isApiError, isUnansweredApiError } from '@/lib/api-client'
import { useT } from '@/lib/i18n'
import { MockDbError } from '@/lib/mock-db'
import { mergeDraft, moveStop, sameOrder } from './stop-order-draft'
import { useConfirmStopOrderMutation, useReadTripAgain } from './useStopOrderQuery'

const codeOf = (error: unknown) => (isApiError(error) || error instanceof MockDbError ? error.code : null)

/** Lệnh chốt đã gửi mà không nhận được câu trả lời. */
type Unanswered = {
  /** Thứ tự đã gửi. */
  ids: readonly string[]
  recalculate: boolean
  hadPlan: boolean
  reading: 'now' | 'done' | 'failed'
  /** Đã đọc thấy chuyến mang đúng thứ tự này. */
  landed: boolean
}

/**
 * Thứ tự điểm giao trên màn Chi tiết chuyến, chung cho kho mẫu và máy chủ. Kéo thả và nút mũi tên chỉ đổi bản nháp; "Chốt thứ tự" mới
 * ghi. Đổi thứ tự khi chuyến còn phương án xếp hàng dùng được thì hỏi đúng một lần (`asking`); thứ tự không đổi thì ghi luôn. Lỗi thì bản
 * nháp ở lại nguyên vẹn và không có toast thành công; chuyến không còn sửa được (kho vừa bắt đầu soạn) thì bản nháp bị bỏ.
 *
 * Lệnh chốt không có câu trả lời (hết giờ chờ, mất mạng) có thể đã chạy xong ở máy chủ: màn đọc lại chuyến và nói đúng điều đọc được
 * (`doubt`), không báo là lỗi và không bao giờ tự gửi lại.
 */
export function useStopOrder({ tripId, savedIds, confirmed, hasLivePlan, canEdit }: {
  tripId: string
  savedIds: readonly string[]
  /** Thứ tự đang lưu đã chốt. */
  confirmed: boolean
  hasLivePlan: boolean
  canEdit: boolean
}) {
  const t = useT()
  const mutation = useConfirmStopOrderMutation(tripId)
  const [draft, setDraft] = useState<readonly string[] | null>(null)
  const [asking, setAsking] = useState(false)
  const [moved, setMoved] = useState<{ id: string; number: number } | null>(null)
  const readTripAgain = useReadTripAgain(tripId)
  const [unanswered, setUnanswered] = useState<Unanswered | null>(null)

  // Đang sắp dở thì chuyến bị khoá: thứ tự nháp không chốt được nữa nên màn về thứ tự đã lưu
  if (!canEdit && draft !== null) {
    setDraft(null)
    setMoved(null)
    setAsking(false)
  }

  // Chuyến đọc lại mang đúng thứ tự vừa gửi: lệnh đã chạy xong. Ghi nhớ, vì sau đó người khác vẫn có thể đổi thứ tự lần nữa
  if (unanswered && !unanswered.landed && unanswered.reading !== 'now' && confirmed && sameOrder(unanswered.ids, savedIds)) {
    setUnanswered({ ...unanswered, landed: true })
    setDraft(null)
    setMoved(null)
  }

  const ids = mergeDraft(draft, savedIds)
  const changed = !sameOrder(ids, savedIds)

  // Lệnh chốt đang gửi thì giữ nguyên bản nháp: đổi giữa chừng là màn hiện một thứ tự khác thứ tự đang được lưu
  const arrange = (next: readonly string[]) => {
    if (mutation.isPending) return
    mutation.reset()
    setUnanswered(null)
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
    setUnanswered(null)
    setMoved(null)
    setDraft(null)
  }

  const readAgain = async (sent: Unanswered) => {
    setUnanswered({ ...sent, reading: 'now' })
    const reading = await readTripAgain().then(() => 'done' as const, () => 'failed' as const)
    // Trong lúc đọc, điều phối viên đã sắp tiếp hoặc gửi lệnh khác thì câu này không còn chỗ
    setUnanswered((current) => (current?.ids === sent.ids ? { ...current, reading } : current))
  }

  /** `recalculate`: chốt lại đúng thứ tự đang có chỉ để tính giờ đến — báo theo việc tính được hay không. */
  const send = ({ recalculate = false } = {}) => {
    setUnanswered(null)
    mutation.mutate(ids, {
      onSuccess: (outcome) => {
        setDraft(null)
        setMoved(null)
        setAsking(false)
        // Đúng cờ của máy chủ, không suy từ việc thứ tự có đổi: chốt lại thứ tự cũ vẫn có thể làm phương án lỗi thời
        const more = outcome.loadPlansMarkedStale ? { description: t('stopOrder.plansStale') } : undefined
        if (!recalculate) toast.success(t('stopOrder.done', { count: outcome.stops.length }), more)
        else if (outcome.routeAvailable) toast.success(t('stopOrder.recalculated'), more)
        else toast.warning(t('stopOrder.stillNoRoute'), more)
      },
      onError: (error) => {
        setAsking(false)
        if (isUnansweredApiError(error)) void readAgain({ ids, recalculate, hadPlan: hasLivePlan, reading: 'now', landed: false })
      },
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
    /** Lời từ chối của máy chủ; lệnh không có câu trả lời thì nằm ở `doubt`, không phải lỗi. */
    error: isUnansweredApiError(mutation.error) ? null : mutation.error,
    doubt: unanswered && {
      state: unanswered.reading === 'now' ? 'reading' as const : unanswered.landed ? 'saved' as const : unanswered.reading === 'failed' ? 'unknown' as const : 'notSaved' as const,
      recalculate: unanswered.recalculate,
      /** Phương án xếp hàng dùng được lúc gửi nay đã lỗi thời. */
      plansStale: unanswered.hadPlan && !hasLivePlan,
      readAgain: () => void readAgain(unanswered),
    },
    /** Danh sách điểm giao của chuyến vừa đổi ở nơi khác: lệnh chốt bị từ chối, màn đã đọc lại chuyến. */
    outdated: codeOf(mutation.error) === 'STOP_ORDER_INVALID',
    /** Lý do chưa có tuyến của lần chốt vừa rồi; rỗng khi chưa chốt lần nào trên màn này. */
    warnings: mutation.data?.warnings ?? [],
  }
}

export type StopOrder = ReturnType<typeof useStopOrder>
