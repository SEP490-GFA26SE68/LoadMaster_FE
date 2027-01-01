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
import { DockStops } from './DockStops'

/**
 * Chuyến đang mở: thông tin, việc đang diễn ra, phương án, và việc tiếp theo kèm nút chính duy nhất. Mở ra thì tiêu đề nhận focus, để trình
 * đọc màn hình đọc đúng chuyến và Esc quay ra ngay. Nơi gọi đặt `key` theo mã chuyến. Chỗ đứng trên cảnh hay thành trang chữ: `dock-stage.css`.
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
    <article aria-labelledby="dock-focus-title" className="dock-focus">
      <Button variant="skyGhost" onClick={onBack} className="dock-back -ml-3 focus-visible:outline-cyan-300 pointer-coarse:h-14 pointer-coarse:text-body-lg">
        <ArrowLeft aria-hidden strokeWidth={1.5} />
        <span>{t('dockYard.focus.back')}</span>
      </Button>

      <div className="dock-panel">
        <header className="dock-head mt-3">
          <h2 id="dock-focus-title" ref={heading} tabIndex={-1} className="font-display text-h1 font-bold text-balance text-sky-text outline-none sm:text-display">{bay.name}</h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-mono text-body text-cyan-200 max-lg:text-body-lg">{bay.code}</span>
            <StatusBadge status={bay.status} />
            {bay.subs.map((sub) => <TripSubStatusTag key={sub.kind} sub={sub} />)}
          </div>
        </header>
        <div className="dock-next mt-7"><DockStep code={bay.code} step={step} /></div>
        <DockProgress bay={bay} className="mt-8" />
        <DockPlanList plans={plans} isError={plansFailed} className="mt-8" />
      </div>
      <div className="dock-facts mt-8 flex flex-col gap-8">
        {bay.road ? <DockStops road={bay.road} /> : null}
        <DockFacts bay={bay} />
      </div>
    </article>
  )
}
