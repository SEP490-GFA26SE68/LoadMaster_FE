import type { LoadPlan } from './load-plans-backend-api'

/** `number` là thứ tự của lần chạy trong chuyến, lần đầu là 1. */
export type LoadPlanRun = { readonly number: number; readonly jobId: string | null; readonly plans: readonly LoadPlan[] }

/** Nhóm phương án theo lần chạy (cùng job), lần chạy mới nhất trước; máy chủ trả phương án cũ trước mới sau. */
export function runsOf(plans: readonly LoadPlan[]): LoadPlanRun[] {
  const runs: { jobId: string | null; plans: LoadPlan[] }[] = []
  for (const plan of plans) {
    const run = plan.jobId === null ? undefined : runs.find((item) => item.jobId === plan.jobId)
    if (run) run.plans.push(plan)
    else runs.push({ jobId: plan.jobId, plans: [plan] })
  }
  const rank = (plan: LoadPlan) => (plan.label === null ? 3 : 'ABC'.indexOf(plan.label))
  return runs.map((run, index) => ({ number: index + 1, jobId: run.jobId, plans: run.plans.toSorted((a, b) => rank(a) - rank(b)) })).reverse()
}
