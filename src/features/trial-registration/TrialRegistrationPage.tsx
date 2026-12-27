import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { contactPath } from '@/features/marketing/contact-form'
import { usePublicPlansQuery } from '@/features/marketing/useMarketingQuery'
import { cleanPhone, EMPTY_COMPANY_INFO, trialInfoSchema, type TrialInfoValues } from '@/features/registration/company-info-form'
import { RegistrationOtpForm } from '@/features/registration/RegistrationOtpForm'
import { RegistrationShell } from '@/features/registration/RegistrationShell'
import { useOtpCooldown } from '@/features/registration/useOtpCooldown'
import { useRegistrationAction } from '@/features/registration/useRegistrationAction'
import { REGISTRATION_CAPABILITIES } from '@/features/registration/useRegistrationQuery'
import { useT } from '@/lib/i18n'
import type { SubscriptionPlan } from '@/lib/mock-db'
import type { GuestTrialInitResponse, GuestTrialVerifyResponse } from './trial-registration-api'
import { TrialInfoStep } from './TrialInfoStep'
import { TrialRejected, TrialSubmitted } from './TrialOutcome'
import { TrialSlip } from './TrialSlip'
import {
  useInitGuestTrialMutation,
  useResendGuestTrialOtpMutation,
  useVerifyGuestTrialOtpMutation,
} from './useTrialRegistrationQuery'

type Step = 'info' | 'otp' | 'success' | 'rejected'

/** Mốc trên đường của từng bước: đơn đã gửi hay bị trả lại đều đứng ở mốc duyệt. */
const STOP_OF: Record<Step, number> = { info: 0, otp: 1, success: 2, rejected: 2 }

/**
 * Đăng ký trải nghiệm `/dang-ky-trai-nghiem` (chỉ khi nối backend): thông tin công ty → OTP qua email → máy chủ kiểm sơ bộ rồi chuyển
 * đội nền tảng duyệt. Kho mẫu không có luồng này (`REGISTRATION_CAPABILITIES`): route chuyển về form liên hệ "Đăng ký tài khoản dùng thử".
 */
export function TrialRegistrationPage() {
  const [params] = useSearchParams()
  if (!REGISTRATION_CAPABILITIES.publicSignUp) {
    return <Navigate replace to={contactPath({ planId: params.get('planId') ?? undefined, type: 'DEMO_REQUEST' })} />
  }
  return <TrialRegistrationForm />
}

function TrialRegistrationForm() {
  const t = useT()
  const plansQuery = usePublicPlansQuery()
  const initMutation = useInitGuestTrialMutation()
  const verifyOtpMutation = useVerifyGuestTrialOtpMutation()
  const resendOtpMutation = useResendGuestTrialOtpMutation()
  const basicPlan = plansQuery.data?.find((plan: SubscriptionPlan) => plan.tier === 'BASIC' || plan.name?.toLowerCase().includes('basic'))

  const [step, setStep] = useState<Step>('info')
  const [returning, setReturning] = useState(false)
  const { cooldown, start: startCooldown } = useOtpCooldown()
  const [session, setSession] = useState<GuestTrialInitResponse | null>(null)
  const [result, setResult] = useState<GuestTrialVerifyResponse | null>(null)

  const schema = useMemo(() => trialInfoSchema(t), [t])
  // Biểu mẫu nằm ở cha để giá trị còn nguyên khi quay lại bước thông tin.
  const form = useForm<TrialInfoValues>({ resolver: zodResolver(schema), defaultValues: { ...EMPTY_COMPANY_INFO, companyCode: '', note: '' } })
  const { busy, run } = useRegistrationAction(form)

  const submitInfo = (values: TrialInfoValues) =>
    run('submit', async () => {
      const normalizedCode = values.companyCode.trim().toUpperCase()
      const resp = await initMutation.mutateAsync({
        companyName: values.companyName.trim(),
        ...(normalizedCode ? { companyCode: normalizedCode } : {}),
        taxCode: values.taxCode.trim(),
        companyAddress: values.companyAddress.trim() || undefined,
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        phoneCountry: values.phone.country,
        phoneNumber: cleanPhone(values.phone.number) || undefined,
        interestedPlanId: basicPlan?.id ? Number(basicPlan.id) : undefined,
        note: values.note.trim() || undefined,
      })
      setSession(resp)
      setStep('otp')
      startCooldown()
    })

  const verifyOtp = (otp: string) =>
    run('submit', async () => {
      if (!session) return
      const resp = await verifyOtpMutation.mutateAsync({ token: session.token, otp })
      setResult(resp)
      setStep(resp.status === 'REJECTED' ? 'rejected' : 'success')
    })

  const resendOtp = () => {
    if (!session || cooldown > 0 || busy !== null) return
    void run('resend', async () => {
      setSession(await resendOtpMutation.mutateAsync({ token: session.token }))
      startCooldown()
      toast.success(t('trialRegistration.toasts.otpResent'))
    })
  }

  const backToInfo = () => {
    setReturning(true)
    setStep('info')
  }

  const values = form.getValues()

  return (
    <RegistrationShell
      steps={[t('trialRegistration.steps.info'), t('trialRegistration.steps.otp'), t('trialRegistration.steps.review')]}
      current={STOP_OF[step]}
      aside={<TrialSlip control={form.control} />}
    >
      {step === 'info' ? <TrialInfoStep form={form} busy={busy === 'submit'} returning={returning} onSubmit={(v) => void submitInfo(v)} /> : null}

      {step === 'otp' ? (
        <RegistrationOtpForm
          inputId="otp"
          email={session?.maskedEmail ?? values.email}
          submitLabel={t('trialRegistration.step2.submit')}
          submittingLabel={t('trialRegistration.step2.submitting')}
          busy={busy}
          cooldown={cooldown}
          onResend={resendOtp}
          onBack={backToInfo}
          onSubmit={(otp) => void verifyOtp(otp)}
        />
      ) : null}

      {step === 'success' ? <TrialSubmitted companyName={values.companyName} email={values.email} /> : null}

      {step === 'rejected' ? <TrialRejected reason={result?.aiPrecheckReason ?? undefined} onEdit={backToInfo} /> : null}
    </RegistrationShell>
  )
}
