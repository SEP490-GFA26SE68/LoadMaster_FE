/** Bước xếp mà ở đó kiện cuối của một điểm giao đã lên xe. */
export type StopCompletion = { readonly step: number; readonly stopNumber: number }

/** Điểm giao nào xếp xong ở bước nào, theo thứ tự xong. */
export function stopCompletions(placements: readonly { readonly step: number; readonly stop: number }[]): readonly StopCompletion[] {
  const last = new Map<number, number>()
  for (const { step, stop } of placements) last.set(stop, Math.max(last.get(stop) ?? 0, step))
  return [...last].map(([stopNumber, step]) => ({ step, stopNumber })).sort((a, b) => a.step - b.step)
}

/** Số của các điểm giao đã đủ kiện trên xe khi mô phỏng đứng ở `step`. */
export const stopsLoadedAt = (completions: readonly StopCompletion[], step: number) =>
  completions.filter((completion) => completion.step <= step).map(({ stopNumber }) => stopNumber)
