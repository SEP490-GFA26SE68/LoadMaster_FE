import { isApiError, isTransientApiError } from '@/lib/api-client'
import type { Locale } from '@/lib/i18n'
import type { AssistantQuestion, AssistantReply, AssistantSurface } from './assistant-api'
import type { TopicId } from './assistant-kb'
import { routeQuestion } from './assistant-route'

/** Vì sao Lumo chưa trả lời được: khách đã hỏi quá trần lượt trong một giờ, hay mô hình không trả lời được lúc này. */
export type UnavailableReason = 'LIMIT' | 'DOWN'

/** Câu Lumo nói. Trang công khai có lối sang form liên hệ; khung chat trong ứng dụng không có lối đó nên câu chỉ mời thử lại. */
export const unavailableKey = (reason: UnavailableReason, surface: AssistantSurface) => `assistant.unavailable.${surface}.${reason}` as const

/**
 * Hỏi mô hình (`ask`), kèm câu trả lời khi nó không trả lời được: máy chủ bận, hết ngân sách, quá trần lượt (`ASSISTANT_*`), 5xx hay mất mạng. **Nói thật khi không
 * khớp** (chủ dự án chốt 28/12/2026): câu soạn sẵn chỉ hiện khi câu hỏi đã kèm chủ đề, hoặc bộ định tuyến — xét riêng câu đó, với đúng luật chặt
 * của nó — chọn mức soạn sẵn; không thì `unavailable`, không bao giờ là một câu nói về chuyện khác. Lỗi loại khác ném tiếp.
 */
export async function askOrSaySo(ask: () => Promise<AssistantReply>, input: AssistantQuestion, locale: Locale): Promise<AssistantReply> {
  try {
    return await ask()
  } catch (error) {
    if (isApiError(error) && (error.code.startsWith('ASSISTANT_') || isTransientApiError(error))) return whenDown(error.code, input, locale)
    throw error
  }
}

function whenDown(code: string, input: AssistantQuestion, locale: Locale): AssistantReply {
  const topicId = input.topicId ?? preparedTopic(input.question, locale)
  if (topicId !== null) return { kind: 'topic', topicId, escalatable: false }
  return { kind: 'unavailable', reason: code === 'ASSISTANT_RATE_LIMITED' ? 'LIMIT' : 'DOWN' }
}

function preparedTopic(question: string, locale: Locale): TopicId | null {
  const decision = routeQuestion(question, { inConversation: false, locale })
  return decision.route === 'PREPARED' ? decision.topicId : null
}
