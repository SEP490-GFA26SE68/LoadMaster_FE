import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { contactPath } from '@/features/marketing/contact-form'
import { useT } from '@/lib/i18n'
import { GuestInfoStep } from './GuestInfoStep'
import { GuestPaymentStep } from './GuestPaymentStep'
import { GuestPolicyStep } from './GuestPolicyStep'
import { GuestSlip } from './GuestSlip'
import { RegistrationOtpForm } from './RegistrationOtpForm'
import { RegistrationShell } from './RegistrationShell'
import { useGuestRegistration } from './useGuestRegistration'
import { REGISTRATION_CAPABILITIES } from './useRegistrationQuery'

/**
 * Tự đăng ký trả phí `/dang-ky` (chỉ khi nối backend): thông tin công ty → OTP qua email → điều khoản → chọn gói và thanh toán → tạo
 * tài khoản. Kho mẫu không có luồng này (`REGISTRATION_CAPABILITIES`): route chuyển về form liên hệ báo giá, giữ gói đã chọn.
 */
export function GuestRegistrationPage() {
  const [params] = useSearchParams()
  if (!REGISTRATION_CAPABILITIES.publicSignUp) {
    return <Navigate replace to={contactPath({ planId: params.get('planId') ?? undefined, type: 'PRICING' })} />
  }
  return <GuestRegistrationWizard />
}

function GuestRegistrationWizard() {
  const t = useT()
  const flow = useGuestRegistration()
  const { step, setStep, session, infoForm, paymentForm, plans, plansQuery } = flow
  // Lùi về bước 1 thì tiêu đề nhận con trỏ; lúc mới mở trang thì không
  const [returning, setReturning] = useState(false)
  const submitting = flow.busy === 'submit'
  const info = infoForm.getValues()

  return (
    <RegistrationShell
      steps={[
        t('guestRegistration.steps.info'),
        t('guestRegistration.steps.otp'),
        t('guestRegistration.steps.policy'),
        t('guestRegistration.steps.payment'),
      ]}
      current={step - 1}
      aside={<GuestSlip infoForm={infoForm} paymentForm={paymentForm} plans={plans} paying={step === 4} />}
    >
      {step === 1 ? <GuestInfoStep form={infoForm} busy={submitting} returning={returning} onSubmit={(values) => void flow.submitInfo(values)} /> : null}

      {step === 2 ? (
        <RegistrationOtpForm
          inputId="guest-otp"
          email={session?.maskedEmail ?? info.email}
          submitLabel={t('guestRegistration.step2.submit')}
          submittingLabel={t('guestRegistration.step2.submitting')}
          busy={flow.busy}
          cooldown={flow.cooldown}
          onResend={flow.resendOtp}
          onBack={() => {
            setReturning(true)
            setStep(1)
          }}
          onSubmit={(otp) => void flow.verifyOtp(otp)}
        />
      ) : null}

      {step === 3 ? (
        <GuestPolicyStep
          companyName={session?.companyName ?? info.companyName}
          busy={submitting}
          onBack={() => setStep(2)}
          onSubmit={() => void flow.acceptPolicy()}
        />
      ) : null}

      {step === 4 ? (
        <GuestPaymentStep
          form={paymentForm}
          plans={plans}
          plansFailed={plansQuery.isError}
          onRetryPlans={() => void plansQuery.refetch()}
          busy={submitting}
          onBack={() => setStep(3)}
          onSubmit={(values) => void flow.pay(values)}
        />
      ) : null}
    </RegistrationShell>
  )
}
