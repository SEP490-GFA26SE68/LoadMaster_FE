import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { REGISTRATION_SUCCESS } from '@/features/auth/landing'
import { usePublicPlansQuery } from '@/features/marketing/useMarketingQuery'
import { useT } from '@/lib/i18n'
import { cleanPhone, EMPTY_COMPANY_INFO, guestInfoSchema, type GuestInfoValues } from './company-info-form'
import { paymentSchema, resolveNumericPlanId, type PaymentValues } from './payment-form'
import type { GuestRegistrationSessionResponse } from './registration-api'
import { useOtpCooldown } from './useOtpCooldown'
import { useRegistrationAction } from './useRegistrationAction'
import {
  useAcceptRegistrationPolicyMutation,
  useInitRegistrationMutation,
  useInitRegistrationPaymentMutation,
  useMockRegistrationCheckoutMutation,
  useResendRegistrationOtpMutation,
  useVerifyRegistrationOtpMutation,
} from './useRegistrationQuery'

/** Trạng thái và các lượt gọi máy chủ của đăng ký dùng ngay `/dang-ky`: bốn bước, phiên đăng ký, hai biểu mẫu sống qua các bước. */
export function useGuestRegistration() {
  const t = useT()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const plansQuery = usePublicPlansQuery()
  const initMutation = useInitRegistrationMutation()
  const verifyOtpMutation = useVerifyRegistrationOtpMutation()
  const resendOtpMutation = useResendRegistrationOtpMutation()
  const acceptPolicyMutation = useAcceptRegistrationPolicyMutation()
  const paymentMutation = useInitRegistrationPaymentMutation()
  const mockCheckoutMutation = useMockRegistrationCheckoutMutation()

  const [step, setStep] = useState(1)
  const [session, setSession] = useState<GuestRegistrationSessionResponse | null>(null)
  const { cooldown, start: startCooldown } = useOtpCooldown()

  const infoSchema = useMemo(() => guestInfoSchema(t), [t])
  const infoForm = useForm<GuestInfoValues>({ resolver: zodResolver(infoSchema), defaultValues: { ...EMPTY_COMPANY_INFO, companyCode: '' } })
  const paymentForm = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { planId: params.get('planId') ?? '', billingCycle: 'MONTHLY' },
  })
  const { busy, run } = useRegistrationAction(infoForm)

  // URL không chọn gói, hoặc chọn gói không còn trong danh mục, thì chọn sẵn gói đầu tiên khi danh mục về.
  const plans = plansQuery.data ?? []
  const catalog = plansQuery.data
  useEffect(() => {
    const first = catalog?.[0]
    const chosen = paymentForm.getValues('planId')
    if (first && !catalog.some((plan) => String(plan.id) === chosen)) paymentForm.setValue('planId', String(first.id))
  }, [catalog, paymentForm])

  const submitInfo = (values: GuestInfoValues) =>
    run('submit', async () => {
      const resp = await initMutation.mutateAsync({
        companyName: values.companyName.trim(),
        companyCode: values.companyCode.trim().toUpperCase(),
        taxCode: values.taxCode.trim(),
        companyAddress: values.companyAddress.trim() || undefined,
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        phoneCountry: values.phone.country,
        phoneNumber: cleanPhone(values.phone.number),
      })
      setSession(resp)
      setStep(2)
      startCooldown()
    })

  const verifyOtp = (otp: string) =>
    run('submit', async () => {
      if (!session) return
      setSession(await verifyOtpMutation.mutateAsync({ token: session.token, otp }))
      setStep(3)
    })

  const resendOtp = () => {
    if (!session || cooldown > 0 || busy !== null) return
    void run('resend', async () => {
      await resendOtpMutation.mutateAsync(session.token)
      startCooldown()
      toast.success(t('guestRegistration.toasts.otpResent'))
    })
  }

  const acceptPolicy = () =>
    run('submit', async () => {
      if (!session) return
      setSession(await acceptPolicyMutation.mutateAsync({ token: session.token, accepted: true }))
      setStep(4)
    })

  const pay = (values: PaymentValues) =>
    run('submit', async () => {
      if (!session) return
      const resp = await paymentMutation.mutateAsync({
        token: session.token,
        planId: resolveNumericPlanId(values.planId),
        billingCycle: values.billingCycle,
      })
      if (!resp.paymentUrl) {
        toast.error(t('guestRegistration.toasts.paymentLinkNotFound'))
        return
      }
      if (!resp.paymentUrl.includes('/api/payment/mock-checkout')) {
        toast.info(t('guestRegistration.toasts.redirectingPayment'))
        window.location.href = resp.paymentUrl
        return
      }
      const txnRef = resp.paymentRef || new URL(resp.paymentUrl, window.location.origin).searchParams.get('txnRef') || ''
      const checkout = await mockCheckoutMutation.mutateAsync(txnRef)
      if (checkout?.callbackResult?.RspCode === '00') {
        toast.info(t('guestRegistration.toasts.redirectingPayment'))
        void navigate(`${REGISTRATION_SUCCESS}?orderCode=${encodeURIComponent(txnRef)}`, { state: { paid: true } })
      } else {
        toast.error(t('guestRegistration.toasts.paymentFailed'))
      }
    })

  return { step, setStep, session, busy, cooldown, infoForm, paymentForm, plans, plansQuery, submitInfo, verifyOtp, resendOtp, acceptPolicy, pay }
}
