import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import type { OptimizationActionScope } from '@/features/optimization/initial-optimization-action'
import { useT } from '@/lib/i18n'
import { chainWatch, continueChain, type ChainWatch } from '../assistant-chain'
import { proposalOnTripScreen, proposalTripPath } from '../assistant-proposal'
import { assistantSession } from '../assistant-session'
import { useOpenAssistantPage } from '../useOpenAssistantPage'
import { viewerEditing, viewerEditsPlan } from '../viewer-bridge'
import { cardReporter } from './card-report'
import { CARD_EXECUTORS, failedOutcome, type CardContext } from './card-executors'
import { ACTION_KEY, blocksWhileEditing, wireOutcome, type ActionCard, type CardOutcome } from './card-types'
import { onSetupScreen } from './setup-screen'

/**
 * Nút Xác nhận của thẻ một việc (tối ưu tuyến, duyệt tuyến, chạy tối ưu 3D, duyệt phương án, duyệt tài xế). **Máy chủ chỉ soạn thẻ; việc ghi bắt đầu ở đây, khi người dùng bấm Xác nhận**, bằng API sẵn có của
 * màn tương ứng (`CARD_EXECUTORS`) và token của chính người đó — cùng vòng đời với thẻ đưa yêu cầu vào chuyến (`useConfirmProposal`), chỉ có một việc thay cho nhiều:
 *
 * - **Một lần**: `startProposal` đổi thẻ sang `running` ngay lúc bấm, đồng bộ, trước lời gọi — bấm đúp, hay đóng rồi mở lại khung chat, không gửi lại gì. Việc chạy nằm trong closure và
 *   ghi kết quả vào phiên (`assistantSession`), không vào state của thành phần: đóng khung chat giữa chừng không làm mất kết quả — kể cả việc theo dõi lần chạy tối ưu 3D, chạy tới 5 phút.
 * - **Planner đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt thì không gửi gì** khi thẻ làm phương án xếp hàng lỗi thời (`blocksWhileEditing`: duyệt tuyến luôn, và thẻ có cảnh báo `STALES_PLANS` / `BACK_TO_DRAFT`;
 *   `viewerEditing` đọc lúc bấm), hay khi thẻ duyệt đúng phương án mà Planner đang chỉnh (`viewerEditsPlan`: Planner không duyệt phương án nguồn khi còn bản chỉnh): thẻ giữ nguyên ở `open`,
 *   `editsBlocked` đếm số lần bấm bị chặn để thẻ nói lý do và nói lại ở mỗi lần bấm.
 * - **Thẻ chạy tối ưu 3D của một chuyến chạy từng thẻ một**: có thẻ tối ưu khác của chính chuyến này đang chạy thì bấm không gửi gì (`busyBlocked`, cùng cách như `editsBlocked`). Màn Thiết lập tối ưu của chính chuyến
 *   này đang mở thì cũng không: màn đó chỉ đọc hành động lúc dựng, nút "Chạy tối ưu" của nó vẫn bật nên lần chạy thứ hai là credit thứ hai (thẻ không có nút Xác nhận ở đó và nói một dòng chỉ về nút của màn;
 *   chốt ở đây là lớp thứ hai, hỏi cả `window.location` phòng lúc trang vừa chuyển mà thẻ chưa vẽ lại — bấm lúc đó không gửi gì, không nói gì thêm: thẻ vẽ lại là dòng chỉ về màn hiện ra, và rời màn thì biến mất).
 *   Màn đó mở **trong lúc thẻ đang chờ** (lần đọc job của hành động cũ) thì việc chạy tự dừng trước khi lưu khoá (`CardOutcome.notStarted`): thẻ về `open` như một lần bấm bị chặn, không báo gì, không tự đi tiếp.
 *   Credit và khoá một lần: `run-optimization.ts`.
 * - **Đăng xuất, đổi người hay "Bắt đầu lại" giữa lúc chạy** thì không ghi kết quả, không báo, không mở màn, không tự đi tiếp (`proposalRunning`): lời gọi đã đi bằng token người bấm, người khác không báo kết cục thay.
 * - **Báo kết cục về máy chủ** (`DONE` / `FAILED`; `cardReporter`): gửi rồi quên, sau khi thẻ đã báo xong. Kết cục **chưa biết** (`CardOutcome.unreported`: thẻ tối ưu 3D quá 5 phút, mất mạng lúc tạo lần chạy…)
 *   không báo gì — với Lumo thẻ vẫn mở.
 * - Xong và **thành công** thì mở màn chuyến qua `useOpenAssistantPage` (cùng các chốt như Lumo mở màn người dùng bảo mở, `askedAt` là đường dẫn lúc bấm; thẻ tối ưu 3D mở màn So sánh của lần chạy, như màn
 *   Thiết lập tối ưu) — trừ khi thẻ còn `nextSteps`: khi đó người dùng ở lại với thẻ, và khi máy chủ đã nhận lời báo `DONE`, chuỗi bước tự gửi lượt "Tiếp tục các bước còn lại" (`assistant-chain.ts`). Lỗi thì không
 *   tự đi đâu: thẻ có nút "Mở chuyến" (thẻ tối ưu 3D: "Xem tiến độ") để người dùng kiểm.
 */
export function useConfirmCard(entryId: number, card: ActionCard, onNavigate?: () => void): {
  /** `true` khi việc chạy vừa bắt đầu; `false` khi chưa gửi gì (Planner có bản chỉnh, thẻ cùng chuyến đang chạy, hay thẻ không còn `open`). */
  readonly confirm: () => boolean
  readonly dismiss: () => void
  /** Số lần bấm bị chặn vì Planner đang Chỉnh sửa hay còn bản chỉnh chưa duyệt (0: chưa lần nào); cũng là `key` của dòng lý do. */
  readonly editsBlocked: number
  /** Số lần bấm bị chặn vì một thẻ tối ưu 3D khác của chuyến này đang chạy; cũng là `key` của dòng lý do. */
  readonly busyBlocked: number
} {
  const t = useT()
  const client = useQueryClient()
  const openPage = useOpenAssistantPage(onNavigate)
  const { pathname } = useLocation()
  const user = useAuthSafe()?.user
  const [editsBlocked, setEditsBlocked] = useState(0)
  const [busyBlocked, setBusyBlocked] = useState(0)
  const { report, dismiss } = cardReporter(entryId, card.id)

  /** Phạm vi người / công ty / chuyến của hành động tối ưu trong `sessionStorage`, đúng như màn Thiết lập tối ưu dựng nó; `null` khi người bấm không thuộc công ty nào. */
  function scopeOf(): OptimizationActionScope | null {
    return user?.companyId === undefined || user.companyId === '' ? null : { userId: user.id, companyId: user.companyId, tripId: card.tripId }
  }

  function confirm(): boolean {
    if ((blocksWhileEditing(card) && viewerEditing()) || (card.type === 'APPROVE_PLAN' && viewerEditsPlan(card.target?.loadPlanId))) {
      setEditsBlocked((count) => count + 1)
      return false
    }
    if (card.type === 'RUN_OPTIMIZATION') {
      // Màn Thiết lập tối ưu của chính chuyến này đang dựng: chạy ở đó, không chen vào (màn đó không thấy lần chạy của thẻ). Hỏi cả `window.location`: nó đổi đồng bộ khi điều hướng, trước lúc React vẽ lại
      if (onSetupScreen(card, pathname) || onSetupScreen(card, window.location.pathname)) return false
      if (assistantSession.optimizationRunning(entryId, card.tripId)) {
        setBusyBlocked((count) => count + 1)
        return false
      }
    }
    if (!assistantSession.startProposal(entryId)) return false
    const sender = assistantSession.signedIn()
    // Mốc của chuỗi bước chụp **ngay lúc bấm**: câu người dùng gõ trong lúc thẻ chạy ("dừng lại") cũng dừng chuỗi
    void run(pathname, assistantSession.cardConversationId(entryId), sender, scopeOf(), chainWatch(entryId, sender))
    return true
  }

  async function run(askedAt: string, conversationId: string | null, sender: string | null, scope: OptimizationActionScope | null, watch: ChainWatch) {
    const execute = CARD_EXECUTORS[card.type]
    const context: CardContext = {
      client,
      run: {
        scope,
        alive: () => assistantSession.proposalRunning(entryId),
        progress: (progress) => assistantSession.setProposalProgress(entryId, progress),
        // Đường dẫn **lúc hỏi**, không phải lúc bấm: người dùng đi nơi khác trong lúc thẻ chờ
        setupOpen: () => onSetupScreen(card, window.location.pathname),
      },
    }
    const outcome: CardOutcome = execute === undefined ? failedOutcome(new Error(`Loại thẻ ${card.type} chưa có việc để chạy`)) : await execute(card, context).catch(failedOutcome)
    // Chưa làm gì (màn Thiết lập tối ưu mở giữa chừng): như lần bấm bị chặn — thẻ về `open`, không kết quả, không báo, không chuỗi bước
    if (outcome.notStarted === true) {
      assistantSession.reopenProposal(entryId)
      return
    }
    // Hỏi trước khi đánh dấu xong: sau đó thẻ không còn `running`. Còn là việc chạy của người bấm (không bị đăng xuất, đổi người, "Bắt đầu lại" cắt)
    const ours = assistantSession.proposalRunning(entryId)
    const done = outcome.status === 'DONE'
    if (ours) assistantSession.setProposalResult(entryId, ACTION_KEY, done ? { ok: true } : { ok: false, error: outcome.error })
    assistantSession.endProposal(entryId)
    if (!ours) return
    // Gửi rồi quên: không chờ, không hiện lỗi. Kết cục chưa biết thì không báo gì. Xong mà còn bước tiếp thì chuỗi bước chờ lời báo này, với mốc chụp lúc bấm (`assistant-chain.ts`)
    const received = outcome.unreported === true ? Promise.resolve(false) : report(conversationId, wireOutcome(outcome), sender)
    if (done && card.nextSteps.length > 0) void continueChain(watch, received)
    if (done && card.nextSteps.length === 0) {
      const to = outcome.openTo ?? proposalTripPath(card)
      // Đích riêng (màn So sánh của lần chạy) không phải màn chuyến, nên "đang ở màn chuyến rồi" không phải lý do để không mở
      openPage({ label: t('assistant.proposal.open'), to }, askedAt, outcome.openTo === undefined ? (here) => proposalOnTripScreen(card, here) : undefined)
    }
  }

  return { confirm, dismiss, editsBlocked, busyBlocked }
}
