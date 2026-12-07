import { MessageCircle } from 'lucide-react'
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
 * Nút của thẻ gói. Khi nối backend (`REGISTRATION_CAPABILITIES`) khách chưa đăng nhập có "Đăng ký dùng ngay" (tự đăng ký trả phí) rộng
 * hết thẻ, rồi một hàng nút phụ: ở gói Basic — gói duy nhất của chương trình dùng thử — "Dùng thử" và "Tư vấn" mỗi nút nửa bề ngang, gói
 * khác chỉ "Tư vấn". Người đã đăng nhập và kho mẫu chỉ có "Liên hệ tư vấn". `primary`: thẻ gói gợi ý (rẻ nhất đủ dùng) — nút đầu của thẻ là nút
 * chính duy nhất của trang (nút ở dải trời khi đó lùi thành nút kính, `PricingPage`). Nút phụ có viền và bóng `--e1`; trên thẻ tối (gói
 * hạng AI) là nút phụ đặc của nền tối (`skySolid`). Tên gói trong nút chỉ cho trình đọc màn hình, nên tên truy cập bắt đầu bằng đúng chữ
 * hiện ra.
 */
export function PlanCardActions({ plan, name, primary, dark }: { plan: SubscriptionPlan; name: string; primary: boolean; dark: boolean }) {
  const t = useT()
  // `useAuthSafe`: thẻ dựng được cả ở nơi không có `AuthProvider`
  const user = useAuthSafe()?.user
  const signUp = REGISTRATION_CAPABILITIES.publicSignUp && !user
  const planName = t('pricing.contactPlanName', { name })
  const secondary = dark ? 'skySolid' : 'secondary'
  const trial = signUp && plan.tier === 'BASIC'

  const consult = (variant: 'primary' | 'secondary' | 'skySolid', label: string) => (
    <Button asChild variant={variant} className={cn('w-full min-w-0', PUBLIC_TOUCH)}>
      <Link to={contactPath({ planId: plan.id, type: 'PRICING' })}>
        <MessageCircle aria-hidden strokeWidth={1.5} />
        {label}{' '}
        <span className="sr-only">{planName}</span>
      </Link>
    </Button>
  )

  if (!signUp) return <div className="flex w-full flex-col md:self-end">{consult(primary ? 'primary' : secondary, t('pricing.contactPlan'))}</div>

  return (
    <div className="flex w-full flex-col gap-2 md:self-end">
      <Button asChild variant={primary ? 'primary' : secondary} className={cn('w-full', PUBLIC_TOUCH)}>
        <Link to={`${GUEST_REGISTRATION}?planId=${encodeURIComponent(plan.id)}`}>
          {t('landing.header.registerNow')}{' '}
          <span className="sr-only">{planName}</span>
        </Link>
      </Button>
      <div className={cn('grid gap-2', trial && 'grid-cols-2')}>
        {trial ? (
          <Button asChild variant={secondary} className={cn('w-full min-w-0', PUBLIC_TOUCH)}>
            <Link to={`${TRIAL_REGISTRATION}?planId=${encodeURIComponent(plan.id)}`}>
              {t('pricing.trial')}{' '}
              <span className="sr-only">{planName}</span>
            </Link>
          </Button>
        ) : null}
        {consult(secondary, trial ? t('pricing.consult') : t('pricing.contactPlan'))}
      </div>
    </div>
  )
}
