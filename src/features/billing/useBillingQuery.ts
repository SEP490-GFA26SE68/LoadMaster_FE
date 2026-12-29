import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/lib/api-client'
import { isMockDbError } from '@/lib/mock-db'
import {
  BILLING_CAPABILITIES,
  cancelSubscription,
  getCreditBalance,
  getRenewal,
  getSubscriptionView,
  getTopUpTerms,
  listCreditTransactions,
  listInvoices,
  listPayments,
  listPlansOnSale,
  renewSubscription,
  subscribe,
  topUpCredits,
} from './billing-api'
import { fetchCheckout, settlePayment } from './payment-api'
import { confirmServerPayment, type ServerPaymentPurpose } from './server-payment-api'

/**
 * Hook Query của gói cước và credit của công ty (FE-8-03, FE-8-04). Mọi khoá dưới `['billing']` (cùng khoá với thẻ Credit của Thiết lập
 * tối ưu): đăng ký, huỷ, nạp, xử lý thanh toán đều làm mới cả nhóm — gói, số dư, các lịch sử và thẻ Credit đổi cùng lúc. `staleTime: 0`
 * vì vòng đời gói chạy theo đồng hồ (gói hết hạn, thanh toán gia hạn xuất hiện khi có người đọc). Lịch sử thanh toán chỉ đọc khi nguồn dữ
 * liệu có nó, hoá đơn cũng vậy (`BILLING_CAPABILITIES`).
 */
const KEY = ['billing'] as const
const FRESH = { staleTime: 0 } as const

export function useSubscriptionQuery() {
  return useQuery({ queryKey: [...KEY, 'subscription'], queryFn: getSubscriptionView, ...FRESH })
}

export function useCreditBalanceQuery() {
  return useQuery({ queryKey: [...KEY, 'balance'], queryFn: getCreditBalance, ...FRESH })
}

export function useCreditTransactionsQuery() {
  return useQuery({ queryKey: [...KEY, 'credit-transactions'], queryFn: listCreditTransactions, ...FRESH })
}

export function usePaymentsQuery() {
  return useQuery({ queryKey: [...KEY, 'payments'], queryFn: listPayments, enabled: BILLING_CAPABILITIES.payments, ...FRESH })
}

export function useInvoicesQuery() {
  return useQuery({ queryKey: [...KEY, 'invoices'], queryFn: listInvoices, enabled: BILLING_CAPABILITIES.invoices, ...FRESH })
}

export function usePlansOnSaleQuery() {
  return useQuery({ queryKey: [...KEY, 'plans-on-sale'], queryFn: listPlansOnSale, ...FRESH })
}

/** Giá nạp credit theo hạng gói (backend: bảng giá của máy chủ; kho mẫu: một giá). */
export function useTopUpTermsQuery() {
  return useQuery({ queryKey: [...KEY, 'top-up-terms'], queryFn: getTopUpTerms, ...FRESH })
}

/** Gói gia hạn được không và thanh toán gói còn chờ — chỉ backend (`BILLING_CAPABILITIES.renewal`). */
export function useRenewalQuery() {
  return useQuery({ queryKey: [...KEY, 'renewal'], queryFn: getRenewal, enabled: BILLING_CAPABILITIES.renewal, ...FRESH })
}

/** Giao dịch của trang thanh toán giả lập. */
export function useCheckoutQuery(paymentId: string) {
  return useQuery({ queryKey: [...KEY, 'payment', paymentId], queryFn: () => fetchCheckout(paymentId), enabled: paymentId !== '', retry: false, ...FRESH })
}

function refresh(client: QueryClient) {
  return Promise.all([client.invalidateQueries({ queryKey: KEY }), client.invalidateQueries({ queryKey: ['notifications'] })])
}

export type SubscribeArg = string | { readonly planId: string; readonly billingCycle?: 'MONTHLY' | 'YEARLY' }

export function useSubscribeMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (arg: SubscribeArg) => (typeof arg === 'string' ? subscribe(arg) : subscribe(arg.planId, arg.billingCycle)),
    onSuccess: () => refresh(client),
  })
}

/** Huỷ gói: tắt tự gia hạn, gói còn dùng tới hết kỳ. */
export function useCancelSubscriptionMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: cancelSubscription, onSuccess: () => refresh(client) })
}

export function useRenewMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: renewSubscription, onSuccess: () => refresh(client) })
}

/** Gói vừa hết hạn giữa lúc mở hộp nạp (`SUBSCRIPTION_EXPIRED`): đọc lại gói và điều kiện nạp để màn và hộp thoại theo đúng máy chủ. */
export function useTopUpMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (credits: number) => topUpCredits(credits),
    onSuccess: () => refresh(client),
    onError: (error) => {
      if ((isApiError(error) || isMockDbError(error)) && error.code === 'SUBSCRIPTION_EXPIRED') void refresh(client)
    },
  })
}

export function useSettlePaymentMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ paymentId, outcome }: { paymentId: string; outcome: 'SUCCESS' | 'FAILED' }) => settlePayment(paymentId, outcome),
    onSuccess: () => refresh(client),
  })
}

/** Xác nhận thanh toán ở cổng thử của backend rồi đọc lại kết quả (trang `/thanh-toan/ket-qua`). */
export function useConfirmServerPaymentMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ reference, purpose }: { reference: string; purpose: ServerPaymentPurpose }) => confirmServerPayment(reference, purpose),
    onSuccess: () => refresh(client),
  })
}
