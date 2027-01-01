/**
 * Phần credit so với credit tháng của gói (thuần). Bảng giá: credit cần cho số lần chạy khách chọn trên thanh kéo; màn Gói cước và credit:
 * số dư còn lại của kỳ. Ở Bảng giá tỷ lệ = credit cần (số lần × credit một
 * lần chạy) ÷ credit tháng của gói. Thùng xe của thẻ gói (`PlanTruck`) lấp kiện theo đúng tỷ lệ này; chữ dưới thùng nói cùng con số —
 * hình chỉ minh hoạ, chữ là nội dung.
 */
export type PlanLoad =
  /** Gói không giới hạn credit: không có tỷ lệ. */
  | { readonly kind: 'unlimited' }
  /** Đủ dùng; `percent` nguyên 0–100, `tiny` khi dưới 1 % (chữ nói "dưới 1 %", không làm tròn về 0). */
  | { readonly kind: 'fits'; readonly ratio: number; readonly percent: number; readonly tiny: boolean }
  /** Không đủ: `needed` là credit cần mỗi tháng (lớn hơn credit tháng của gói). */
  | { readonly kind: 'over'; readonly ratio: number; readonly needed: number }

export function planLoad(neededCredits: number, monthlyCredits: number | null): PlanLoad {
  if (monthlyCredits === null) return { kind: 'unlimited' }
  if (monthlyCredits <= 0) return { kind: 'over', ratio: Number.POSITIVE_INFINITY, needed: neededCredits }
  const ratio = Math.max(0, neededCredits) / monthlyCredits
  if (ratio > 1) return { kind: 'over', ratio, needed: neededCredits }
  const percent = Math.round(ratio * 100)
  return { kind: 'fits', ratio, percent, tiny: ratio > 0 && percent < 1 }
}

/** Số ô kiện trong thùng của hình: 6 dọc × 3 ngang × 3 tầng (`truck-geometry.ts`). */
export const TRUCK_SLOTS = 54
/** Số kiện tràn ra ngoài cửa tối đa — đủ để thấy "tràn", không thành đống. */
export const MAX_SPILL = 5

/**
 * Số kiện trong thùng và số kiện tràn của hình theo mức dùng: trong thùng làm tròn lên (dùng ít mấy cũng thấy ít nhất một kiện), kẹp ở
 * thùng đầy; tràn tăng theo phần vượt, từ 1 tới `MAX_SPILL` (vượt gấp đôi trở lên là tối đa).
 */
export function truckFill(load: PlanLoad): { inside: number; spill: number } {
  if (load.kind === 'unlimited') return { inside: 0, spill: 0 }
  if (load.kind === 'over') {
    const extra = Number.isFinite(load.ratio) ? load.ratio - 1 : 1
    return { inside: TRUCK_SLOTS, spill: Math.min(MAX_SPILL, Math.max(1, Math.round(extra * MAX_SPILL))) }
  }
  return { inside: Math.min(TRUCK_SLOTS, Math.ceil(load.ratio * TRUCK_SLOTS)), spill: 0 }
}
