/** Mức lương áp dụng cho một tháng: bản mới nhất bắt đầu từ tháng đó trở về trước; `null` khi chưa có bản nào như vậy. */
export function rateForMonth<T extends { readonly effectiveFrom: string }>(rates: readonly T[], month: string): T | null {
  return rates.reduce<T | null>((latest, rate) => {
    if (rate.effectiveFrom.slice(0, 7) > month) return latest
    return latest === null || rate.effectiveFrom > latest.effectiveFrom ? rate : latest
  }, null)
}
