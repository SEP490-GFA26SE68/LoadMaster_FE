import { useWatch, type UseFormReturn } from 'react-hook-form'
import { Button } from '@/components/ui/Button'
import { AUTH_SMALL_BUTTON } from '@/features/auth/auth-controls'
import { publicPlanName } from '@/features/marketing/plan-names'
import { useCountUp } from '@/features/optimization/useCountUp'
import { useFormat, useT } from '@/lib/i18n'
import type { SubscriptionPlan } from '@/lib/mock-db'
import type { GuestInfoValues } from './company-info-form'
import { planTotalVnd, type PaymentValues } from './payment-form'
import { RegistrationSlip, SlipLine } from './RegistrationSlip'

/** Phiếu của đăng ký dùng ngay: công ty, gói đang chọn và số tiền. Đổi gói được ngay trên phiếu, trừ bước thanh toán (thẻ gói ở đó). */
export function GuestSlip({
  infoForm,
  paymentForm,
  plans,
  paying,
}: {
  infoForm: UseFormReturn<GuestInfoValues>
  paymentForm: UseFormReturn<PaymentValues>
  plans: SubscriptionPlan[]
  paying: boolean
}) {
  const t = useT()
  const format = useFormat()
  const [companyName, taxCode, fullName, email] = useWatch({ control: infoForm.control, name: ['companyName', 'taxCode', 'fullName', 'email'] })
  const [planId, billingCycle] = useWatch({ control: paymentForm.control, name: ['planId', 'billingCycle'] })
  const index = plans.findIndex((plan) => String(plan.id) === planId)
  const plan = plans[index]
  const next = plans[(index + 1) % plans.length]

  return (
    <RegistrationSlip company={{ companyName, taxCode, fullName, email }} note={t(paying ? 'guestRegistration.slip.payNow' : 'guestRegistration.slip.payLater')}>
      <div className="flex min-h-11 items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-small text-text-3 max-lg:text-body-lg pointer-coarse:text-body-lg">
          <SlipLine filled={plan !== undefined} width="w-3/5">
            <strong className="text-body-lg font-semibold text-ink-strong">{plan ? publicPlanName(plan, t) : null}</strong>
          </SlipLine>
          <SlipLine filled={plan !== undefined} width="w-4/5">
            {plan?.monthlyCredits
              ? t('guestRegistration.step4.creditsPerMonth', { count: plan.monthlyCredits })
              : t('guestRegistration.step4.unlimitedCredits')}
          </SlipLine>
        </div>
        {!paying && plan && next && plans.length > 1 ? (
          <Button type="button" variant="secondary" className={AUTH_SMALL_BUTTON} onClick={() => paymentForm.setValue('planId', String(next.id))}>
            {t('guestRegistration.slip.changePlan')}
          </Button>
        ) : null}
      </div>
      {plan ? (
        <div className="mt-3.5 flex items-baseline justify-between gap-3">
          <span className="text-body text-ink-2 max-lg:text-body-lg pointer-coarse:text-body-lg">
            {t(billingCycle === 'YEARLY' ? 'guestRegistration.slip.perYear' : 'guestRegistration.slip.perMonth')}
          </span>
          <Total amount={planTotalVnd(plan, billingCycle)} format={format.currency} />
        </div>
      ) : null}
    </RegistrationSlip>
  )
}

/** Tổng tiền đếm tới số mới khi đổi gói hay kỳ trả. */
function Total({ amount, format }: { amount: number; format: (value: number) => string }) {
  const ref = useCountUp(amount, format, 1000)
  return (
    <span ref={ref} className="font-display text-[22px] font-bold text-ink-strong tabular-nums font-stretch-112%">
      {format(amount)}
    </span>
  )
}
