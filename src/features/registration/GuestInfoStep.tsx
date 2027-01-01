import { FormProvider, type UseFormReturn } from 'react-hook-form'
import { PUBLIC_PRICING } from '@/features/auth/landing'
import { useT } from '@/lib/i18n'
import type { GuestInfoValues } from './company-info-form'
import { CompanyFields } from './CompanyFields'
import { StepActions } from './StepActions'
import { StepCard } from './StepCard'

/** Bước 1 của đăng ký dùng ngay: công ty và người quản trị. */
export function GuestInfoStep({
  form,
  busy,
  returning,
  onSubmit,
}: {
  form: UseFormReturn<GuestInfoValues>
  busy: boolean
  returning: boolean
  onSubmit: (values: GuestInfoValues) => void
}) {
  const t = useT()
  return (
    <StepCard title={t('guestRegistration.step1.title')} description={t('guestRegistration.step1.description')} focusTitle={returning}>
      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <fieldset disabled={busy} className="mt-5.5 grid min-w-0 gap-x-5 gap-y-4.5 sm:grid-cols-2">
            <CompanyFields
              companyCode={{ label: t('guestRegistration.fields.companyCode'), hint: t('guestRegistration.fields.companyCodeHint'), required: true }}
            />
          </fieldset>
          <StepActions
            back={{ label: t('guestRegistration.step1.backToPricing'), to: PUBLIC_PRICING }}
            submit={t('guestRegistration.step1.submit')}
            submitting={t('guestRegistration.step1.submitting')}
            busy={busy}
          />
        </form>
      </FormProvider>
    </StepCard>
  )
}
