import { CheckCircle2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { Lumo } from '@/components/brand/Lumo'
import { Button } from '@/components/ui/Button'
import { useT, type MessageKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { AUTH_FIELD, AUTH_TEXT, AUTH_TITLE } from './auth-controls'
import { AuthFrame } from './AuthFrame'
import { useAuth } from './AuthProvider'
import { CodeStep, EmailStep, PasswordStep } from './PasswordResetSteps'

type Step = { name: 'email'; notice: MessageKey | null } | { name: 'code' } | { name: 'password'; resetToken: string } | { name: 'done' }

const STEP_TITLES = {
  email: 'auth.reset.email.title',
  code: 'auth.reset.code.title',
  password: 'auth.reset.password.title',
  done: 'auth.reset.done.title',
} as const satisfies Record<Step['name'], MessageKey>

const STEP_ORDER = ['email', 'code', 'password'] as const

/** Ba vạch cho ba bước, chỉ để nhìn: tiêu đề của bước đã nói phải làm gì. */
function StepBars({ step }: { step: Step['name'] }) {
  const reached = step === 'done' ? STEP_ORDER.length : STEP_ORDER.indexOf(step) + 1
  return (
    <span aria-hidden className="mb-4 grid grid-cols-3 gap-1.5">
      {STEP_ORDER.map((name, index) => (
        <span key={name} className="h-1 overflow-hidden rounded-full bg-n-100">
          <span className={cn('block h-full origin-left rounded-full bg-cyan-500 transition-transform duration-(--dur-slow) ease-decelerate', index >= reached && 'scale-x-0')} />
        </span>
      ))}
    </span>
  )
}

/**
 * Đặt mật khẩu mới `/quen-mat-khau` (ngoài `RequireAuth`): email → mã 6 chữ số gửi qua email → mật khẩu mới, ngay trong app. Mở từ
 * "Quên mật khẩu?" của màn đăng nhập, từ lỗi "cần đặt mật khẩu mới" (mật khẩu tạm) và từ thẻ Mật khẩu của Hồ sơ; `?email=` điền sẵn.
 * Chỉ có khi đăng nhập bằng máy chủ — kho mẫu không gửi được mã, nên chế độ kho mẫu về màn đăng nhập.
 * Cùng khung "sân kho" với màn đăng nhập (`AuthFrame`).
 */
export function PasswordResetPage() {
  const t = useT()
  const { source, user } = useAuth()
  const [params] = useSearchParams()
  const [email, setEmail] = useState(() => params.get('email') ?? '')
  const [step, setStep] = useState<Step>({ name: 'email', notice: null })
  const headingRef = useRef<HTMLHeadingElement>(null)
  const firstStep = useRef(true)

  // Sang bước mới thì tiêu đề bước nhận focus, để trình đọc màn hình đọc bước đó (lần mở trang đầu thì không cướp focus)
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false
      return
    }
    headingRef.current?.focus()
  }, [step.name])

  if (source !== 'keycloak') return <Navigate to="/dang-nhap" replace />

  // Người đang đăng nhập (mở từ Hồ sơ) quay về Hồ sơ; khách quay về màn đăng nhập
  const back = user ? { to: '/ho-so', label: t('auth.reset.backToProfile') } : { to: '/dang-nhap', label: t('auth.reset.backToLogin') }

  return (
    <AuthFrame back={back}>
      <StepBars step={step.name} />
      {step.name === 'done' ? <Lumo pose="done" px={120} sizes="120px" className="mb-4 self-center" /> : null}
      <h1 ref={headingRef} tabIndex={-1} className={cn(AUTH_TITLE, 'mb-2')}>
        {t(STEP_TITLES[step.name])}
      </h1>

      {step.name === 'email' ? (
        <EmailStep
          defaultEmail={email}
          notice={step.notice}
          onSent={(sentTo) => {
            setEmail(sentTo)
            setStep({ name: 'code' })
          }}
        />
      ) : null}
      {step.name === 'code' ? (
        <CodeStep
          email={email}
          onVerified={(resetToken) => setStep({ name: 'password', resetToken })}
          onChangeEmail={() => setStep({ name: 'email', notice: null })}
        />
      ) : null}
      {step.name === 'password' ? (
        <PasswordStep
          email={email}
          resetToken={step.resetToken}
          onDone={() => setStep({ name: 'done' })}
          onExpired={() => setStep({ name: 'email', notice: 'auth.reset.errors.expired' })}
        />
      ) : null}
      {step.name === 'done' ? (
        <div role="status" className="flex flex-col gap-5">
          <p className={cn(AUTH_TEXT, 'flex items-start gap-2')}>
            <CheckCircle2 aria-hidden strokeWidth={1.5} className="mt-0.5 size-5 flex-none text-success" />
            {t(user ? 'auth.reset.done.bodySignedIn' : 'auth.reset.done.body')}
          </p>
          <Button asChild variant="primary" block className={AUTH_FIELD}>
            <Link to={back.to}>{back.label}</Link>
          </Button>
        </div>
      ) : null}
    </AuthFrame>
  )
}
