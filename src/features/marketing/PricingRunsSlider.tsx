import { useId, type CSSProperties } from 'react'
import { SKY_FOCUS } from '@/components/sky-focus'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { PlanAdvice } from './assistant/assistant-advisor'
import { RUN_STOPS } from './PlanAdvisorSlider'
import { adviceVoice, publicPlanName } from './plan-names'

/**
 * Thanh kéo "số lần chạy mỗi tháng" của Bảng giá, đặt trên dải trời (nền tối): cùng thang mức với `PlanAdvisorSlider`
 * của trang giới thiệu (`RUN_STOPS`; Bảng giá đứng sẵn ở `PRICING_DEFAULT_STOP`), cùng phép tính `advise` với trợ lý. Thanh kéo gốc của trình duyệt (phím mũi tên,
 * `aria-valuetext` là số lần chạy), kiểu riêng cho nền tối (`.pricing-range`). Chỉ câu gói gợi ý được đọc lại khi đổi (`aria-live`);
 * thùng xe trên từng thẻ gói đổi theo cùng số.
 */
export function PricingRunsSlider({ stop, advice, onStop }: { stop: number; advice: PlanAdvice; onStop: (stop: number) => void }) {
  const t = useT()
  const format = useFormat()
  const id = useId()
  const runs = t('landing.plans.advisor.runs', { count: advice.runs })
  const fill = `${(stop / (RUN_STOPS.length - 1)) * 100}%`

  return (
    <div className="flex flex-col gap-2" data-plan-advisor="">
      <label htmlFor={id} className="text-body-lg font-semibold text-sky-text">{t('pricing.hero.question')}</label>
      <output htmlFor={id} className="font-display text-[34px] leading-10 font-bold text-sky-text tabular-nums font-stretch-108%">
        {runs}
      </output>
      <input
        id={id}
        type="range"
        min={0}
        max={RUN_STOPS.length - 1}
        step={1}
        value={stop}
        aria-valuetext={runs}
        onChange={(event) => onStop(Number(event.target.value))}
        style={{ '--fill': fill } as CSSProperties}
        className={cn('pricing-range w-full rounded-md outline-offset-4 focus-visible:outline-2', SKY_FOCUS)}
      />
      <div aria-hidden="true" className="-mt-1 flex justify-between text-small text-sky-text-3 tabular-nums">
        <span>{format.integer(RUN_STOPS[0])}</span>
        <span>{format.integer(RUN_STOPS.at(-1) ?? 0)}</span>
      </div>
      <p className="m-0 mt-1 text-body-lg text-sky-text-2 tabular-nums">
        {t('pricing.hero.math', { count: advice.runs, cost: advice.cost, credits: advice.credits })}
      </p>
      <p aria-live="polite" className="m-0 text-body-lg font-semibold text-sky-text">
        {advice.plan
          ? t(`landing.plans.advisor.pick.${adviceVoice(advice.plan)}`, { name: publicPlanName(advice.plan, t) })
          : t('landing.plans.advisor.none', { credits: advice.credits })}
      </p>
    </div>
  )
}
