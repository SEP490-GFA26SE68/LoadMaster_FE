import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Banner } from '@/components/Banner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import type { CurrentSubscription } from '@/lib/mock-db'
import { useCancelSubscriptionMutation } from './useBillingQuery'

/**
 * Chân thẻ Gói hiện tại: hàng nút của thẻ (`children` là các nút gia hạn) kèm nút phụ "Huỷ gói", và dòng "Đã huỷ gia hạn, dùng được tới …"
 * khi gói không còn tự gia hạn. Huỷ gói chỉ tắt gia hạn: máy chủ vẫn báo gói `ACTIVE` với `autoRenew = false`, kho mẫu chuyển sang
 * `CANCELLED`. Gói dùng thử không có gì để huỷ. Thành phần luôn được dựng để hộp thoại đóng đúng cách cả khi nút vừa biến mất.
 */
export function CancelPlan({ current, isTrial, children }: { current: CurrentSubscription; isTrial: boolean; children?: ReactNode }) {
  const t = useT()
  const format = useFormat()
  const cancel = useCancelSubscriptionMutation()
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  // Khoá đồng bộ: `isPending` chỉ có ở lần vẽ sau, hai cú bấm cùng một nhịp đều lọt qua nó
  const sent = useRef(false)
  const note = useRef<HTMLParagraphElement>(null)
  const { subscription, plan } = current
  const renews = !isTrial && subscription.status === 'ACTIVE' && subscription.autoRenew
  const stopped = !isTrial && (subscription.status === 'CANCELLED' || (subscription.status === 'ACTIVE' && !subscription.autoRenew))
  const date = format.date(subscription.expiresAt)

  // Nút vừa bấm đã mất cùng hộp thoại: đưa con trỏ về dòng nói kết quả
  useEffect(() => {
    if (done) note.current?.focus()
  }, [done])

  function handleOpenChange(next: boolean) {
    if (sent.current) return
    if (next) cancel.reset()
    setOpen(next)
  }

  function handleConfirm() {
    if (sent.current) return
    sent.current = true
    cancel.mutate(undefined, {
      onSuccess: () => {
        setOpen(false)
        setDone(true)
      },
      onSettled: () => { sent.current = false },
    })
  }

  return (
    <>
      {stopped ? (
        <p ref={note} tabIndex={-1} className="m-0 text-small text-ink-2 outline-none">{t('billing.plan.cancelledNote', { date })}</p>
      ) : null}
      {children || renews ? (
        <div className="mt-auto flex flex-wrap gap-2">
          {children}
          {renews ? <Button variant="secondary" onClick={() => handleOpenChange(true)}>{t('billing.plan.cancel')}</Button> : null}
        </div>
      ) : null}
      <ConfirmDialog
        open={open}
        onOpenChange={handleOpenChange}
        title={t('billing.cancelDialog.title', { plan: plan.name })}
        description={t('billing.cancelDialog.description', { date })}
        cancelLabel={t('billing.cancelDialog.cancel')}
        confirmLabel={t('billing.cancelDialog.confirm')}
        danger
        pending={cancel.isPending}
        onConfirm={handleConfirm}
      >
        {cancel.isError ? <Banner tone="danger" role="alert" className="mx-7 mb-5">{dataErrorMessage(cancel.error, t)}</Banner> : null}
      </ConfirmDialog>
    </>
  )
}
