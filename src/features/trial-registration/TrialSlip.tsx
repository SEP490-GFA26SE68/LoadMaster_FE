import { useWatch, type Control } from 'react-hook-form'
import type { TrialInfoValues } from '@/features/registration/company-info-form'
import { RegistrationSlip } from '@/features/registration/RegistrationSlip'
import { useT } from '@/lib/i18n'

/** Phiếu của đơn dùng thử: công ty đang gõ, gói được thử (luôn là hạng Cơ bản nên không chờ danh mục gói) và chi phí. */
export function TrialSlip({ control }: { control: Control<TrialInfoValues> }) {
  const t = useT()
  const [companyName, taxCode, fullName, email] = useWatch({ control, name: ['companyName', 'taxCode', 'fullName', 'email'] })
  return (
    <RegistrationSlip company={{ companyName, taxCode, fullName, email }} note={t('trialRegistration.slip.note')}>
      <div className="flex flex-col gap-0.5 text-small text-text-3 max-lg:text-body-lg pointer-coarse:text-body-lg">
        <strong className="text-body-lg font-semibold text-ink-strong">{t('pricing.planNames.BASIC')}</strong>
        <span>{t('trialRegistration.slip.period')}</span>
      </div>
      <div className="mt-3.5 flex items-baseline justify-between gap-3">
        <span className="text-body text-ink-2 max-lg:text-body-lg pointer-coarse:text-body-lg">{t('trialRegistration.slip.price')}</span>
        <span className="font-display text-[22px] font-bold text-ink-strong font-stretch-112%">{t('trialRegistration.slip.free')}</span>
      </div>
    </RegistrationSlip>
  )
}
