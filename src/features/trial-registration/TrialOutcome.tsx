import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { Banner } from '@/components/Banner'
import { Lumo } from '@/components/brand/Lumo'
import { Button } from '@/components/ui/Button'
import { AUTH_FIELD } from '@/features/auth/auth-controls'
import { PUBLIC_HOME } from '@/features/auth/landing'
import { StepCard } from '@/features/registration/StepCard'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const ACTIONS = 'mt-6.5 flex flex-wrap gap-3 max-[480px]:w-full max-[480px]:flex-col'

/** Máy chủ đã nhận đơn dùng thử, chờ đội nền tảng duyệt. Thông tin đã gửi nằm ở phiếu bên cạnh. */
export function TrialSubmitted({ companyName, email }: { companyName: string; email: string }) {
  const t = useT()
  return (
    <StepCard
      focusTitle
      title={t('trialRegistration.success.title')}
      description={t('trialRegistration.success.description', { company: companyName, email })}
      mascot={<Lumo pose="done" px={170} />}
    >
      <div className={cn(ACTIONS, 'justify-center')}>
        <Button asChild variant="primary" className={cn(AUTH_FIELD, 'px-6')}>
          <Link to={PUBLIC_HOME}>{t('trialRegistration.success.backHome')}</Link>
        </Button>
        <Button asChild variant="secondary" className={AUTH_FIELD}>
          <Link to="/dang-nhap">{t('trialRegistration.success.toLogin')}</Link>
        </Button>
      </div>
    </StepCard>
  )
}

/** Máy chủ kiểm sơ bộ và từ chối đơn; người dùng sửa thông tin hoặc liên hệ. */
export function TrialRejected({ reason, onEdit }: { reason: string | undefined; onEdit: () => void }) {
  const t = useT()
  return (
    <StepCard focusTitle title={t('trialRegistration.rejected.title')} description={t('trialRegistration.rejected.description')}>
      <Banner tone="danger" className="mt-5.5">
        <strong className="font-semibold">{t('trialRegistration.rejected.reasonHeader')}: </strong>
        {reason ?? t('trialRegistration.rejected.defaultReason')}
      </Banner>
      <p className="mt-3.5 text-body text-text-3 max-lg:text-body-lg pointer-coarse:text-body-lg">{t('trialRegistration.rejected.emailNote')}</p>
      <div className={cn(ACTIONS, 'justify-between')}>
        <Button type="button" variant="secondary" onClick={onEdit} className={cn(AUTH_FIELD, 'auth-back')}>
          <ChevronLeft aria-hidden strokeWidth={1.75} />
          {t('trialRegistration.rejected.editInfo')}
        </Button>
        <Button asChild variant="primary" className={cn(AUTH_FIELD, 'px-6')}>
          <Link to={`${PUBLIC_HOME}#lien-he`}>{t('trialRegistration.rejected.contactSupport')}</Link>
        </Button>
      </div>
    </StepCard>
  )
}
