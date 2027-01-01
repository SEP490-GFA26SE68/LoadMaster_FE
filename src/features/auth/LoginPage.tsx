import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound, Lock, Mail } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Lumo } from '@/components/brand/Lumo'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { PasswordInput } from '@/components/ui/PasswordInput'
import { usesBackend } from '@/lib/backend-config'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { AUTH_FIELD, AUTH_SMALL_BUTTON, AUTH_TEXT, AUTH_TITLE } from './auth-controls'
import { AuthFrame } from './AuthFrame'
import { useAuth } from './AuthProvider'
import { DemoAccounts } from './DemoAccounts'
import { landingPath, passwordResetPath, PUBLIC_HOME } from './landing'
import { AUTH_ERRORS, errorKeyOf, loginSchema, translateFieldError, type LoginErrorKey, type LoginValues } from './login-form'
import { LoginError } from './LoginError'
import { LoginSignUp } from './LoginSignUp'
import { RoadButton } from './RoadButton'

/** Chuyến, xe hay kiện còn đọc kho mẫu thì màn đăng nhập bằng máy chủ nói rõ dữ liệu trên màn là dữ liệu mẫu. */
const SAMPLE_DATA_ON_SCREEN = (['trips', 'fleet', 'packages'] as const).some((feature) => !usesBackend(feature))

/** Đăng nhập: form trong khung "sân kho" (`AuthFrame`), dưới form là hai lối đăng ký (nối máy chủ) hoặc tài khoản mẫu (kho mẫu). */
export function LoginPage() {
  const t = useT()
  const { user, status, source, sessionError, sessionRetryable, retrySession, signIn } = useAuth()
  const viaKeycloak = source === 'keycloak'
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState<LoginErrorKey | null>(null)

  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  /** Trang người dùng định vào trước khi bị chuyển tới đây; không có (hoặc là gốc `/`) thì mở màn của vai trò. */
  const from = (location.state as { from?: string } | null)?.from

  if (user) return <Navigate to={landingPath(user.role, from)} replace />

  async function onSubmit(values: LoginValues) {
    setServerError(null)
    try {
      const signedIn = await signIn(values.email, values.password)
      void navigate(landingPath(signedIn.role, from), { replace: true })
    } catch (error) {
      setServerError(errorKeyOf(error))
    }
  }

  /** Lỗi của lần đăng nhập vừa gửi; chưa gửi lần nào thì lỗi của lần mở lại phiên Keycloak khi mở trang. */
  const shownError = serverError ?? (sessionError === null ? null : errorKeyOf(sessionError))

  /** Mang theo email đang gõ (ô nhập không nối state nên đọc lúc bấm). */
  function openPasswordReset(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    void navigate(passwordResetPath(form.getValues('email')))
  }

  return (
    <AuthFrame back={{ to: PUBLIC_HOME, label: t('auth.login.backToLanding') }}>
      <div className="mb-5.5 flex items-end gap-3.5">
        <div className="min-w-0 flex-1">
          <h1 className={AUTH_TITLE}>{t('auth.login.title')}</h1>
          <p className={cn(AUTH_TEXT, 'mt-1')}>{t('auth.login.subtitle')}</p>
        </div>
        <Lumo pose="greet" px={88} sizes="88px" />
      </div>

      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <Input
          label={t('auth.login.email')}
          icon={Mail}
          type="email"
          autoComplete="username"
          placeholder={t('auth.login.emailPlaceholder')}
          className={AUTH_FIELD}
          error={translateFieldError(t, form.formState.errors.email?.message)}
          {...form.register('email')}
        />
        <PasswordInput
          label={t('auth.login.password')}
          icon={Lock}
          labelledToggle
          autoComplete="current-password"
          className={AUTH_FIELD}
          error={translateFieldError(t, form.formState.errors.password?.message)}
          {...form.register('password')}
        />

        {/* Quên mật khẩu chỉ có khi đăng nhập bằng máy chủ: kho mẫu không gửi được mã qua email (D-20) */}
        {viaKeycloak ? (
          <Button asChild variant="secondary" className={cn(AUTH_SMALL_BUTTON, '-mt-1 self-end')}>
            <Link to={passwordResetPath('')} onClick={openPasswordReset}>
              <KeyRound aria-hidden strokeWidth={1.75} />
              {t('auth.login.forgotPassword')}
            </Link>
          </Button>
        ) : null}

        {shownError ? (
          <LoginError message={t(shownError)}>
            {/* Mật khẩu tạm: đặt mật khẩu mới ngay trong app, bằng mã gửi qua email */}
            {shownError === AUTH_ERRORS['password-change-required'] ? (
              <Link to={passwordResetPath(form.getValues('email'))} className="font-semibold underline underline-offset-2">
                {t('auth.login.setNewPassword')}
              </Link>
            ) : null}
            {/* Phiên Keycloak còn, chỉ máy chủ chưa trả hồ sơ (mạng, 5xx): đọc lại, không phải nhập mật khẩu */}
            {serverError === null && sessionRetryable ? (
              <Button type="button" variant="secondary" className={cn(AUTH_SMALL_BUTTON, 'self-start')} onClick={() => void retrySession()}>
                {t('auth.login.retrySession')}
              </Button>
            ) : null}
          </LoginError>
        ) : null}

        <RoadButton busy={form.formState.isSubmitting || status === 'restoring'} busyLabel={t('auth.login.submitting')} className="w-full">
          {t('auth.login.submit')}
        </RoadButton>

        {viaKeycloak && SAMPLE_DATA_ON_SCREEN ? <p className={AUTH_TEXT}>{t('auth.login.sso.sampleData')}</p> : null}
      </form>

      <LoginSignUp />

      {/* Tài khoản mẫu là của kho mẫu: không có ý nghĩa khi đăng nhập bằng backend */}
      {viaKeycloak ? null : (
        <DemoAccounts
          onPick={(email, password) => {
            form.setValue('email', email)
            form.setValue('password', password)
            setServerError(null)
          }}
        />
      )}
    </AuthFrame>
  )
}
