import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { refreshAfterAssign, useAssignBackendRequirementMutation } from '@/features/trips/useBackendTripQuery'
import { useT } from '@/lib/i18n'
import { reportOutcome } from './assistant-api'
import type { CardOutcomeDto } from './assistant-dto'
import { DISMISSED_OUTCOME, outcomeOf, proposalOnTripScreen, proposalTripPath, stopsRun, type AssistantProposal, type ProposalResult } from './assistant-proposal'
import { assistantSession } from './assistant-session'
import { useOpenAssistantPage } from './useOpenAssistantPage'
import { viewerEditing } from './viewer-bridge'

/**
 * Nút của thẻ đề xuất "đưa N yêu cầu giao vào chuyến". **Máy chủ chỉ soạn thẻ; việc ghi bắt đầu ở đây, khi người dùng bấm Xác nhận**, bằng API sẵn có
 * của màn chuyến (`POST /api/trips/{chuyến}/delivery-requirements/{yêu cầu}`, `useAssignBackendRequirementMutation`) và token của chính người đó.
 *
 * - **Từng yêu cầu một, lần lượt**: lời gọi sau chỉ đi khi lời gọi trước xong. Một yêu cầu lỗi (người khác đã đưa nó vào chuyến, thiếu kiện…) không
 *   dừng các yêu cầu còn lại; lỗi ghi theo từng yêu cầu, màn nói bằng câu của app (`dataErrorMessage`), không bao giờ chữ thô của máy chủ. **Ngoại lệ: mất
 *   mạng hay hết giờ chờ** (`NETWORK_ERROR`, `TIMEOUT` — `stopsRun`) thì các yêu cầu sau không được gửi (chúng cũng sẽ hỏng): chúng là "chưa gửi", và không tự
 *   gửi lại khi có mạng.
 * - **Mỗi yêu cầu đúng một lần**: `startProposal` đổi thẻ sang `running` ngay lúc bấm, đồng bộ, trước lời gọi đầu tiên — bấm đúp, hay hai thẻ
 *   cùng một mục, chỉ có một lần chạy.
 * - **Không chờ màn tải lại giữa các yêu cầu**: lời gọi gửi yêu cầu tắt việc làm mới của nó (`refresh: false`); sau yêu cầu cuối, danh sách yêu cầu giao và
 *   các truy vấn của chuyến được làm mới **một lần** (`refreshAfterAssign`) — kể cả khi việc chạy bị dừng giữa chừng hay mọi dòng đều lỗi, miễn đã có ít nhất
 *   một yêu cầu được gửi (vào được hay lỗi: lỗi mất mạng / hết giờ chờ có thể đã tới máy chủ, lỗi "không còn chờ xếp chuyến" nghĩa là danh sách trên màn đã
 *   cũ); chưa gửi yêu cầu nào thì không làm mới. Việc đó không được `await`: báo xong không chờ màn tải lại, nhưng đánh dấu cũ là đồng bộ và
 *   nằm **trước** lúc mở màn chuyến, nên màn chuyến mở ra tải dữ liệu mới. Nó chạy **sau** `endProposal` và lỗi văng ngay của nó bị bỏ qua: thẻ không bao giờ
 *   kẹt ở "Đang đưa vào chuyến…" vì việc làm mới. (Hộp "Thêm yêu cầu giao" dùng cùng lời gọi nhưng giữ cách cũ: làm mới rồi chờ.)
 * - **Vòng gửi sống trong closure và ghi kết quả vào phiên** (`assistantSession`), không vào state của thành phần: đóng khung chat giữa chừng (thẻ bị
 *   gỡ) rồi mở lại vẫn thấy thẻ đang chạy hay đã xong, không gửi lại, không mất kết quả (`mutateAsync` vẫn chạy tiếp và `QueryClient` giữ trong closure
 *   vẫn làm mới danh sách sau khi thành phần bị gỡ).
 * - **Planner đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt thì không gửi gì** (`viewerEditing`, đọc lúc bấm — đang ở chế độ Chỉnh sửa là đủ, chưa cần có bản
 *   chỉnh): thêm yêu cầu làm phương án của chuyến lỗi thời, bản chỉnh mất công. Thẻ giữ nguyên ở `open` (`editsBlocked` đếm số lần bấm bị chặn để thẻ nói lý do,
 *   và nói lại lý do ở mỗi lần bấm); hết bản chỉnh và về chế độ Xem thì bấm lại gửi bình thường.
 * - **Rời cuộc trò chuyện hay đổi người thì dừng**: trước mỗi lời gọi hỏi `proposalRunning` — "Bắt đầu lại", đổi người đăng nhập hay đăng xuất giữa
 *   chừng thì không gửi thêm lời gọi nào (người đăng nhập do `AssistantSignedIn` báo, không do nút mở trợ lý còn hay mất: đi giữa khung ứng dụng và
 *   màn toàn màn hình thì việc chạy vẫn tiếp tục); kết quả của mục đã mất bị bỏ im lặng, không lỗi chưa bắt. Yêu cầu chưa tới lượt thì thẻ ghi "chưa gửi".
 * - **Báo kết cục về máy chủ** (`reportOutcome`, thẻ có mã `proposal.id`; máy chủ cũ không gửi mã thì không báo gì): khi mọi yêu cầu đã xong (`DONE` / `PARTIAL` /
 *   `FAILED`, kể cả việc chạy dừng vì mất mạng — dòng gặp lỗi mạng là lỗi, dòng chưa gửi không tính) và khi người dùng bấm Bỏ qua (`DISMISSED`), tới hội thoại **ghi trên mục của
 *   thẻ** (`cardConversationId`: hội thoại lúc câu trả lời kèm thẻ về tới app) — không tới hội thoại hiện tại của phiên, có thể đã khác từ đó.
 *   **Gửi rồi quên**: sau `endProposal` (thẻ đã báo xong), không chờ và không hiện lỗi; thẻ nói xong, làm mới và mở chuyến như không có nó. Việc chạy bị dừng vì đăng xuất,
 *   đổi người hay "Bắt đầu lại" thì **không báo** — người khác không được báo kết cục thay người đã bấm, và cuộc trò chuyện đã bỏ. **Lần thử lại khi mất mạng cũng chỉ của người
 *   đã bấm**: người đăng nhập lúc bấm được nhớ, và `reportOutcome` hỏi lại trước mỗi lần gửi — đăng xuất hay đổi người trong lúc chờ thì không gửi lần nào nữa.
 * - Xong cả mà **mọi yêu cầu đều vào** thì mở màn chuyến qua `useOpenAssistantPage` (cùng các chốt như khi Lumo mở màn người dùng bảo mở), với `askedAt`
 *   là đường dẫn lúc bấm. Có yêu cầu lỗi thì không tự đi đâu: thẻ có nút "Mở chuyến". `onNavigate` là việc đóng khung chat dưới 768 px trước khi mở.
 */
export function useConfirmProposal(entryId: number, proposal: AssistantProposal, onNavigate?: () => void): {
  /** `true` khi việc chạy vừa bắt đầu; `false` khi chưa gửi gì (Planner có bản chỉnh, hay thẻ không còn `open`). */
  readonly confirm: () => boolean
  readonly dismiss: () => void
  /**
   * Số lần bấm đã bị chặn vì Planner đang Chỉnh sửa hay còn bản chỉnh chưa duyệt (0: chưa lần nào). Thẻ nói lý do khi nó > 0, và dùng nó làm `key` của
   * dòng lý do: bấm lần nữa khi vẫn bị chặn thì chữ y hệt, nên mỗi lần bấm là một phần tử mới để vùng `status` có thay đổi cho trình đọc màn hình
   * (chưa thử với trình đọc thật).
   */
  readonly editsBlocked: number
} {
  const t = useT()
  const client = useQueryClient()
  const { mutateAsync } = useAssignBackendRequirementMutation(proposal.tripId, { refresh: false })
  const openPage = useOpenAssistantPage(onNavigate)
  const { pathname } = useLocation()
  const [editsBlocked, setEditsBlocked] = useState(0)

  /**
   * Báo kết cục của thẻ này tới hội thoại của thẻ (`conversationId`: cái ghi trên mục của thẻ, `cardConversationId`) **chỉ khi người đang đăng nhập vẫn là `sender`** — người
   * đã bấm, đọc lúc bấm (`signedIn`). `reportOutcome` hỏi lại điều đó trước **mỗi** lần gửi, kể cả lần thử lại sau khi mất mạng: token lấy lúc gửi, nên người đã đăng xuất hay
   * người khác đã vào thì lời báo không được đi (không token, hay token của người khác). `true` khi máy chủ nhận; `false` khi không báo được — thẻ không có mã (máy chủ cũ),
   * không có hội thoại, không còn là người gửi, hay máy chủ không nhận. Không bao giờ ném, nên nơi gọi chỉ cần `void` — hay `await` khi bước sau của chuỗi cần biết.
   */
  function report(conversationId: string | null, outcome: CardOutcomeDto, sender: string | null): Promise<boolean> {
    if (proposal.id === null || conversationId === null) return Promise.resolve(false)
    return reportOutcome(conversationId, proposal.id, outcome, () => assistantSession.signedIn() === sender)
  }

  function confirm(): boolean {
    if (viewerEditing()) {
      setEditsBlocked((count) => count + 1)
      return false
    }
    if (!assistantSession.startProposal(entryId)) return false
    void run(pathname, assistantSession.cardConversationId(entryId), assistantSession.signedIn())
    return true
  }

  function dismiss() {
    if (assistantSession.dismissProposal(entryId)) void report(assistantSession.cardConversationId(entryId), DISMISSED_OUTCOME, assistantSession.signedIn())
  }

  async function run(askedAt: string, conversationId: string | null, sender: string | null) {
    const results: Record<string, ProposalResult> = {}
    let everyRequirementIn = true
    // Đã gửi yêu cầu nào chưa (vào được hay lỗi): yêu cầu báo lỗi mất mạng / hết giờ có thể đã tới máy chủ, lỗi "không còn chờ xếp chuyến" nghĩa là danh sách
    // trên màn đã cũ; yêu cầu về sau khi việc chạy đã bị dừng cũng tính (nó vẫn vào chuyến ở máy chủ)
    let anyRequestSent = false
    for (const { requirementId } of proposal.items) {
      if (!assistantSession.proposalRunning(entryId)) {
        everyRequirementIn = false
        break
      }
      anyRequestSent = true
      try {
        await mutateAsync(requirementId)
        results[requirementId] = { ok: true }
        assistantSession.setProposalResult(entryId, requirementId, { ok: true })
      } catch (error) {
        everyRequirementIn = false
        results[requirementId] = { ok: false, error }
        assistantSession.setProposalResult(entryId, requirementId, { ok: false, error })
        // Mất mạng hay hết giờ chờ: các yêu cầu sau cũng hỏng, nên không gửi — chúng là "chưa gửi", và không tự gửi lại khi có mạng
        if (stopsRun(error)) break
      }
    }
    // Hỏi trước khi đánh dấu xong: sau đó thẻ không còn `running`. Còn là việc chạy của người bấm (không bị đăng xuất, đổi người, "Bắt đầu lại" cắt)
    const ours = assistantSession.proposalRunning(entryId)
    const open = everyRequirementIn && ours
    // Báo xong trước mọi việc còn lại: không gì sau đây được phép để thẻ kẹt ở "Đang đưa vào chuyến…"
    assistantSession.endProposal(entryId)
    // Gửi rồi quên: không chờ, không hiện lỗi; việc chạy đã bị cắt thì không báo
    if (ours) void report(conversationId, outcomeOf(proposal, results), sender)
    // Làm mới một lần, không chờ tải xong; sau khi báo xong nhưng trước khi mở màn chuyến (đánh dấu cũ là đồng bộ). Việc này chỉ là phần phụ:
    // nếu nó văng lỗi ngay thì bỏ qua, thẻ đã báo xong và vẫn mở màn chuyến
    if (anyRequestSent) {
      try {
        void refreshAfterAssign(client)
      } catch {
        // Bỏ qua: việc làm mới chỉ là phần phụ, thẻ đã báo xong
      }
    }
    if (open) openPage({ label: t('assistant.proposal.open'), to: proposalTripPath(proposal) }, askedAt, (here) => proposalOnTripScreen(proposal, here))
  }

  return { confirm, dismiss, editsBlocked }
}
