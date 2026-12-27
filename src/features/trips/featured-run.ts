import { runsOf } from '@/features/optimization/load-plan-runs'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'

/**
 * Lần tối ưu đứng ở đầu Chi tiết chuyến: lần có phương án đã duyệt còn hiệu lực, không thì lần mới nhất. Mỗi tên phương án một bản —
 * duyệt có thể sinh bản sao mang cùng tên, khi đó lấy bản đã duyệt. `initial` là phương án mở sẵn: bản đã duyệt, không thì bản đầu.
 */
export function featuredRun(plans: readonly LoadPlan[]): { jobId: string | null; plans: LoadPlan[]; initial: LoadPlan } | null {
  const runs = runsOf(plans)
  const live = (plan: LoadPlan) => plan.approved && !plan.stale
  const run = runs.find((item) => item.plans.some(live)) ?? runs[0]
  if (!run) return null
  const shown = run.plans.filter((plan, _index, all) => {
    const twins = all.filter((other) => other.label === plan.label)
    return plan.label === null || plan === (twins.find(live) ?? twins[0])
  })
  const initial = shown.find(live) ?? shown[0]
  return initial ? { jobId: run.jobId, plans: shown, initial } : null
}
