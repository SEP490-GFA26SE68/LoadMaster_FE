import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { GUEST_REGISTRATION, TRIAL_REGISTRATION } from '@/features/auth/landing'
import { REGISTRATION_CAPABILITIES } from '@/features/registration/useRegistrationQuery'
import { useT } from '@/lib/i18n'
import type { SubscriptionPlan } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import { contactPath } from './contact-form'
import { PUBLIC_TOUCH } from './public-chrome'

/**
 * Nút của thẻ gói. Khi nối backend (`REGISTRATION_CAPABILITIES`) khách chưa đăng nhập có "Đăng ký dùng ngay" (tự đăng ký trả phí) và, chỉ ở
 * gói Basic — gói duy nhất của chương trình dùng thử —, "Đăng ký trải nghiệm"; "Liên hệ tư vấn" lùi thành nút ghost. Người đã đăng nhập và
 * kho mẫu chỉ có "Liên hệ tư vấn". `primary`: thẻ "Rẻ nhất đủ dùng" — nút đầu của thẻ ("Đăng ký dùng ngay", không thì "Liên hệ tư vấn") là
 * nút chính duy nhất của trang (nút ở dải tiêu đề khi đó lùi thành nút kính, `PricingPage`). Tên gói trong nút chỉ cho trình đọc màn hình,
 * nên tên truy cập bắt đầu bằng đúng chữ hiện ra.
 */
export function PlanCardActions({ plan, name, primary }: { plan: SubscriptionPlan; name: string; primary: boolean }) {
  const t = useT()
  // `useAuthSafe`: thẻ dựng được cả ở nơi không có `AuthProvider`
  const user = useAuthSafe()?.user
  const signUp = REGISTRATION_CAPABILITIES.publicSignUp && !user
  const planName = t('pricing.contactPlanName', { name })

  return (
    <div className="mt-auto flex flex-col gap-2">
      {signUp ? (
        <>
          <Button asChild variant={primary ? 'primary' : 'secondary'} className={cn('w-full', PUBLIC_TOUCH)}>
            <Link to={`${GUEST_REGISTRATION}?planId=${encodeURIComponent(plan.id)}`}>
              {t('landing.header.registerNow')}{' '}
              <span className="sr-only">{planName}</span>
            </Link>
          </Button>
          {plan.tier === 'BASIC' ? (
            <Button asChild variant="secondary" className={cn('w-full', PUBLIC_TOUCH)}>
              <Link to={`${TRIAL_REGISTRATION}?planId=${encodeURIComponent(plan.id)}`}>
                {t('landing.header.trial')}{' '}
                <span className="sr-only">{planName}</span>
              </Link>
            </Button>
          ) : null}
        </>
      ) : null}
      <Button asChild variant={signUp ? 'ghost' : primary ? 'primary' : 'secondary'} className={cn('w-full', PUBLIC_TOUCH)}>
        <Link to={contactPath({ planId: plan.id, type: 'PRICING' })}>
          {t('pricing.contactPlan')}{' '}
          <span className="sr-only">{planName}</span>
        </Link>
      </Button>
    </div>
  )
}
