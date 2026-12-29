import { useEffect, useEffectEvent, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useT } from '@/lib/i18n'

/**
 * Quay về từ cổng thanh toán (`?paymentStatus=success|failed&txnRef=…`): báo kết quả một lần, gọi `onPaid` khi trả xong rồi bỏ tham số
 * khỏi URL.
 */
export function usePaymentReturn(onPaid: () => void): void {
  const t = useT()
  const [searchParams, setSearchParams] = useSearchParams()
  const paid = useEffectEvent(onPaid)

  // Effect có thể chạy lại (hai lần ở StrictMode) trong lúc tham số chưa kịp xoá khỏi URL, nên nhớ lượt đã báo theo txnRef và cho toast
  // một id cố định
  const handledPayment = useRef<string | null>(null)
  useEffect(() => {
    const paymentStatus = searchParams.get('paymentStatus')
    if (paymentStatus !== 'success' && paymentStatus !== 'failed') return
    const paymentKey = `${paymentStatus}:${searchParams.get('txnRef') ?? ''}`
    if (handledPayment.current === paymentKey) return
    handledPayment.current = paymentKey
    if (paymentStatus === 'success') {
      toast.success(t('billing.paymentSuccess'), { id: 'billing-payment-result' })
      paid()
    } else {
      toast.error(t('billing.paymentFailed'), { id: 'billing-payment-result' })
    }
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('paymentStatus')
        next.delete('txnRef')
        return next
      },
      { replace: true },
    )
  }, [searchParams, setSearchParams, t])
}
