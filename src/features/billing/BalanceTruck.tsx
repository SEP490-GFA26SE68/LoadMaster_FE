import { useEffect, useState } from 'react'
import { PlanTruck, type TruckEnter } from '@/components/plan/PlanTruck'
import type { PlanLoad } from '@/components/plan/plan-load'

/** Kiện cuối bắt đầu rơi sau chừng này; mỗi kiện rơi 380 ms nên cả lượt dưới 600 ms. */
const SPREAD_S = 0.2
const INTRO_MS = 600

/** Chỉ chạy khi người xem không chọn giảm chuyển động, trình duyệt vẽ được chuyển động (không phải jsdom) và tab đang hiện. */
function canAnimate(): boolean {
  if (typeof window.matchMedia !== 'function' || typeof Element.prototype.animate !== 'function' || document.hidden) return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Thùng xe của thẻ Số dư: số kiện là phần credit còn lại của kỳ. Kiện rơi vào chỗ một lần khi thẻ hiện ra; nạp thêm credit thì chỉ kiện
 * mới hiện. Hình `aria-hidden`, số nằm ở chữ bên cạnh.
 */
export function BalanceTruck({ load }: { load: PlanLoad }) {
  const [animated] = useState(canAnimate)
  const [enter, setEnter] = useState<TruckEnter>(animated ? 'intro' : 'none')
  useEffect(() => {
    if (!animated) return
    const timer = window.setTimeout(() => setEnter('quick'), INTRO_MS)
    return () => window.clearTimeout(timer)
  }, [animated])
  return (
    <div data-motion={animated ? 'on' : undefined}>
      <PlanTruck load={load} enter={enter} spread={SPREAD_S} />
    </div>
  )
}
