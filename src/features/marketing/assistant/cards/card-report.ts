import { reportOutcome } from '../assistant-api'
import type { CardOutcomeDto } from '../assistant-dto'
import { DISMISSED_OUTCOME } from '../assistant-proposal'
import { assistantSession } from '../assistant-session'

/**
 * Báo kết cục của một thẻ về máy chủ — chỗ chung của thẻ đưa yêu cầu vào chuyến (`useConfirmProposal`) và thẻ một việc (`useConfirmCard`). `report` báo tới hội thoại **ghi trên mục của thẻ**
 * (`conversationId`: `cardConversationId`, hội thoại lúc câu trả lời mang thẻ về tới app) **chỉ khi người đang đăng nhập vẫn là `sender`** — người đã bấm, đọc lúc bấm (`signedIn`):
 * `reportOutcome` hỏi lại điều đó trước **mỗi** lần gửi, kể cả lần thử lại sau khi mất mạng — token lấy lúc gửi, nên người đã đăng xuất hay người khác đã vào thì lời báo không được
 * đi. `true` khi máy chủ nhận; `false` khi không báo được — thẻ không có mã (máy chủ cũ), không có hội thoại, không còn là người gửi, hay máy chủ không nhận. Không bao giờ ném, nên nơi
 * gọi chỉ cần `void`. `dismiss`: "Bỏ qua" — chỉ khi chưa ai bấm Xác nhận; báo `DISMISSED` đúng một lần.
 */
export function cardReporter(entryId: number, cardId: string | null): {
  readonly report: (conversationId: string | null, outcome: CardOutcomeDto, sender: string | null) => Promise<boolean>
  readonly dismiss: () => void
} {
  function report(conversationId: string | null, outcome: CardOutcomeDto, sender: string | null): Promise<boolean> {
    if (cardId === null || conversationId === null) return Promise.resolve(false)
    return reportOutcome(conversationId, cardId, outcome, () => assistantSession.signedIn() === sender)
  }

  function dismiss() {
    if (assistantSession.dismissProposal(entryId)) void report(assistantSession.cardConversationId(entryId), DISMISSED_OUTCOME, assistantSession.signedIn())
  }

  return { report, dismiss }
}
