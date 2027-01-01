import { Check, ChevronLeft } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { SKY_FOCUS } from '@/components/sky-focus'
import { Button } from '@/components/ui/Button'
import { AUTH_SMALL_BUTTON } from '@/features/auth/auth-controls'
import { PUBLIC_HOME, PUBLIC_PRIVACY, PUBLIC_TERMS } from '@/features/auth/landing'
import { FooterTruck } from '@/features/marketing/footer/FooterTruck'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import '@/features/auth/auth.css'
import './registration.css'

/**
 * Khung của ba màn đăng ký (`/dang-ky`, `/dang-ky-trai-nghiem`, `/dang-ky-thanh-cong`): dải trời có con đường với một mốc cho mỗi bước,
 * dưới là việc của bước (`children`) và phiếu tóm tắt (`aside`). `current` đếm từ 0; bằng số bước là đã xong hết.
 */
export function RegistrationShell({ steps, current, aside, children }: { steps: string[]; current: number; aside?: ReactNode; children: ReactNode }) {
  const t = useT()
  return (
    <div className="flex min-h-dvh flex-col bg-app text-ink-strong">
      <header className="sky registration-sky">
        <div className="registration-wide">
          <div className="flex items-center justify-between gap-3">
            <Link to={PUBLIC_HOME} aria-label={t('guestRegistration.shell.home')} className={cn('grid h-12 items-center rounded-md outline-none pointer-coarse:h-14 focus-visible:outline-2 focus-visible:outline-offset-2', SKY_FOCUS)}>
              <Logo decorative size="sm" tone="dark" />
            </Link>
            <div className="flex items-center gap-3 max-sm:gap-2">
              <Button asChild variant="glass" className={cn('auth-back h-11 max-lg:h-12 pointer-coarse:h-14 pointer-coarse:text-body-lg max-[480px]:px-3', SKY_FOCUS)}>
                <Link to="/dang-nhap">
                  <ChevronLeft aria-hidden strokeWidth={1.75} />
                  <span className="max-[480px]:sr-only">{t('guestRegistration.shell.signIn')}</span>
                </Link>
              </Button>
              <LanguageSwitch tone="sky" className="pointer-coarse:[&_button]:size-14 pointer-coarse:[&_button]:text-body-lg" />
            </div>
          </div>
          <RegistrationRoad steps={steps} current={current} />
        </div>
      </header>

      <div className={cn('registration-wide registration-grid flex-1', !aside && 'registration-grid-alone')}>
        <main className="min-w-0">{children}</main>
        {aside}
      </div>

      <footer className="registration-wide flex flex-wrap items-center gap-1 pb-6">
        <Button asChild variant="ghost" className={AUTH_SMALL_BUTTON}>
          <Link to={PUBLIC_PRIVACY}>{t('auth.login.privacy')}</Link>
        </Button>
        <Button asChild variant="ghost" className={AUTH_SMALL_BUTTON}>
          <Link to={PUBLIC_TERMS}>{t('auth.login.terms')}</Link>
        </Button>
      </footer>
    </div>
  )
}

/** Con đường: xe đỗ cạnh mốc của bước đang làm và chạy tới mốc kế khi sang bước (`registration.css`). Danh sách mốc là `<ol>` đọc được. */
function RegistrationRoad({ steps, current }: { steps: string[]; current: number }) {
  const t = useT()
  const stop = Math.min(current, steps.length - 1)
  const at = (index: number) => ({ '--stop': steps.length > 1 ? index / (steps.length - 1) : 0 }) as CSSProperties

  return (
    <div className="registration-road" style={at(stop)}>
      <span aria-hidden className="registration-asphalt" />
      <span aria-hidden className="registration-driven" />
      <ol aria-label={t('guestRegistration.shell.progress')}>
        {steps.map((label, index) => {
          const done = index < current
          const now = index === current
          return (
            <li key={label} style={at(index)} aria-current={now ? 'step' : undefined} data-state={done ? 'done' : now ? 'now' : 'next'}>
              <span aria-hidden className="registration-stop">
                {done ? <Check className="size-4" strokeWidth={2.5} /> : index + 1}
              </span>
              <span className={cn('registration-stop-label', index !== stop && 'max-lg:sr-only')}>{label}</span>
              {done ? <span className="sr-only">, {t('guestRegistration.shell.done')}</span> : null}
            </li>
          )
        })}
      </ol>
      <span aria-hidden className="registration-truck" data-turn={stop % 2}>
        <FooterTruck tone="white" />
      </span>
    </div>
  )
}
