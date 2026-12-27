import { Building2, Calculator, Coins, Info, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type RefCallback } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { SKY_FOCUS } from '@/components/sky-focus'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useCan } from '@/features/auth/useCan'
import { REGISTRATION_CAPABILITIES } from '@/features/registration/useRegistrationQuery'
import { usesBackend } from '@/lib/backend-config'
import { useFormat, useT } from '@/lib/i18n'
import { BILLING_CONSTANTS, type SubscriptionPlan } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import { advise } from './assistant/assistant-advisor'
import { contactPath } from './contact-form'
import { PRICING_DEFAULT_STOP, runsAt } from './PlanAdvisorSlider'
import { PlanCard } from './PlanCard'
import { PlanEssentials } from './PlanEssentials'
import { planFigures, type PlanCosts } from './plan-figures'
import { planLoad } from './plan-load'
import { publicPlanName } from './plan-names'
import type { TruckEnter } from './PlanTruck'
import { PricingRunsSlider } from './PricingRunsSlider'
import { PublicPage } from './PublicPage'
import { PUBLIC_TOUCH } from './public-chrome'
import { RevealProvider, useRevealMotion, useRevealRef } from './reveal'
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

/** So le giữa các thẻ trong lượt xếp đầu (giây); một thùng xếp xong trong ~0,8 s. */
const CARD_STAGGER_S = 0.3
const TRUCK_INTRO_S = 0.85

/**
 * Pha hiện kiện của các thùng xe: `intro` tới khi lượt xếp đầu chạy xong (chờ khu thẻ vào khung nhìn — cổng của `RevealProvider`), rồi
 * `quick` cho kiện thêm khi kéo thanh. Chuyển động tắt (giảm chuyển động, jsdom): `none`.
 */
function useTruckPhase(cards: number): { phase: TruckEnter; gateRef: RefCallback<HTMLDivElement> } {
  const motion = useRevealMotion()
  const [shown, setShown] = useState<'waiting' | 'playing' | 'done'>('waiting')
  const gateRef = useRevealRef<HTMLDivElement>((instant) => setShown(instant ? 'done' : 'playing'))
  useEffect(() => {
    if (shown !== 'playing') return
    const timer = window.setTimeout(() => setShown('done'), ((cards - 1) * CARD_STAGGER_S + TRUCK_INTRO_S) * 1000)
    return () => window.clearTimeout(timer)
  }, [shown, cards])
  return { phase: !motion ? 'none' : shown === 'done' ? 'quick' : 'intro', gateRef }
}

/** Lưới thẻ gói: mỗi thẻ một thùng xe lấp theo số lần chạy trên thanh kéo; thẻ rẻ nhất đủ dùng mang nút chính của trang. */
function PlanGrid({ plans, runs }: { plans: readonly SubscriptionPlan[]; runs: number }) {
  const advice = advise(runs, plans)
  const { phase, gateRef } = useTruckPhase(plans.length)
  return (
    <div ref={gateRef} data-plan-grid="" className={cn('plan-grid grid gap-5', GRID_COLUMNS[Math.min(plans.length, 3)])}>
      {plans.map((plan, index) => {
        const advised = plan.id === advice.plan?.id
        return (
          <PlanCard
            key={plan.id}
            plan={plan}
            figures={planFigures(plan, COSTS)}
            load={planLoad(advice.credits, plan.monthlyCredits)}
            advised={advised}
            primary={advised}
            enter={phase}
            delay={index * CARD_STAGGER_S}
          />
        )
      })}
    </div>
  )
}

/** Gói chưa chốt giá: một câu dưới lưới kèm tên các gói đó, như phần Gói cước của trang giới thiệu — không nhãn lặp trên từng thẻ. */
function ProvisionalNote({ plans }: { plans: readonly SubscriptionPlan[] }) {
  const t = useT()
  const format = useFormat()
  const names = plans.filter((plan) => plan.provisional).map((plan) => publicPlanName(plan, t))
  if (names.length === 0) return null
  return (
    <p className="m-0 -mt-5 flex items-start gap-2 text-body text-ink-2 pointer-coarse:text-body-lg">
      <Info aria-hidden className="mt-0.5 size-4 flex-none text-warning" strokeWidth={1.5} />
      {t('landing.plans.provisional', { names: format.list(names) })}
    </p>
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
 * Bảng giá công khai `/bang-gia` — mỗi gói là một thùng xe. Dải trời đầu trang có tiêu đề, câu mô tả, nút "Nhận tư vấn" (form liên hệ,
 * loại "Báo giá") và thanh kéo "số lần chạy mỗi tháng" (`PricingRunsSlider`, cùng phép tính với trợ lý); dưới dải là ba thẻ gói thẳng
 * hàng, mỗi thẻ một thùng xe lấp kiện theo credit cần ÷ credit tháng của gói, rồi dải "Gói nào cũng có" và ghi chú. **Một nút chính**:
 * thẻ rẻ nhất đủ dùng mang nút chính của trang, nên khi có thẻ đó nút ở dải trời lùi thành nút kính; chưa có (đang tải, lỗi, không gói nào
 * đủ) thì nút ở dải trời là nút chính. Chuyển động chính: lần đầu khu thẻ vào khung nhìn, ba thùng lần lượt được xếp kiện
 * (`RevealProvider` giữ cổng). Người đã đăng nhập có `billing.manage` (quản trị công ty) thấy thêm lối về màn gói cước của công ty. Kho
 * mẫu không có lối đăng ký hay mua gói nào ở đây; khi nối backend, khách chưa đăng nhập đăng ký từ nút của thẻ gói và từ đầu trang.
 */
export function PricingPage() {
  const t = useT()
  const can = useCan()
  const plans = usePublicPlansQuery()
  const [stop, setStop] = useState(PRICING_DEFAULT_STOP)
  const list = plans.data ?? []
  const ready = plans.isSuccess && list.length > 0
  const advice = advise(runsAt(stop), list)

  return (
    <RevealProvider>
      <PublicPage>
        <section aria-labelledby="pricing-title" className="sky">
          <div className="grid items-end gap-x-16 gap-y-8 px-4 pt-8 pb-10 md:px-shell lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:pt-12 lg:pb-12">
            <div className="flex flex-col items-start gap-4">
              <h1 id="pricing-title" className="m-0 font-display text-display leading-10 font-bold tracking-[-0.5px] text-sky-text font-stretch-112%">
                {t('pricing.title')}
              </h1>
              <p className="m-0 max-w-150 text-body-lg text-sky-text-2">{t('pricing.lede')}</p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Button asChild variant={advice.plan !== null ? 'glass' : 'primary'} className={cn(PUBLIC_TOUCH, SKY_FOCUS)}>
                  <Link to={contactPath({ type: 'PRICING' })}>{t('pricing.cta')}</Link>
                </Button>
                {can('billing.manage') ? (
                  <Button asChild variant="glass" className={cn(PUBLIC_TOUCH, SKY_FOCUS)}>
                    <Link to="/goi-cuoc">{t('pricing.manage')}</Link>
                  </Button>
                ) : null}
              </div>
            </div>
            {ready ? <PricingRunsSlider stop={stop} advice={advice} onStop={setStop} /> : null}
          </div>
        </section>

        <div className="flex flex-col gap-10 px-4 pt-8 pb-14 md:px-shell lg:pt-10 lg:pb-18">
          {ready ? <PlanGrid plans={list} runs={advice.runs} /> : <PlanStatus plans={plans} />}
          <ProvisionalNote plans={list} />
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
