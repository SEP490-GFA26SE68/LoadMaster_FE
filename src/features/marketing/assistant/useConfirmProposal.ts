import { useState } from 'react'
import { useLocation } from 'react-router'
import { useAssignBackendRequirementMutation } from '@/features/trips/useBackendTripQuery'
import { useT } from '@/lib/i18n'
import { proposalOnTripScreen, proposalTripPath, type AssistantProposal } from './assistant-proposal'
import { assistantSession } from './assistant-session'
import { useOpenAssistantPage } from './useOpenAssistantPage'
import { viewerEditing } from './viewer-bridge'

/**
 * Nút của thẻ đề xuất "đưa N yêu cầu giao vào chuyến". **Máy chủ chỉ soạn thẻ; việc ghi bắt đầu ở đây, khi người dùng bấm Xác nhận**, bằng API sẵn có
 * của màn chuyến (`POST /api/trips/{chuyến}/delivery-requirements/{yêu cầu}`, `useAssignBackendRequirementMutation`) và token của chính người đó.
 *
 * - **Từng yêu cầu một, lần lượt**: lời gọi sau chỉ đi khi lời gọi trước xong. Một yêu cầu lỗi (người khác đã đưa nó vào chuyến, thiếu kiện…) không
 *   dừng các yêu cầu còn lại; lỗi ghi theo từng yêu cầu, màn nói bằng câu của app (`dataErrorMessage`), không bao giờ chữ thô của máy chủ.
 * - **Mỗi yêu cầu đúng một lần**: `startProposal` đổi thẻ sang `running` ngay lúc bấm, đồng bộ, trước lời gọi đầu tiên — bấm đúp, hay hai thẻ
 *   cùng một mục, chỉ có một lần chạy.
 * - **Vòng gửi sống trong closure và ghi kết quả vào phiên** (`assistantSession`), không vào state của thành phần: đóng khung chat giữa chừng (thẻ bị
 *   gỡ) rồi mở lại vẫn thấy thẻ đang chạy hay đã xong, không gửi lại, không mất kết quả (`mutateAsync` vẫn chạy tiếp và vẫn làm mới danh sách
 *   sau khi thành phần bị gỡ).
 * - **Planner đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt thì không gửi gì** (`viewerEditing`, đọc lúc bấm): thêm yêu cầu làm phương án của chuyến lỗi thời,
 *   bản chỉnh mất công. Thẻ giữ nguyên ở `open` (`editsPending` để thẻ nói lý do); hết bản chỉnh thì bấm lại gửi bình thường.
 * - **Rời cuộc trò chuyện hay đổi người thì dừng**: trước mỗi lời gọi hỏi `proposalRunning` — "Bắt đầu lại", đổi người đăng nhập hay đăng xuất giữa
 *   chừng thì không gửi thêm lời gọi nào (người đăng nhập do `AssistantSignedIn` báo, không do nút mở trợ lý còn hay mất: đi giữa khung ứng dụng và
 *   màn toàn màn hình thì việc chạy vẫn tiếp tục); kết quả của mục đã mất bị bỏ im lặng, không lỗi chưa bắt. Yêu cầu chưa tới lượt thì thẻ ghi "chưa gửi".
 * - Xong cả mà **mọi yêu cầu đều vào** thì mở màn chuyến qua `useOpenAssistantPage` (cùng các chốt như khi Lumo mở màn người dùng bảo mở), với `askedAt`
 *   là đường dẫn lúc bấm. Có yêu cầu lỗi thì không tự đi đâu: thẻ có nút "Mở chuyến". `onNavigate` là việc đóng khung chat dưới 768 px trước khi mở.
 */
export function useConfirmProposal(entryId: number, proposal: AssistantProposal, onNavigate?: () => void): {
  /** `true` khi việc chạy vừa bắt đầu; `false` khi chưa gửi gì (Planner có bản chỉnh, hay thẻ không còn `open`). */
  readonly confirm: () => boolean
  readonly dismiss: () => void
  /** Lần bấm gần nhất bị chặn vì Planner đang có bản chỉnh: thẻ nói lý do cho tới lần bấm sau. */
  readonly editsPending: boolean
} {
  const t = useT()
  const { mutateAsync } = useAssignBackendRequirementMutation(proposal.tripId)
  const openPage = useOpenAssistantPage(onNavigate)
  const { pathname } = useLocation()
  const [editsPending, setEditsPending] = useState(false)

  function confirm(): boolean {
    if (viewerEditing()) {
      setEditsPending(true)
      return false
    }
    if (!assistantSession.startProposal(entryId)) return false
    void run(pathname)
    return true
  }

  async function run(askedAt: string) {
    let everyRequirementIn = true
    for (const { requirementId } of proposal.items) {
      if (!assistantSession.proposalRunning(entryId)) {
        everyRequirementIn = false
        break
      }
      try {
        await mutateAsync(requirementId)
        assistantSession.setProposalResult(entryId, requirementId, { ok: true })
      } catch (error) {
        everyRequirementIn = false
        assistantSession.setProposalResult(entryId, requirementId, { ok: false, error })
      }
    }
    // Hỏi trước khi đánh dấu xong: sau đó thẻ không còn `running`
    const open = everyRequirementIn && assistantSession.proposalRunning(entryId)
    assistantSession.endProposal(entryId)
    if (open) openPage({ label: t('assistant.proposal.open'), to: proposalTripPath(proposal) }, askedAt, (here) => proposalOnTripScreen(proposal, here))
  }

  return { confirm, dismiss: () => assistantSession.dismissProposal(entryId), editsPending }
}
