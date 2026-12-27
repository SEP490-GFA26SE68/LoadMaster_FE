import { Controller, type Control, type UseFormReturn, useWatch } from 'react-hook-form'
import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/RadioGroup'
import { AUTH_SMALL_BUTTON } from '@/features/auth/auth-controls'
import { publicPlanName } from '@/features/marketing/plan-names'
import { useFormat, useT } from '@/lib/i18n'
import type { SubscriptionPlan } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import type { PaymentValues } from './payment-form'
import { PlanPickTruck } from './PlanPickTruck'
import { StepActions } from './StepActions'
import { StepCard } from './StepCard'

/** Bước 4 của đăng ký dùng ngay: kỳ trả, gói và sang trang VNPay. Tổng tiền nằm ở phiếu bên cạnh. */
export function GuestPaymentStep({
  form,
  plans,
  plansFailed,
  onRetryPlans,
  busy,
  onBack,
  onSubmit,
}: {
  form: UseFormReturn<PaymentValues>
  plans: SubscriptionPlan[]
  plansFailed: boolean
  onRetryPlans: () => void
  busy: boolean
  onBack: () => void
  onSubmit: (values: PaymentValues) => void
}) {
  const t = useT()
  const planId = useWatch({ control: form.control, name: 'planId' })

  return (
    <StepCard title={t('guestRegistration.step4.title')} description={t('guestRegistration.step4.description')} focusTitle>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <fieldset disabled={busy} className="mt-5.5 min-w-0">
          <CycleSwitch control={form.control} />
          {plansFailed ? (
            <Banner
              tone="danger"
              className="mt-3.5"
              action={
                <Button type="button" variant="secondary" className={AUTH_SMALL_BUTTON} onClick={onRetryPlans}>
                  {t('guestRegistration.step4.plansRetry')}
                </Button>
              }
            >
              {t('guestRegistration.step4.plansError')}
            </Banner>
          ) : null}
          <PlanPicker control={form.control} plans={plans} />
        </fieldset>
        <StepActions
          back={{ label: t('guestRegistration.step4.back'), onClick: onBack }}
          submit={t('guestRegistration.step4.submit')}
          submitting={t('guestRegistration.step4.submitting')}
          busy={busy}
          disabled={!planId}
        />
      </form>
    </StepCard>
  )
}

/** Trả theo tháng / theo năm: nền chọn trượt sang bên đang chọn. */
function CycleSwitch({ control }: { control: Control<PaymentValues> }) {
  const t = useT()
  return (
    <Controller
      control={control}
      name="billingCycle"
      render={({ field }) => (
        <div role="group" aria-label={t('guestRegistration.step4.billingCycle')} className="relative inline-grid grid-cols-2 rounded-md bg-n-100 p-1 max-sm:grid">
          <span
            aria-hidden
            className={cn(
              'absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[7px] bg-bg shadow-e1 transition-transform duration-(--dur-md) ease-standard',
              field.value === 'YEARLY' && 'translate-x-full',
            )}
          />
          {(['MONTHLY', 'YEARLY'] as const).map((cycle) => (
            <button
              key={cycle}
              type="button"
              aria-pressed={field.value === cycle}
              onClick={() => field.onChange(cycle)}
              className={cn(
                'relative h-9.5 cursor-pointer rounded-[7px] px-4 text-body font-semibold transition-colors duration-(--dur-md) max-lg:h-12 max-lg:text-body-lg pointer-coarse:h-14 pointer-coarse:text-body-lg',
                field.value === cycle ? 'text-ink-strong' : 'text-text-3 hover:text-ink-strong',
              )}
            >
              {t(cycle === 'MONTHLY' ? 'guestRegistration.step4.monthly' : 'guestRegistration.step4.yearly')}
            </button>
          ))}
        </div>
      )}
    />
  )
}

function PlanPicker({ control, plans }: { control: Control<PaymentValues>; plans: SubscriptionPlan[] }) {
  const t = useT()
  const format = useFormat()
  return (
    <Controller
      control={control}
      name="planId"
      render={({ field }) => (
        <RadioGroup value={field.value} onValueChange={field.onChange} aria-label={t('guestRegistration.step4.choosePlan')} className="mt-3.5 grid gap-3 sm:grid-cols-3">
          {plans.map((plan, index) => (
            <label
              key={plan.id}
              htmlFor={`plan-${plan.id}`}
              className={cn(
                'flex cursor-pointer flex-col rounded-xl border p-3.5 text-small text-text-3 transition-colors duration-(--dur-fast) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary max-lg:text-body-lg pointer-coarse:text-body-lg',
                field.value === String(plan.id) ? 'border-primary bg-surface inset-ring inset-ring-primary' : 'border-border hover:border-cyan-300',
              )}
            >
              <PlanPickTruck fill={(index + 1) / plans.length} />
              <span className="flex items-start justify-between gap-2">
                <strong className="text-body font-semibold text-ink-strong max-lg:text-body-lg pointer-coarse:text-body-lg">{publicPlanName(plan, t)}</strong>
                <RadioGroupItem id={`plan-${plan.id}`} value={String(plan.id)} className="mt-0.5 shrink-0 focus-visible:outline-none" />
              </span>
              <span>
                {plan.monthlyCredits
                  ? t('guestRegistration.step4.creditsPerMonth', { count: plan.monthlyCredits })
                  : t('guestRegistration.step4.unlimitedCredits')}
              </span>
              <span className="mt-2 font-display text-[18px] leading-6.5 font-bold text-ink-strong tabular-nums font-stretch-112%">{format.currency(plan.priceVnd)}</span>
              <span>{t('guestRegistration.step4.perMonth')}</span>
            </label>
          ))}
        </RadioGroup>
      )}
    />
  )
}
