import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { StatusBadge, TripSubStatusTag } from '@/components/StatusBadge'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { DockFacts, DockProgress } from './DockFacts'
import type { NextStep } from './dock-next-step'
import type { DockPlans } from './dock-plans'
import type { DockBay } from './dock-types'
import { DockPlanList } from './DockPlanList'
import { DockStep } from './DockStep'

/**
 * Chuyến đang mở: thông tin, việc đang diễn ra, phương án, và việc tiếp theo kèm nút chính duy nhất. Mở ra thì tiêu đề nhận focus, để trình
 * đọc màn hình đọc đúng chuyến và Esc quay ra ngay. Nơi gọi đặt `key` theo mã chuyến.
 */
export function DockFocus({ bay, step, plans, plansFailed, onBack }: {
  bay: DockBay
  /** `null`: đang đọc phương án, chưa biết việc tiếp theo. */
  step: NextStep | null
  plans: DockPlans | null
  plansFailed: boolean
  onBack: () => void
}) {
  const t = useT()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  return (
    <article aria-labelledby="dock-focus-title" className="motion-safe:animate-[lm-dialog-in_var(--dur-md)_var(--ease-decelerate)_both]">
      <Button variant="skyGhost" onClick={onBack} className="-ml-3 focus-visible:outline-cyan-300 pointer-coarse:h-14 pointer-coarse:text-body-lg">
        <ArrowLeft aria-hidden strokeWidth={1.5} />
        {t('dockYard.focus.back')}
      </Button>

      <header className="mt-3 mb-7">
        <h2 id="dock-focus-title" ref={heading} tabIndex={-1} className="font-display text-h1 font-bold text-balance text-sky-text outline-none sm:text-display">{bay.name}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="font-mono text-body text-cyan-200 max-lg:text-body-lg">{bay.code}</span>
          <StatusBadge status={bay.status} />
          {bay.subs.map((sub) => <TripSubStatusTag key={sub.kind} sub={sub} />)}
        </div>
      </header>

      <div className="grid items-start gap-x-10 gap-y-9 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="lg:sticky lg:top-0 lg:col-start-2 lg:row-start-1">
          <DockStep code={bay.code} step={step} />
        </div>
        <div className="flex min-w-0 flex-col gap-9 lg:col-start-1 lg:row-start-1">
          <DockProgress bay={bay} />
          <DockFacts bay={bay} />
          <DockPlanList plans={plans} isError={plansFailed} />
        </div>
      </div>
    </article>
  )
}
