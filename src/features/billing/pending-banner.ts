import type { CurrentSubscription, PaymentTransaction, SubscriptionPlan } from '@/lib/mock-db'
import { BILLING_CAPABILITIES, type Renewal } from './billing-api'
import { paymentPath, paymentResultPath } from './payment-path'

/** Thanh toán của gói đang chờ trả: gia hạn trước (gói sắp hết hạn), rồi đăng ký dở. Nạp credit chờ không có banner — mỗi lần bấm Nạp là một giao dịch mới. */
function pendingPlanPayment(payments: readonly PaymentTransaction[]): PaymentTransaction | undefined {
  return payments.find((item) => item.status === 'PENDING' && item.purpose === 'RENEWAL') ?? payments.find((item) => item.status === 'PENDING' && item.purpose === 'SUBSCRIBE')
}

/** Banner thanh toán gói còn chờ: kho mẫu đọc lịch sử thanh toán, backend đọc gia hạn của máy chủ (`BILLING_CAPABILITIES.renewal`). */
export type PendingBanner = { readonly key: 'RENEWAL' | 'RENEWAL_LAPSED' | 'SUBSCRIBE'; readonly plan: string; readonly amountVnd: number; readonly date: string; readonly to: string; readonly external?: boolean }

function serverPendingBanner(renewal: Renewal | undefined, lapsed: boolean): PendingBanner | null {
  const pending = renewal?.pending
  if (!renewal || !pending) return null
  const paymentUrl = pending.paymentUrl ?? ''
  const isWebUrl = /^https?:\/\//i.test(paymentUrl)
  return {
    key: !pending.renewal ? 'SUBSCRIBE' : lapsed ? 'RENEWAL_LAPSED' : 'RENEWAL',
    plan: renewal.planName ?? '',
    amountVnd: pending.amountVnd,
    date: renewal.expiresAt ?? '',
    to: isWebUrl ? paymentUrl : paymentResultPath(pending.reference, 'SUBSCRIBE'),
    external: isWebUrl,
  }
}

/** Thanh toán gói còn chờ của công ty theo nguồn đang chạy; `null` khi không có gì chờ trả. */
export function pendingBannerOf({ payments, plans, current, renewal, lapsed }: {
  payments: readonly PaymentTransaction[] | undefined
  plans: readonly SubscriptionPlan[] | undefined
  current: CurrentSubscription | null | undefined
  renewal: Renewal | undefined
  lapsed: boolean
}): PendingBanner | null {
  if (BILLING_CAPABILITIES.renewal) return serverPendingBanner(renewal, lapsed)
  const pending = pendingPlanPayment(payments ?? [])
  if (pending === undefined) return null
  const renews = pending.purpose === 'RENEWAL'
  const name = renews ? current?.plan.name : plans?.find((plan) => plan.id === pending.planId)?.name
  return {
    key: renews ? 'RENEWAL' : 'SUBSCRIBE',
    plan: name ?? pending.planId ?? '',
    amountVnd: pending.amountVnd,
    date: current ? current.subscription.expiresAt : '',
    to: paymentPath(pending.id),
  }
}
