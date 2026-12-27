import { zodResolver } from '@hookform/resolvers/zod'
import { RotateCw } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { OtpInput } from '@/components/OtpInput'
import { Button } from '@/components/ui/Button'
import { AUTH_SMALL_BUTTON } from '@/features/auth/auth-controls'
import { useT } from '@/lib/i18n'
import { otpSchema, type OtpValues } from './company-info-form'
import { StepActions } from './StepActions'
import { StepCard } from './StepCard'
import type { RegistrationBusy } from './useRegistrationAction'

/**
 * Bước nhập mã OTP gửi qua email, chung cho hai lối đăng ký: nút chính mờ tới khi đủ 6 số, mã bị từ chối hay gửi lại mã xong
 * thì con trỏ về lại ô mã (nút vừa bấm đã khoá).
 */
export function RegistrationOtpForm({
  inputId,
  email,
  submitLabel,
  submittingLabel,
  busy,
  cooldown,
  onResend,
  onBack,
  onSubmit,
}: {
  inputId: string
  email: string
  submitLabel: string
  submittingLabel: string
  busy: RegistrationBusy
  cooldown: number
  onResend: () => void
  onBack: () => void
  onSubmit: (otp: string) => void
}) {
  const t = useT()
  const form = useForm<OtpValues>({ resolver: zodResolver(otpSchema), defaultValues: { otp: '' } })
  const otp = useWatch({ control: form.control, name: 'otp' })
  const waited = useRef(false)

  useEffect(() => {
    if (busy !== null) waited.current = true
    else if (waited.current) {
      waited.current = false
      form.setFocus('otp')
    }
  }, [busy, form])

  return (
    <StepCard title={t('guestRegistration.step2.title')} description={t('guestRegistration.step2.description', { email })}>
      <form onSubmit={form.handleSubmit((values) => onSubmit(values.otp))} className="mt-5.5">
        <Controller
          control={form.control}
          name="otp"
          render={({ field }) => (
            <OtpInput id={inputId} label={t('guestRegistration.step2.otpLabel')} autoFocus disabled={busy !== null} {...field} />
          )}
        />
        <Button type="button" variant="secondary" onClick={onResend} disabled={busy !== null || cooldown > 0} className={`mt-4 tabular-nums ${AUTH_SMALL_BUTTON}`}>
          <RotateCw aria-hidden strokeWidth={1.75} />
          {cooldown > 0 ? t('guestRegistration.step2.cooldown', { seconds: cooldown }) : t('guestRegistration.step2.resend')}
        </Button>
        <StepActions
          back={{ label: t('guestRegistration.step2.back'), onClick: onBack }}
          submit={submitLabel}
          submitting={submittingLabel}
          busy={busy === 'submit'}
          locked={busy === 'resend'}
          disabled={otp.length < 6}
        />
      </form>
    </StepCard>
  )
}
