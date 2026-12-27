import { FormProvider, type UseFormReturn } from 'react-hook-form'
import { Textarea } from '@/components/ui/Textarea'
import { PUBLIC_PRICING } from '@/features/auth/landing'
import type { TrialInfoValues } from '@/features/registration/company-info-form'
import { CompanyFields } from '@/features/registration/CompanyFields'
import { StepActions } from '@/features/registration/StepActions'
import { StepCard } from '@/features/registration/StepCard'
import { useT } from '@/lib/i18n'

/** Bước thông tin của đăng ký dùng thử: cùng ô với đăng ký dùng ngay, mã công ty tuỳ chọn, thêm ghi chú cho đội duyệt. */
export function TrialInfoStep({
  form,
  busy,
  returning,
  onSubmit,
}: {
  form: UseFormReturn<TrialInfoValues>
  busy: boolean
  returning: boolean
  onSubmit: (values: TrialInfoValues) => void
}) {
  const t = useT()
  return (
    <StepCard title={t('trialRegistration.step1.title')} description={t('trialRegistration.step1.description')} focusTitle={returning}>
      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <fieldset disabled={busy} className="mt-5.5 grid min-w-0 gap-x-5 gap-y-4.5 sm:grid-cols-2">
            <CompanyFields
              companyCode={{ label: t('trialRegistration.step1.companyCode'), hint: t('trialRegistration.step1.companyCodeHint'), required: false }}
            />
            <div className="sm:col-span-2">
              <Textarea
                id="note"
                label={t('trialRegistration.step1.note')}
                hint={t('trialRegistration.step1.noteHint')}
                rows={3}
                className="max-lg:text-body-lg pointer-coarse:text-body-lg"
                {...form.register('note')}
              />
            </div>
          </fieldset>
          <StepActions
            back={{ label: t('guestRegistration.step1.backToPricing'), to: PUBLIC_PRICING }}
            submit={t('trialRegistration.step1.submit')}
            submitting={t('trialRegistration.step1.submitting')}
            busy={busy}
          />
        </form>
      </FormProvider>
    </StepCard>
  )
}
