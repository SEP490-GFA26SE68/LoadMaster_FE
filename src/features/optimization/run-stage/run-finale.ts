import type { RevisionThumbnail } from '@/components/revision-thumbnail'
import type { PlanObjective } from '@/domain/models'
import { DROP_MS } from './run-truck-boxes'

/** Một thẻ của cảnh kết: số và hình của một phương án đã lưu, chung cho máy chủ và kho mẫu. */
export type FinaleCard = {
  readonly key: string
  /** `A` · `B` · `C`; phương án cũ không có nhãn thì `null`. */
  readonly label: string | null
  readonly objective: PlanObjective | null
  readonly placed: number
  readonly total: number
  readonly volumePercent: number | null
  /** `null`: không dựng được hình từ chỗ xếp thật — thẻ chỉ có số, không khung rỗng. */
  readonly thumbnail: RevisionThumbnail | null
}

const MAX_CARDS = 3
/** Thẻ sau bắt đầu dựng chậm hơn thẻ trước. */
export const CARD_STAGGER_MS = 250
/** Một thẻ: từ kiện đầu tới khi kiện cuối rơi xong. */
export const CARD_BUILD_MS = 900
/** Giữ hình cuối trước khi mở So sánh. */
const CARD_HOLD_MS = 350

/** Cảnh kết kéo dài bao lâu với `cards` thẻ: dựng lần lượt rồi giữ hình cuối, không quá 1,8 giây. */
export function finaleMs(cards: number): number {
  const shown = Math.min(cards, MAX_CARDS)
  return shown <= 0 ? 0 : (shown - 1) * CARD_STAGGER_MS + CARD_BUILD_MS + CARD_HOLD_MS
}

/** Mốc rơi của kiện đầu và quãng rải tới kiện cuối ở thẻ thứ `index` (`ThumbnailFrame build`). */
export const cardBuild = (index: number) => ({ startMs: index * CARD_STAGGER_MS, spanMs: CARD_BUILD_MS - DROP_MS })

/** Các thẻ của cảnh kết: tối đa ba. */
export const finaleCards = (cards: readonly FinaleCard[]): readonly FinaleCard[] => cards.slice(0, MAX_CARDS)
