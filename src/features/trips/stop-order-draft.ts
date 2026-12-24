import type { StopItem } from './trip-summary'

/**
 * Thứ tự điểm giao đang sắp mà chưa chốt (bản nháp), thuần: chỉ làm việc với mã điểm. Bản nháp chỉ sống ở màn Chi tiết chuyến; lệnh chốt
 * (`stop-order-api.ts`) mới ghi thứ tự.
 */

/**
 * Bản nháp ghép với thứ tự vừa đọc lại từ kho: điểm còn trong chuyến giữ chỗ người dùng đã xếp, điểm không còn thì rời đi, điểm mới xếp
 * cuối — người khác thêm hay bớt một điểm không làm mất việc đang sắp.
 */
export function mergeDraft(draft: readonly string[] | null, saved: readonly string[]): readonly string[] {
  if (!draft) return saved
  const kept = draft.filter((id) => saved.includes(id))
  return [...kept, ...saved.filter((id) => !kept.includes(id))]
}

/** Đưa một điểm lên trước (`-1`) hoặc ra sau (`1`) một chỗ; ở hai đầu hàng thì không đổi gì. */
export function moveStop(ids: readonly string[], id: string, delta: -1 | 1): readonly string[] {
  const from = ids.indexOf(id)
  const to = from + delta
  if (from < 0 || to < 0 || to >= ids.length) return ids
  const next = [...ids]
  next.splice(from, 1)
  next.splice(to, 0, id)
  return next
}

/** Các điểm theo bản nháp: số là lượt giao mới, điểm bị dời giữ lượt đang lưu ở `savedNumber`. */
export function arrangedRows(rows: readonly StopItem[], ids: readonly string[]): StopItem[] {
  return ids.flatMap((id, index) => {
    const row = rows.find((item) => item.id === id)
    if (!row) return []
    const number = index + 1
    return [row.number === number ? row : { ...row, number, savedNumber: row.number }]
  })
}

export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index])
}

/** Cùng một tập điểm, không xét chỗ đứng. */
export function sameStops(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id))
}

export type OrderChange = {
  /** Lượt giao, từ 1. */
  number: number
  before: string | null
  after: string | null
  /** Lượt giao cũ của điểm đứng ở `after`; `null` khi điểm chưa có trong thứ tự cũ. */
  previous: number | null
  /** Điểm đứng ở `after` đổi chỗ so với thứ tự cũ. */
  moved: boolean
}

/** Thứ tự cũ và mới đặt cạnh nhau, mỗi lượt giao một dòng. */
export function orderChanges(before: readonly string[], after: readonly string[]): OrderChange[] {
  return Array.from({ length: Math.max(before.length, after.length) }, (_, index) => {
    const next = after[index] ?? null
    const old = next === null ? -1 : before.indexOf(next)
    return {
      number: index + 1,
      before: before[index] ?? null,
      after: next,
      previous: old < 0 ? null : old + 1,
      moved: old !== index,
    }
  })
}
