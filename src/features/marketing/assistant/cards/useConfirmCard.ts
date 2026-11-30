import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { useT } from '@/lib/i18n'
import { proposalOnTripScreen, proposalTripPath } from '../assistant-proposal'
import { assistantSession } from '../assistant-session'
import { useOpenAssistantPage } from '../useOpenAssistantPage'
import { viewerEditing, viewerEditsPlan } from '../viewer-bridge'
import { cardReporter } from './card-report'
import { CARD_EXECUTORS, failedOutcome } from './card-executors'
import { ACTION_KEY, blocksWhileEditing, wireOutcome, type ActionCard, type CardOutcome } from './card-types'

/**
 * Nút Xác nhận của thẻ một việc (tối ưu tuyến, duyệt tuyến, duyệt phương án, duyệt tài xế). **Máy chủ chỉ soạn thẻ; việc ghi bắt đầu ở đây, khi người dùng bấm Xác nhận**, bằng API sẵn có của
 * màn tương ứng (`CARD_EXECUTORS`) và token của chính người đó — cùng vòng đời với thẻ đưa yêu cầu vào chuyến (`useConfirmProposal`), chỉ có một lời gọi thay cho nhiều:
 *
 * - **Một lần**: `startProposal` đổi thẻ sang `running` ngay lúc bấm, đồng bộ, trước lời gọi — bấm đúp, hay đóng rồi mở lại khung chat, không gửi lại gì. Việc chạy nằm trong closure và
 *   ghi kết quả vào phiên (`assistantSession`), không vào state của thành phần: đóng khung chat giữa chừng không làm mất kết quả.
 * - **Planner đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt thì không gửi gì** khi thẻ làm phương án xếp hàng lỗi thời (`blocksWhileEditing`: duyệt tuyến luôn, và thẻ có cảnh báo `STALES_PLANS` / `BACK_TO_DRAFT`;
 *   `viewerEditing` đọc lúc bấm), hay khi thẻ duyệt đúng phương án mà Planner đang chỉnh (`viewerEditsPlan`: Planner không duyệt phương án nguồn khi còn bản chỉnh): thẻ giữ nguyên ở `open`,
 *   `editsBlocked` đếm số lần bấm bị chặn để thẻ nói lý do và nói lại ở mỗi lần bấm.
 * - **Đăng xuất, đổi người hay "Bắt đầu lại" giữa lúc chạy** thì không ghi kết quả, không báo, không mở màn (`proposalRunning`): lời gọi đã đi bằng token người bấm, người khác không báo kết cục thay.
 * - **Báo kết cục về máy chủ** (`DONE` / `FAILED`; `cardReporter`): gửi rồi quên, sau khi thẻ đã báo xong.
 * - Xong và **thành công** thì mở màn chuyến qua `useOpenAssistantPage` (cùng các chốt như Lumo mở màn người dùng bảo mở, `askedAt` là đường dẫn lúc bấm) — trừ khi thẻ còn `nextSteps`: khi đó
 *   người dùng ở lại với thẻ, việc dẫn tiếp là của bước sau. Lỗi thì không tự đi đâu: thẻ có nút "Mở chuyến" để người dùng kiểm.
 */
export function useConfirmCard(entryId: number, card: ActionCard, onNavigate?: () => void): {
  /** `true` khi việc chạy vừa bắt đầu; `false` khi chưa gửi gì (Planner có bản chỉnh, hay thẻ không còn `open`). */
  readonly confirm: () => boolean
  readonly dismiss: () => void
  /** Số lần bấm bị chặn vì Planner đang Chỉnh sửa hay còn bản chỉnh chưa duyệt (0: chưa lần nào); cũng là `key` của dòng lý do. */
  readonly editsBlocked: number
} {
  const t = useT()
  const client = useQueryClient()
  const openPage = useOpenAssistantPage(onNavigate)
  const { pathname } = useLocation()
  const [editsBlocked, setEditsBlocked] = useState(0)
  const { report, dismiss } = cardReporter(entryId, card.id)

  function confirm(): boolean {
    if ((blocksWhileEditing(card) && viewerEditing()) || (card.type === 'APPROVE_PLAN' && viewerEditsPlan(card.target?.loadPlanId))) {
      setEditsBlocked((count) => count + 1)
      return false
    }
    if (!assistantSession.startProposal(entryId)) return false
    void run(pathname, assistantSession.cardConversationId(entryId), assistantSession.signedIn())
    return true
  }

  async function run(askedAt: string, conversationId: string | null, sender: string | null) {
    const execute = CARD_EXECUTORS[card.type]
    const outcome: CardOutcome = execute === undefined ? failedOutcome(new Error(`Loại thẻ ${card.type} chưa có việc để chạy`)) : await execute(card, { client }).catch(failedOutcome)
    // Hỏi trước khi đánh dấu xong: sau đó thẻ không còn `running`. Còn là việc chạy của người bấm (không bị đăng xuất, đổi người, "Bắt đầu lại" cắt)
    const ours = assistantSession.proposalRunning(entryId)
    const done = outcome.status === 'DONE'
    if (ours) assistantSession.setProposalResult(entryId, ACTION_KEY, done ? { ok: true } : { ok: false, error: outcome.error })
    assistantSession.endProposal(entryId)
    if (!ours) return
    // Gửi rồi quên: không chờ, không hiện lỗi
    void report(conversationId, wireOutcome(outcome), sender)
    if (done && card.nextSteps.length === 0) openPage({ label: t('assistant.proposal.open'), to: proposalTripPath(card) }, askedAt, (here) => proposalOnTripScreen(card, here))
  }

  return { confirm, dismiss, editsBlocked }
}
