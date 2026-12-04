import type { SubscriptionPlan } from '@/lib/mock-db'

/**
 * Số "mỗi gói được gì" của thẻ gói ở Bảng giá (thuần): số lần tối ưu 3D mỗi tháng = credit tháng ÷ credit một lần chạy (làm tròn
 * xuống), giá mỗi lần = giá tháng ÷ số lần đó (làm tròn tới 10 đ), và số lần chạy lại = credit tháng ÷ credit một lần chạy lại khi
 * nguồn có giá chạy lại. Mọi số chỉ tính từ giá và credit của gói — không số nào khác.
 */
export type PlanFigures = {
  /** `null`: gói không giới hạn credit. */
  readonly runs: number | null
  /** Giá trung bình một lần tối ưu (đ); `null` khi không giới hạn hoặc gói không đủ credit cho một lần. */
  readonly perRunVnd: number | null
  /** `null` khi nguồn không có giá chạy lại, gói không giới hạn, hoặc không đủ credit cho một lần chạy lại. */
  readonly reruns: number | null
}

export type PlanCosts = {
  /** Credit một lần chạy tối ưu 3D (> 0). */
  readonly runCost: number
  /** Credit một lần chạy lại; `null` khi nguồn không có việc chạy lại. */
  readonly rerunCost: number | null
}

/** Làm tròn giá mỗi lần tới bội 10 đ: "≈ 530 ₫" đọc gọn hơn "≈ 526,67 ₫", và giá VND không có phần lẻ. */
const roundVnd = (value: number) => Math.round(value / 10) * 10

export function planFigures(plan: Pick<SubscriptionPlan, 'priceVnd' | 'monthlyCredits'>, { runCost, rerunCost }: PlanCosts): PlanFigures {
  const credits = plan.monthlyCredits
  if (credits === null) return { runs: null, perRunVnd: null, reruns: null }
  const runs = runCost > 0 ? Math.floor(credits / runCost) : 0
  const reruns = rerunCost !== null && rerunCost > 0 ? Math.floor(credits / rerunCost) : null
  return {
    runs,
    perRunVnd: runs > 0 ? roundVnd(plan.priceVnd / runs) : null,
    reruns: reruns !== null && reruns > 0 ? reruns : null,
  }
}
