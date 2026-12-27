import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { FooterTruck } from '@/features/marketing/footer/FooterTruck'
import { REGISTRATION_CAPABILITIES } from '@/features/registration/useRegistrationQuery'
import { useT } from '@/lib/i18n'
import { GUEST_REGISTRATION, TRIAL_REGISTRATION } from './landing'

function SignUpCard({ to, tone, picture, title, note }: { to: string; tone: 'trial' | 'now'; picture: ReactNode; title: string; note: string }) {
  return (
    <Link to={to} className={`signup-card signup-card-${tone}`}>
      {picture}
      <span className="min-w-0 flex-1">
        <span className="signup-card-title">{title}</span>
        <span className="signup-card-note">{note}</span>
      </span>
      <span aria-hidden className="signup-card-go">
        <ChevronRight strokeWidth={1.75} className="size-4.5" />
      </span>
    </Link>
  )
}

/**
 * Lối vào hai luồng đăng ký công khai ngay dưới form đăng nhập: người chưa có tài khoản thường mở màn này trước tiên. Hai thẻ khác hẳn
 * nhau — dùng thử nền sáng kèm tờ lịch, dùng ngay nền tối kèm xe — nhưng đều là lối phụ: nút chính của màn vẫn là "Đăng nhập". Chỉ khi
 * nhóm `registration` nối backend; kho mẫu không có luồng đăng ký (D-20) nên không vẽ gì.
 */
export function LoginSignUp() {
  const t = useT()
  if (!REGISTRATION_CAPABILITIES.publicSignUp) return null

  return (
    <section className="mt-7 flex flex-col gap-2.5 max-lg:mt-8">
      <h2 className="text-body font-semibold text-ink-strong max-lg:text-body-lg pointer-coarse:text-body-lg">{t('auth.login.noAccount')}</h2>
      <SignUpCard
        to={TRIAL_REGISTRATION}
        tone="trial"
        title={t('auth.login.signUp.trialTitle')}
        note={t('auth.login.signUp.trialNote')}
        picture={
          <span aria-hidden className="signup-calendar">
            <b>13</b>
            <b>14</b>
          </span>
        }
      />
      <SignUpCard
        to={GUEST_REGISTRATION}
        tone="now"
        title={t('auth.login.signUp.nowTitle')}
        note={t('auth.login.signUp.nowNote')}
        picture={
          <span aria-hidden className="signup-road">
            <i />
            <FooterTruck tone="white" />
          </span>
        }
      />
    </section>
  )
}
