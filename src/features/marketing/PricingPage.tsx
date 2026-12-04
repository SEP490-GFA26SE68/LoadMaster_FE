import { Building2, Calculator, Coins, Info, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { SKY_FOCUS } from '@/components/sky-focus'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useCan } from '@/features/auth/useCan'
import { REGISTRATION_CAPABILITIES } from '@/features/registration/useRegistrationQuery'
import { usesBackend } from '@/lib/backend-config'
import { useT } from '@/lib/i18n'
import { BILLING_CONSTANTS, type SubscriptionPlan } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import { advise } from './assistant/assistant-advisor'
import { contactPath } from './contact-form'
import { DEFAULT_STOP, PlanAdvisorSlider, runsAt } from './PlanAdvisorSlider'
import { PlanCard } from './PlanCard'
import { PlanEssentials } from './PlanEssentials'
import { planFigures, type PlanCosts } from './plan-figures'
import { PublicPage } from './PublicPage'
import { PUBLIC_TOUCH } from './public-chrome'
import { Reveal, RevealProvider } from './reveal'
import { usePublicPlansQuery } from './useMarketingQuery'

/**
 * Số cột theo số gói từ 768 px, để không hàng nào lẻ một thẻ ở 768, 1.024 hay 1.280 px: kho giữ mỗi hạng một gói đang bán nên có tối
 * đa ba thẻ. Một gói thì thẻ không giãn hết bề ngang.
 */
const GRID_COLUMNS = ['', 'md:max-w-120', 'md:grid-cols-2', 'md:grid-cols-3'] as const

/**
 * Credit của một lần chạy: hằng của app (`BILLING_CONSTANTS.optimizationCost`, như máy chủ) — bảng giá credit của máy chủ
 * (`GET /api/credits/pricing`) cần đăng nhập nên khách không đọc được. Giá chạy lại chỉ có ở bảng giá đó, nên trang công khai không có dòng
 * "lần chạy lại".
 */
const COSTS: PlanCosts = { runCost: BILLING_CONSTANTS.optimizationCost, rerunCost: null }

type NoteKey = 'pricing.figuresNote' | 'pricing.creditNote' | 'pricing.tierNote' | 'pricing.signUpNote' | 'pricing.signUpNoteSelf'

/**
 * Ghi chú dưới các thẻ gói: số trên thẻ tính từ đâu, credit là gì, bản demo tối ưu ở hạng nào (chỉ kho mẫu — nối máy chủ thì mỗi gói
 * chạy đúng hạng của nó), và cách có tài khoản — khách tự đăng ký khi nối backend (`REGISTRATION_CAPABILITIES`), còn kho mẫu thì đội
 * LoadMaster mở tài khoản sau yêu cầu liên hệ.
 */
const NOTES: readonly { icon: LucideIcon; key: NoteKey }[] = [
  { icon: Calculator, key: 'pricing.figuresNote' },
  { icon: Coins, key: 'pricing.creditNote' },
  ...(usesBackend('trips') ? [] : [{ icon: Info, key: 'pricing.tierNote' as const }]),
  { icon: Building2, key: REGISTRATION_CAPABILITIES.publicSignUp ? 'pricing.signUpNoteSelf' : 'pricing.signUpNote' },
]

/** Thanh kéo "số lần chạy mỗi tháng" và lưới thẻ gói; thẻ rẻ nhất đủ dùng mang nút chính của trang. */
function PlanGrid({ plans, stop, onStop }: { plans: readonly SubscriptionPlan[]; stop: number; onStop: (stop: number) => void }) {
  const advice = advise(runsAt(stop), plans)
  return (
    <div className="flex flex-col gap-6">
      <PlanAdvisorSlider stop={stop} advice={advice} onStop={onStop} className="" />
      <ul className={cn('m-0 grid list-none gap-5 p-0', GRID_COLUMNS[Math.min(plans.length, 3)])}>
        {plans.map((plan, index) => {
          const advised = plan.id === advice.plan?.id
          return (
            <Reveal as="li" key={plan.id} index={index} className="flex flex-col">
              <PlanCard plan={plan} figures={planFigures(plan, COSTS)} advised={advised} primary={advised} />
            </Reveal>
          )
        })}
      </ul>
    </div>
  )
}

/** Trạng thái tải / lỗi / rỗng của danh sách gói — card nền đặc. */
function PlanStatus({ plans }: { plans: ReturnType<typeof usePublicPlansQuery> }) {
  const t = useT()
  if (plans.isPending) {
    return (
      <Card className="flex justify-center py-16">
        <Spinner label={t('pricing.loading')} />
      </Card>
    )
  }
  if (plans.isError) {
    return (
      <Card>
        <EmptyState
          mascot="error"
          compact
          title={t('pricing.error')}
          action={<Button variant="secondary" className={PUBLIC_TOUCH} onClick={() => void plans.refetch()}>{t('pricing.retry')}</Button>}
        />
      </Card>
    )
  }
  return (
    <Card>
      <EmptyState mascot="empty" compact title={t('pricing.empty')} />
    </Card>
  )
}

/**
 * Bảng giá công khai `/bang-gia`: dải trời có tiêu đề và nút "Nhận tư vấn" (mở form liên hệ, loại "Báo giá"); dưới dải là thanh kéo
 * "số lần chạy mỗi tháng" (`PlanAdvisorSlider`, cùng phép tính với trợ lý), thẻ các gói đang bán, khối "Gói nào cũng có" và ghi chú —
 * thẻ nằm hẳn dưới dải trời, không đè lên dải. **Một nút chính**: thẻ rẻ nhất đủ dùng (thanh kéo chỉ ra) mang nút chính của trang, nên khi
 * có thẻ đó nút ở dải trời lùi thành nút kính; chưa có (đang tải, lỗi, không gói nào đủ) thì nút ở dải trời là nút chính. Chữ và thẻ hiện
 * ra một lần khi cuộn tới (`RevealProvider`). Người đã đăng nhập có `billing.manage` (quản trị công ty) thấy thêm lối về màn gói cước của
 * công ty. Kho mẫu không có lối đăng ký hay mua gói nào ở đây; khi nối backend, khách chưa đăng nhập đăng ký từ nút của thẻ gói và từ đầu
 * trang.
 */
export function PricingPage() {
  const t = useT()
  const can = useCan()
  const plans = usePublicPlansQuery()
  const [stop, setStop] = useState(DEFAULT_STOP)
  const list = plans.data ?? []
  const hasAdvised = advise(runsAt(stop), list).plan !== null

  return (
    <RevealProvider>
      <PublicPage>
        <section aria-labelledby="pricing-title" className="sky">
          <div className="flex flex-col items-start gap-4 px-4 pt-8 pb-10 md:px-shell lg:pt-12 lg:pb-12">
            <h1 id="pricing-title" className="m-0 font-display text-display leading-10 font-bold tracking-[-0.5px] text-sky-text font-stretch-112%">
              {t('pricing.title')}
            </h1>
            <p className="m-0 max-w-150 text-body-lg text-sky-text-2">{t('pricing.lede')}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild variant={hasAdvised ? 'glass' : 'primary'} className={cn(PUBLIC_TOUCH, SKY_FOCUS)}>
                <Link to={contactPath({ type: 'PRICING' })}>{t('pricing.cta')}</Link>
              </Button>
              {can('billing.manage') ? (
                <Button asChild variant="glass" className={cn(PUBLIC_TOUCH, SKY_FOCUS)}>
                  <Link to="/goi-cuoc">{t('pricing.manage')}</Link>
                </Button>
              ) : null}
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-8 px-4 pt-8 pb-14 md:px-shell lg:pt-10 lg:pb-18">
          {plans.isSuccess && list.length > 0 ? <PlanGrid plans={list} stop={stop} onStop={setStop} /> : <PlanStatus plans={plans} />}
          <PlanEssentials />
          <ul className="m-0 flex max-w-200 list-none flex-col gap-3 p-0 text-body text-ink-2 pointer-coarse:text-body-lg">
            {NOTES.map(({ icon: Icon, key }) => (
              <li key={key} className="flex items-start gap-3">
                <Icon aria-hidden className="mt-0.5 size-5 flex-none text-primary" strokeWidth={1.5} />
                {key === 'pricing.creditNote' || key === 'pricing.figuresNote' ? t(key, { count: BILLING_CONSTANTS.optimizationCost }) : t(key)}
              </li>
            ))}
          </ul>
        </div>
      </PublicPage>
    </RevealProvider>
  )
}
