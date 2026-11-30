import { isLearningUnavailable, sendFeedback, type AssistantSurface } from './assistant-api'
import type { RatingChoice, RatingReason } from './assistant-feedback'
import { assistantSession, useAssistantSession, type AssistantEntry } from './assistant-session'
import { useAssistantSurface } from './assistant-surface'

type AiEntry = Extract<AssistantEntry, { kind: 'ai' }>

/**
 * Vòng gửi đánh giá của một câu trả lời: **mỗi lúc một lời gọi, theo thứ tự**, rồi dừng khi máy chủ đã giữ lựa chọn cuối. Trước mỗi lời gọi hỏi phiên (`nextRating`) gửi gì: lựa chọn mới
 * nhất nếu máy chủ chưa giữ — người dùng đổi ý giữa lúc đang gửi thì lựa chọn giữa chừng bị thay, không gửi —, hay `null` khi hết việc (kể cả mục đã mất: "Bắt đầu lại", đổi người). Vòng sống
 * ngoài thành phần (kết quả ghi vào mục của phiên): đóng khung chat giữa chừng không làm mất hay gửi lại. Người đăng nhập đổi (đăng xuất, người khác vào) thì không gửi tiếp bằng
 * token của người mới: coi như lỗi. 503 `ASSISTANT_LEARNING_UNAVAILABLE` tắt đánh giá cả phiên trang; lỗi khác đưa nút về điều máy chủ đang giữ.
 */
async function deliver(entry: AiEntry, replyId: string, surface: AssistantSurface) {
  const target = { surface, conversationId: entry.conversationId, replyId, guestKey: surface === 'public' ? assistantSession.guestKey() : null }
  const by = assistantSession.signedIn()
  for (;;) {
    const choice = assistantSession.nextRating(entry.id)
    if (choice === null) return
    if (surface === 'app' && assistantSession.signedIn() !== by) {
      assistantSession.failRating(entry.id)
      return
    }
    try {
      await sendFeedback(target, choice)
    } catch (error) {
      if (isLearningUnavailable(error)) assistantSession.setFeedbackOff()
      else assistantSession.failRating(entry.id)
      return
    }
    assistantSession.savedRating(entry.id, choice)
  }
}

/**
 * Đánh giá một câu trả lời của mô hình (`AssistantFeedback`). `shown`: câu có mã và máy chủ chưa báo tắt đánh giá (`feedbackOff`). Gửi tới hội thoại mà câu **thuộc về lúc nó về tới app**
 * (`entry.conversationId`), không tới hội thoại hiện tại của phiên. "Chưa tốt" đang chọn thì bấm lại nó không đổi gì (giữ lý do); chọn lý do thì gửi lại `DOWN` kèm `reason`.
 */
export function useReplyFeedback(entry: AiEntry) {
  const surface = useAssistantSurface()
  const { feedbackOff } = useAssistantSession()
  const { choice, failed } = entry.rating

  function choose(next: RatingChoice) {
    const { replyId } = entry
    if (replyId !== null && assistantSession.chooseRating(entry.id, next)) void deliver(entry, replyId, surface)
  }

  return {
    shown: entry.replyId !== null && !feedbackOff,
    choice,
    failed,
    up: () => choose({ rating: 'UP', reason: null }),
    down: () => {
      if (choice?.rating !== 'DOWN') choose({ rating: 'DOWN', reason: null })
    },
    reason: (reason: RatingReason) => choose({ rating: 'DOWN', reason }),
  }
}
