import { planLoad, type PlanLoad } from '@/components/plan/plan-load'

/** Phần credit còn lại của kỳ mà thùng xe trên thẻ Số dư vẽ ra; `null` khi không có mức của kỳ (hết hạn, chưa có gói) nên không vẽ thùng. */
export function balanceLoad(credit: { readonly balance: number; readonly unlimited: boolean }, monthlyCredits: number | null): PlanLoad | null {
  if (credit.unlimited) return FULL
  if (monthlyCredits === null || monthlyCredits <= 0) return null
  return planLoad(credit.balance, monthlyCredits)
}

/** Gói không giới hạn: thùng đầy, không kiện nào tràn. */
const FULL: PlanLoad = { kind: 'fits', ratio: 1, percent: 100, tiny: false }

/** Số lần chạy tối ưu còn đủ credit (làm tròn xuống); `null` khi giá một lần chạy không dùng được để chia. */
export function runsLeft(balance: number, runCost: number): number | null {
  if (!Number.isFinite(runCost) || runCost <= 0) return null
  return Math.max(0, Math.floor(balance / runCost))
}
