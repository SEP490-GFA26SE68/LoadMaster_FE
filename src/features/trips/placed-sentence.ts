import { useFormat, useT } from '@/lib/i18n'
import type { placedSummary } from './run-plan-cards'

/** Câu trả lời của một lần chạy: mọi phương án xếp đủ, cùng thiếu, hay mỗi phương án một số. `null` khi chuyến không có kiện nào. */
export function usePlacedSentence(placed: ReturnType<typeof placedSummary>, planCount: number): string | null {
  const t = useT()
  const format = useFormat()
  if (placed === null) return null
  const total = format.integer(placed.total)
  if (placed.min === placed.total) {
    return planCount === 1 ? t('serverRun.compare.allOne', { total }) : t('serverRun.compare.all', { plans: format.integer(planCount), total })
  }
  if (placed.min !== placed.max) return t('serverRun.compare.range', { min: format.integer(placed.min), max: format.integer(placed.max), total })
  return t(planCount === 1 ? 'serverRun.compare.partOne' : 'serverRun.compare.part', { placed: format.integer(placed.max), total })
}
