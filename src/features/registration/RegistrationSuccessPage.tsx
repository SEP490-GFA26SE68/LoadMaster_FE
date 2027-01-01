import { ChevronLeft, LogIn, RotateCcw } from 'lucide-react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router'
import { Lumo } from '@/components/brand/Lumo'
import { Button } from '@/components/ui/Button'
import { AUTH_FIELD } from '@/features/auth/auth-controls'
import { GUEST_REGISTRATION, PUBLIC_HOME } from '@/features/auth/landing'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { RegistrationShell } from './RegistrationShell'
import { RegistrationSlip } from './RegistrationSlip'
import { StepCard } from './StepCard'
import { REGISTRATION_CAPABILITIES } from './useRegistrationQuery'

/**
 * Trang sau khi tự đăng ký và thanh toán xong `/dang-ky-thanh-cong` (chỉ khi nối backend; kho mẫu chuyển về trang giới thiệu): báo tài
 * khoản đã tạo, mật khẩu tạm gửi qua email. Có mã giao dịch của cổng thanh toán thì có thêm phiếu; không có mã thì không nói gì về hoá đơn.
 * Máy chủ báo giao dịch không thành (`paymentStatus=failed`) thì trang nói chưa có tài khoản và mời đăng ký lại.
 */
export function RegistrationSuccessPage() {
  if (!REGISTRATION_CAPABILITIES.publicSignUp) return <Navigate replace to={PUBLIC_HOME} />
  return <RegistrationSuccess />
}

function RegistrationSuccess() {
  const t = useT()
  const [params] = useSearchParams()
  const orderCode = params.get('vnp_TxnRef') || params.get('orderCode')
  const { state } = useLocation() as { state: { paid?: boolean } | null }
  const paymentStatus = params.get('paymentStatus')
  const failed = paymentStatus === 'failed'
  // Máy chủ cũ không gửi `paymentStatus` và chuyển cả giao dịch khách vừa huỷ về đây: chỉ mã giao dịch thì chưa nói được là đã trả tiền
  const paid = !failed && (paymentStatus === 'success' || params.get('vnp_ResponseCode') === '00' || state?.paid === true)

  return (
    <RegistrationShell
      steps={[
        t('guestRegistration.steps.info'),
        t('guestRegistration.steps.otp'),
        t('guestRegistration.steps.policy'),
        t('guestRegistration.steps.payment'),
      ]}
      current={failed ? 3 : 4}
      aside={
        orderCode ? (
          <RegistrationSlip note={t(failed ? 'guestRegistration.failed.slipNote' : 'guestRegistration.success.invoiceNotice')}>
            <p className="text-body text-text-3 max-lg:text-body-lg pointer-coarse:text-body-lg">{t('guestRegistration.slip.order')}</p>
            <p className="mt-0.5 font-mono text-body-lg font-semibold break-all text-ink-strong">{orderCode}</p>
            {paid ? (
              <p className="registration-stamp mt-4 ml-auto w-fit -rotate-14 rounded-md border-2 border-success px-3 py-1 text-body-lg font-semibold text-success">
                {t('guestRegistration.slip.paid')}
              </p>
            ) : null}
          </RegistrationSlip>
        ) : undefined
      }
    >
      <StepCard
        title={t(failed ? 'guestRegistration.failed.title' : 'guestRegistration.success.title')}
        description={t(failed ? 'guestRegistration.failed.description' : 'guestRegistration.success.description')}
        mascot={<Lumo pose={failed ? 'error' : 'done'} px={170} />}
      >
        <div className="mt-6.5 flex flex-wrap justify-center gap-3 max-[480px]:w-full max-[480px]:flex-col">
          <Button asChild variant="primary" className={cn(AUTH_FIELD, 'px-6')}>
            {failed ? (
              <Link to={GUEST_REGISTRATION}>
                <RotateCcw aria-hidden strokeWidth={1.75} />
                {t('guestRegistration.failed.again')}
              </Link>
            ) : (
              <Link to="/dang-nhap">
                <LogIn aria-hidden strokeWidth={1.75} />
                {t('guestRegistration.success.loginNow')}
              </Link>
            )}
          </Button>
          <Button asChild variant="secondary" className={cn(AUTH_FIELD, 'auth-back')}>
            <Link to={PUBLIC_HOME}>
              <ChevronLeft aria-hidden strokeWidth={1.75} />
              {t('guestRegistration.success.backHome')}
            </Link>
          </Button>
        </div>
      </StepCard>
    </RegistrationShell>
  )
}
