import { Coins, LifeBuoy, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { SupportTicketDialog } from '@/features/support/SupportTicketDialog'
import { dataErrorMessage, useT } from '@/lib/i18n'
import type { SubscriptionPlan } from '@/lib/mock-db'
import { AgreementCard } from './AgreementCard'
import { BalanceCard } from './BalanceCard'
import { BILLING_CAPABILITIES, type Renewal } from './billing-api'
import { BILLING_GRID } from './billing-layout'
import { BillingHistoryCard } from './BillingHistoryCard'
import { BillingSkeleton } from './BillingSkeleton'
import { NoPlanCard } from './NoPlanCard'
import { pendingBannerOf } from './pending-banner'
import { PendingPaymentBanner } from './PendingPaymentBanner'
import { purchasedMonthsOf } from './plan-months'
import { PlanChoiceCard } from './PlanChoiceCard'
import { PlanSummaryCard } from './PlanSummaryCard'
import { SignAgreementDialog } from './SignAgreementDialog'
import { TopUpDialog } from './TopUpDialog'
import { TrialAgreementBanner } from './TrialAgreementBanner'
import type { SignAgreementRequest } from './agreements-api'
import { useMyAgreementQuery, useSignAgreementMutation } from './useAgreementQuery'
import { ViewAgreementDialog } from './ViewAgreementDialog'
import {
  useCreditBalanceQuery,
  useTopUpTermsQuery,
  usePaymentsQuery,
  usePlansOnSaleQuery,
  useRenewalQuery,
  useRenewMutation,
  useSubscribeMutation,
  useSubscriptionQuery,
  useTopUpMutation,
} from './useBillingQuery'
import { UpgradePlanDialog, type BillingCycle } from './UpgradePlanDialog'
import { useOpenPayment } from './useOpenPayment'
import { usePaymentReturn } from './usePaymentReturn'

/**
 * Gói cước và credit của công ty `/goi-cuoc` (FE-8-03, D-89, D-94) — màn của quản trị công ty (`billing.manage`). Gói hiện tại và trạng
 * thái, số dư (gói không giới hạn: "Không giới hạn"), lịch sử phân trang (`BillingHistoryCard`); đăng ký (chỉ khi chưa có gói hoặc gói
 * hết hạn), nạp credit 50 / 500. Đăng ký và nạp chỉ tạo thanh toán chờ rồi mở trang thanh toán (`useOpenPayment`: giả lập
 * với kho mẫu, trang xác nhận khi nối backend); thanh toán gia hạn đang chờ của kho mẫu có banner kèm nút Trả. Một nút chính: Nạp credit.
 * Nối backend (`BILLING_CAPABILITIES`): gói còn hiệu lực tự gia hạn ở thẻ Gói hiện tại, lên hạng cao hơn bằng yêu cầu hỗ trợ; gói đã hết
 * hạn gia hạn đúng gói đó (kể cả gói đã ngừng bán) và thanh toán gói còn chờ có banner kèm nút Trả (`renewal`); công ty dùng thử có
 * banner, thẻ và hộp ký thoả thuận dịch vụ. Nút phụ "Yêu cầu hỗ trợ" trên dải tiêu đề mở hộp yêu cầu hỗ trợ.
 */
export function BillingPage() {
  const t = useT()
  const openPayment = useOpenPayment()
  const subscription = useSubscriptionQuery()
  const balance = useCreditBalanceQuery()
  const topUpTerms = useTopUpTermsQuery()
  const plans = usePlansOnSaleQuery()
  const payments = usePaymentsQuery()
  const subscribe = useSubscribeMutation()
  const renewal = useRenewalQuery()
  const renew = useRenewMutation()
  const topUp = useTopUpMutation()
  const [topUpOpen, setTopUpOpen] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [upgradePlan, setUpgradePlan] = useState<SubscriptionPlan | null>(null)
  const [agreementDialog, setAgreementDialog] = useState<'sign' | 'view' | null>(null)
  const agreement = useMyAgreementQuery().data ?? null
  const sign = useSignAgreementMutation()

  usePaymentReturn(() => void Promise.all([subscription.refetch(), balance.refetch(), payments.refetch(), renewal.refetch()]))

  const view = subscription.data
  const isTrial = view?.isTrial === true || view?.current?.subscription.isTrial === true
  const current = view?.current
  const canSubscribe = current !== undefined && (current === null || current.subscription.status === 'EXPIRED' || isTrial)
  // Backend: gói còn hiệu lực gia hạn đúng gói đó; gói hạng cao hơn qua yêu cầu hỗ trợ
  const contract = BILLING_CAPABILITIES.contractRenewal && current?.subscription.status === 'ACTIVE' ? current : null
  const pendingBanner = pendingBannerOf({ payments: payments.data, plans: plans.data, current, renewal: renewal.data, lapsed: view?.lapsed === true })
  // Backend: gói đã hết hạn gia hạn đúng gói đó, kể cả gói đã ngừng bán (máy chủ quyết có gia hạn được không)
  const lapsedRenewal = current === null && view?.lapsed === true && renewal.data?.renewable === true && renewal.data.planName !== null ? renewal.data : null
  const failed = subscription.isError || balance.isError
  const loading = !failed && (subscription.isPending || balance.isPending)

  // Gói đang được đặt: nút của đúng gói, đúng chu kỳ đó quay trong lúc chờ
  const order = subscribe.isPending ? subscribe.variables : undefined
  const ordering = order === undefined ? null : typeof order === 'string' ? { planId: order, yearly: false } : { planId: order.planId, yearly: order.billingCycle === 'YEARLY' }

  function showError(error: unknown) {
    toast.error(dataErrorMessage(error, t))
  }

  function handleSubscribe(plan: SubscriptionPlan, billingCycle?: BillingCycle) {
    const arg = billingCycle === 'YEARLY' ? { planId: plan.id, billingCycle: 'YEARLY' as const } : plan.id
    const months =
      billingCycle === 'YEARLY'
        ? contract !== null && contract.plan.id === plan.id
          ? Math.max(1, 12 - purchasedMonthsOf(contract.subscription.startedAt, contract.subscription.expiresAt))
          : 12
        : 1
    const amountVnd = plan.priceVnd * months
    subscribe.mutate(arg, { onSuccess: (start) => openPayment(start, plan.name, amountVnd), onError: showError })
  }

  function handleChoosePlan(plan: SubscriptionPlan) {
    if (contract !== null || isTrial) {
      setUpgradePlan(plan)
      return
    }
    handleSubscribe(plan)
  }

  function handleConfirmUpgrade(upgradeCycle: BillingCycle) {
    if (!upgradePlan) return
    const target = upgradePlan
    const arg = upgradeCycle === 'YEARLY' ? { planId: target.id, billingCycle: 'YEARLY' as const } : target.id
    const amountVnd = upgradeCycle === 'YEARLY' ? target.priceVnd * 12 : target.priceVnd
    subscribe.mutate(arg, {
      onSuccess: (start) => {
        setUpgradePlan(null)
        openPayment(start, target.name, amountVnd)
      },
      onError: (error) => {
        setUpgradePlan(null)
        showError(error)
      },
    })
  }

  function handleTopUp(credits: number, amountVnd: number) {
    // Lỗi nạp hiện ngay trong hộp nạp (`TopUpDialog error`), không thêm toast
    topUp.mutate(credits, { onSuccess: (start) => openPayment(start, '', amountVnd) })
  }

  function handleRenew(target: Renewal) {
    renew.mutate(undefined, { onSuccess: (start) => openPayment(start, target.planName ?? '', target.amountVnd), onError: showError })
  }

  function handleSign(request: SignAgreementRequest) {
    sign.mutate(request, {
      onSuccess: () => {
        setAgreementDialog(null)
        toast.success(t('billing.agreementSigned'))
      },
      onError: showError,
    })
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero
        title={t('billing.title')}
        description={t('pageHero.billing')}
        actions={
          failed ? null : (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="glass" onClick={() => setSupportOpen(true)}>
                <LifeBuoy strokeWidth={1.5} />
                {t('billing.support')}
              </Button>
              <Button variant="primary" onClick={() => { topUp.reset(); setTopUpOpen(true) }}>
                <Coins strokeWidth={1.5} />
                {t('billing.topUp')}
              </Button>
            </div>
          )
        }
      />
      <div className={failed ? 'min-h-0 flex-1 overflow-auto px-shell py-6' : 'flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-shell py-6'}>
        {failed ? (
          <EmptyState
            mascot="error"
            title={dataErrorMessage(subscription.error ?? balance.error, t)}
            action={<Button variant="secondary" onClick={() => void Promise.all([subscription.refetch(), balance.refetch()])}><RotateCcw strokeWidth={1.5} />{t('billing.retry')}</Button>}
          />
        ) : loading || balance.data === undefined || current === undefined ? (
          <BillingSkeleton />
        ) : (
          <>
            {pendingBanner ? <PendingPaymentBanner pending={pendingBanner} /> : null}
            <TrialAgreementBanner agreement={agreement} onOpenSignDialog={() => setAgreementDialog('sign')} />
            <div className={BILLING_GRID}>
              {current ? (
                <PlanSummaryCard
                  current={current}
                  isTrial={isTrial}
                  onRenew={BILLING_CAPABILITIES.contractRenewal ? () => handleSubscribe(current.plan, 'MONTHLY') : undefined}
                  renewPending={ordering?.planId === current.plan.id && !ordering.yearly}
                  onRenewYear={BILLING_CAPABILITIES.contractRenewal ? () => handleSubscribe(current.plan, 'YEARLY') : undefined}
                  renewYearPending={ordering?.planId === current.plan.id && ordering.yearly}
                />
              ) : (
                <NoPlanCard lapsed={view?.lapsed === true} renewal={lapsedRenewal} renewing={renew.isPending} onRenew={handleRenew} />
              )}
              <BalanceCard
                credit={balance.data}
                monthlyCredits={current && current.subscription.status !== 'EXPIRED' ? current.plan.monthlyCredits : null}
                terms={topUpTerms.data}
                termsPending={topUpTerms.isPending}
              />
            </div>
            {agreement ? <AgreementCard agreement={agreement} onSign={() => setAgreementDialog('sign')} onView={() => setAgreementDialog('view')} /> : null}
            {canSubscribe || contract ? (
              <PlanChoiceCard
                plans={plans.data ?? []}
                pendingId={ordering?.planId ?? null}
                onSubscribe={handleChoosePlan}
                current={!isTrial && contract ? { tier: contract.plan.tier } : null}
                isTrial={isTrial}
              />
            ) : null}
            <BillingHistoryCard />
          </>
        )}
      </div>

      <TopUpDialog
        open={topUpOpen}
        onOpenChange={setTopUpOpen}
        pending={topUp.isPending}
        error={topUp.error}
        onConfirm={handleTopUp}
        tier={current?.plan.tier ?? null}
        balance={balance.data?.balance ?? 0}
      />
      {supportOpen ? <SupportTicketDialog onClose={() => setSupportOpen(false)} /> : null}
      <SignAgreementDialog agreement={agreement} open={agreementDialog === 'sign'} onClose={() => setAgreementDialog(null)} onSign={handleSign} isSigning={sign.isPending} />
      <ViewAgreementDialog agreement={agreement} open={agreementDialog === 'view'} onClose={() => setAgreementDialog(null)} />
      <UpgradePlanDialog
        plan={upgradePlan}
        current={current ?? null}
        isTrial={isTrial}
        pending={subscribe.isPending}
        onClose={() => setUpgradePlan(null)}
        onConfirm={handleConfirmUpgrade}
      />
    </div>
  )
}
