import { Route } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { serverStopRows } from './server-stop-rows'
import { sameOrder } from './stop-order-draft'
import { StopOrderDialog } from './StopOrderDialog'
import type { BackendRoutePlanSummary, TripStopApiResponse } from './trips-backend-api'
import { useApproveBackendRoutePlanMutation } from './useTripsQuery'

/**
 * Nút duyệt một đề xuất tuyến A · B · C, dùng ở Chi tiết chuyến và So sánh tuyến. Đề xuất đi theo thứ tự khác thứ tự đang lưu thì hỏi một
 * lần, đặt hai thứ tự cạnh nhau, rồi mới duyệt; cùng thứ tự thì duyệt ngay. Nơi gọi giữ nút này luôn được dựng: đề xuất đã duyệt thì nút
 * tự ẩn, còn thông báo kết quả vẫn chạy sau khi danh sách đề xuất đọc lại.
 */
export function ApproveRoutePlanButton({ tripId, plan, stops, hasLivePlan, onApproved, disabled = false, ...button }: {
  tripId: string
  plan: BackendRoutePlanSummary
  /** Điểm giao của chuyến theo thứ tự máy chủ đang lưu. */
  stops: readonly TripStopApiResponse[]
  /** Chuyến đang giữ phương án xếp hàng còn hiệu lực: đổi thứ tự sẽ làm nó lỗi thời. */
  hasLivePlan: boolean
  onApproved?: () => void
  disabled?: boolean
} & Pick<ComponentProps<typeof Button>, 'variant' | 'size' | 'className'>) {
  const t = useT()
  const approve = useApproveBackendRoutePlanMutation(tripId)
  const [asking, setAsking] = useState(false)
  if (plan.approved || !plan.candidateLabel) return null

  const label = plan.candidateLabel
  const rows = serverStopRows(stops, t('trips.detail.unnamedStop'))
  const before = rows.map(({ id }) => id)
  const after = (plan.orderedStops ?? []).map(String)
  const reorders = before.length > 0 && after.length > 0 && !sameOrder(before, after)

  function handleApprove() {
    approve.mutate(plan.id, {
      onSuccess: () => {
        onApproved?.()
        toast.success(t('trips.routePlans.approvedToast', { label }))
      },
      onError: (error) => toast.error(dataErrorMessage(error, t)),
      onSettled: () => setAsking(false),
    })
  }

  return (
    <>
      <Button {...button} loading={approve.isPending && !asking} disabled={disabled || approve.isPending} onClick={() => (reorders ? setAsking(true) : handleApprove())}>
        <Route className="size-4" aria-hidden />
        {t('trips.routePlans.approve')}
      </Button>
      <StopOrderDialog
        open={asking}
        title={t('stopOrder.dialog.approveTitle', { label })}
        description={[t('stopOrder.dialog.approveBody'), hasLivePlan ? t('stopOrder.dialog.approveStale') : null].filter(Boolean).join(' ')}
        before={before}
        after={after}
        names={new Map(rows.map(({ id, name }) => [id, name]))}
        confirmLabel={t('stopOrder.dialog.approve', { label })}
        pending={approve.isPending}
        onCancel={() => setAsking(false)}
        onConfirm={handleApprove}
      />
    </>
  )
}
