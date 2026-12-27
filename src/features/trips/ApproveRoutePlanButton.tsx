import { Route } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { proposedOrder, type RouteProposal } from './route-proposals'
import { serverStopRows } from './server-stop-rows'
import { sameOrder } from './stop-order-draft'
import { StopOrderDialog } from './StopOrderDialog'
import type { TripStopApiResponse } from './trips-backend-api'
import { useApproveBackendRoutePlanMutation } from './useTripsQuery'

/**
 * Nút duyệt một đề xuất tuyến A · B · C, dùng ở Chi tiết chuyến và So sánh tuyến. Máy chủ luôn làm phương án xếp hàng lỗi thời khi duyệt tuyến,
 * nên nút hỏi đúng một lần trước khi có gì đổi hay mất: đề xuất đi theo thứ tự khác thì đặt hai thứ tự cạnh nhau, cùng thứ tự mà chuyến còn
 * phương án xếp hàng hiệu lực thì hỏi ngắn; không thì duyệt ngay. Nơi gọi giữ nút này luôn được dựng: đề xuất đã duyệt thì nút tự ẩn, còn
 * thông báo kết quả vẫn chạy sau khi danh sách đề xuất đọc lại.
 */
export function ApproveRoutePlanButton({ tripId, plan, stops, hasLivePlan, onApproved, blockedBy, disabled = false, ...button }: {
  tripId: string
  plan: RouteProposal
  /** Điểm giao của chuyến theo thứ tự máy chủ đang lưu. */
  stops: readonly TripStopApiResponse[]
  /** Chuyến đang giữ phương án xếp hàng còn hiệu lực: duyệt tuyến sẽ làm nó lỗi thời, kể cả khi thứ tự giữ nguyên. */
  hasLivePlan: boolean
  onApproved?: () => void
  /** Mã `id` của câu trên màn nói vì sao chưa duyệt được; có thì nút mờ và trỏ tới câu đó. */
  blockedBy?: string
  disabled?: boolean
} & Pick<ComponentProps<typeof Button>, 'variant' | 'size' | 'className'>) {
  const t = useT()
  const approve = useApproveBackendRoutePlanMutation(tripId)
  const [asking, setAsking] = useState<'order' | 'stale' | null>(null)
  if (plan.approved) return null

  const label = plan.candidateLabel
  const rows = serverStopRows(stops, t('trips.detail.unnamedStop'))
  const before = rows.map(({ id }) => id)
  const after = proposedOrder(plan)
  const reorders = before.length > 0 && after.length > 0 && !sameOrder(before, after)

  function handleApprove() {
    approve.mutate(plan.id, {
      onSuccess: () => {
        onApproved?.()
        toast.success(t('trips.routePlans.approvedToast', { label }))
      },
      onError: (error) => toast.error(dataErrorMessage(error, t)),
      onSettled: () => setAsking(null),
    })
  }

  function handlePress() {
    if (reorders) setAsking('order')
    else if (hasLivePlan) setAsking('stale')
    else handleApprove()
  }

  return (
    <>
      <Button
        {...button}
        loading={approve.isPending && asking === null}
        disabled={disabled || blockedBy !== undefined || approve.isPending}
        aria-describedby={blockedBy}
        onClick={handlePress}
      >
        <Route className="size-4" aria-hidden />
        {t('trips.routePlans.approve')}
      </Button>
      <StopOrderDialog
        open={asking === 'order'}
        title={t('stopOrder.dialog.approveTitle', { label })}
        description={[t('stopOrder.dialog.approveBody'), hasLivePlan ? t('stopOrder.dialog.approveStale') : null].filter(Boolean).join(' ')}
        before={before}
        after={after}
        names={new Map(rows.map(({ id, name }) => [id, name]))}
        confirmLabel={t('stopOrder.dialog.approve', { label })}
        pending={approve.isPending}
        onCancel={() => setAsking(null)}
        onConfirm={handleApprove}
      />
      <ConfirmDialog
        open={asking === 'stale'}
        onOpenChange={(open) => { if (!open && !approve.isPending) setAsking(null) }}
        title={t('stopOrder.dialog.approveSameTitle', { label })}
        description={`${t('stopOrder.dialog.approveSameBody')} ${t('stopOrder.dialog.approveStale')}`}
        cancelLabel={t('stopOrder.dialog.approveLater')}
        confirmLabel={t('stopOrder.dialog.approve', { label })}
        pending={approve.isPending}
        onConfirm={handleApprove}
      />
    </>
  )
}
