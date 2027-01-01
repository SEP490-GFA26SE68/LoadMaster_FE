import { useMutation } from '@tanstack/react-query'
import { LUMO_NAME } from '@/components/brand/Lumo'
import { useT, type TFunction } from '@/lib/i18n'
import { askAssistant, type AssistantAskContext, type AssistantLink, type AssistantQuestion, type AssistantReply, type AssistantSurface } from './assistant-api'
import { NO_RATING } from './assistant-feedback'
import type { AssistantContext } from './assistant-kb'
import { thinkingPace } from './assistant-pace'
import { NEW_RUN } from './assistant-proposal'
import { assistantSession } from './assistant-session'
import { unavailableKey } from './assistant-unavailable'
import { dispatchUiActions } from './viewer-bridge'

/** `askedAt`: đường dẫn của màn lúc gửi câu hỏi — `onNavigate` cần để biết người dùng có còn ở đó khi câu trả lời về không. */
type Ask = AssistantQuestion & { readonly generation: number; readonly context: AssistantAskContext; readonly askedAt: string }

const current = (ask: Ask) => ask.generation === assistantSession.generation()

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Chữ chính của câu sẽ hiện, theo ngôn ngữ đang chọn — đúng câu khung chat vẽ (`AssistantLog`, `TopicAnswer`). Câu chủ đề chỉ tính câu
 * trả lời chính, không tính phần dựng từ dữ liệu (danh sách gói, các bước): đủ để nhịp tỉ lệ với độ dài thật.
 */
function replyText(reply: AssistantReply, t: TFunction, context: AssistantContext, surface: AssistantSurface): string {
  switch (reply.kind) {
    case 'text':
      return reply.text
    case 'smallTalk':
      return t(`assistant.smallTalk.${reply.smallTalk}`, { name: LUMO_NAME })
    case 'fallback':
      return t('assistant.fallback')
    case 'unavailable':
      return t(unavailableKey(reply.reason, surface))
    case 'topic':
      return reply.topicId === 'start' && context.selfSignUp ? t('assistant.topics.start.answerSelf') : t(`assistant.topics.${reply.topicId}.answer`)
  }
}

/**
 * Hỏi trợ lý. Câu trả lời ghi vào cuộc trò chuyện ở `onSuccess` / `onError` của chính mutation (không phải của từng lần `mutate`), nên
 * khách đóng khung chat giữa lúc chờ thì câu trả lời vẫn vào cuộc trò chuyện; khách đã "Bắt đầu lại" thì câu trả lời về muộn bị bỏ. Câu
 * của mô hình mang mã hội thoại: lượt sau nói tiếp hội thoại đó; thẻ đề xuất kèm theo (nếu có) vào cùng mục, chưa ai bấm (`NEW_RUN`). Câu hỏi gửi từ Planner (kèm `viewer`) thì lệnh giao diện của câu trả lời
 * chuyển cho Planner qua `viewer-bridge.ts`. Câu trả lời có lệnh mở màn (`navigate`, người dùng vừa bảo Lumo mở) thì `onNavigate` được gọi một
 * lần, ngay sau khi câu trả lời vào cuộc trò chuyện, kèm đường dẫn lúc hỏi; có mở thật không là việc của `pageToOpen`. Không có khoá Query
 * nào: câu trả lời không lưu ở cache.
 *
 * **Nhịp trả lời đặt ở đây, một chỗ** (`assistant-pace.ts`): câu trả lời — gõ, gợi ý hay "Hỏi Lumo chi tiết" — chỉ trả về khi đã qua
 * đích tính từ lúc gửi (2–6 giây theo độ dài câu hỏi và câu sẽ hiện), nên `pending` và hiệu ứng "đang trả lời" kéo dài tới đúng lúc câu
 * hiện. Câu về muộn hơn đích thì hiện ngay; lỗi báo ngay, không chờ. `answerContext` chọn đúng biến thể câu soạn sẵn đang hiện.
 */
export function useAskAssistantMutation(answerContext: AssistantContext, onNavigate?: (navigate: AssistantLink, askedAt: string) => void) {
  const t = useT()
  return useMutation({
    mutationFn: async ({ question, topicId, escalate, retry, context }: Ask) => {
      const sentAt = Date.now()
      const reply = await askAssistant({ question, topicId, ...(escalate ? { escalate } : {}), ...(retry ? { retry } : {}) }, context)
      const remaining = sentAt + thinkingPace(question.length, replyText(reply, t, answerContext, context.surface).length) - Date.now()
      if (remaining > 0) await wait(remaining)
      return reply
    },
    onSuccess: (reply, ask) => {
      if (!current(ask)) return
      if (reply.kind === 'text') {
        assistantSession.setConversationId(ask.context.surface, reply.conversationId)
        const { text, links, handoff, uiActions, navigate, proposal, replyId, conversationId } = reply
        // Mã câu trả lời và hội thoại của nó ở lại trên mục: đánh giá gửi tới đúng đó, kể cả khi cuộc trò chuyện đã sang hội thoại khác
        assistantSession.append({ kind: 'ai', text, links, handoff, uiActions, preparedAt: new Date().toISOString(), proposal, run: NEW_RUN, replyId, conversationId, rating: NO_RATING })
        // Lệnh giao diện chạy đúng một lần, khi câu trả lời vừa về — không chạy lại khi mở lại khung chat hay dựng lại lịch sử.
        if (ask.context.viewer) dispatchUiActions(uiActions, ask.context.viewer.loadPlanId)
        // Mở màn cũng đúng một lần, ở đây: dựng lại lịch sử không đi qua đây nên không mở lại
        if (navigate !== null) onNavigate?.(navigate, ask.askedAt)
        return
      }
      if (reply.kind === 'smallTalk') {
        assistantSession.append({ kind: 'smallTalk', smallTalk: reply.smallTalk })
        return
      }
      if (reply.kind === 'fallback') {
        assistantSession.append({ kind: 'fallback' })
        return
      }
      if (reply.kind === 'unavailable') {
        assistantSession.append({ kind: 'unavailable', reason: reply.reason, question: ask.question })
        return
      }
      const question = reply.escalatable ? { question: ask.question } : {}
      assistantSession.append({ kind: 'answer', topicId: reply.topicId, ...question })
    },
    onError: (_error, ask) => {
      if (current(ask)) assistantSession.append({ kind: 'error' })
    },
    onSettled: (_reply, _error, ask) => {
      if (current(ask)) assistantSession.setPending(false)
    },
  })
}
