import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { REGISTRATION_CAPABILITIES } from '@/features/registration/useRegistrationQuery'
import { usesBackend } from '@/lib/backend-config'
import { useLocale, useT } from '@/lib/i18n'
import { contactPath } from '../contact-form'
import { parseRuns } from './assistant-advisor'
import { ASSISTANT_USES_AI, type AssistantAskContext } from './assistant-api'
import { registerChainSender } from './assistant-chain'
import { handoffState } from './assistant-handoff'
import type { AssistantContext, TopicId } from './assistant-kb'
import { assistantSession } from './assistant-session'
import { useAssistantSurface } from './assistant-surface'
import { useAskAssistantMutation } from './useAssistantQuery'
import { useBriefingQuery } from './useBriefingQuery'
import { useOpenAssistantPage } from './useOpenAssistantPage'
import { viewerContext } from './viewer-bridge'

/** Giờ đến của app là mock tối ưu tuyến (có luật nghỉ bắt buộc) khi nhóm `trips` chưa nối máy chủ. */
const MOCK_ROUTES = !usesBackend('trips')

/** Điều câu trả lời phụ thuộc: khách tự đăng ký được (như `PlanCard`), giờ đến là của mock. */
export function useAssistantContext(): AssistantContext {
  const user = useAuthSafe()?.user
  return { selfSignUp: REGISTRATION_CAPABILITIES.publicSignUp && !user, mockRoutes: MOCK_ROUTES }
}

/**
 * Việc của khung chat: gửi câu hỏi (gõ hay bấm gợi ý — gợi ý gửi kèm chủ đề của nó), trả lời ngay phép tính gói khi trợ lý vừa hỏi số lần
 * chạy và khách gõ một số, chuyển câu hỏi sang form liên hệ, và đọc bản tin "Tóm tắt hôm nay" (trong ứng dụng, `useBriefingQuery`). Câu
 * gõ đi kèm bề mặt, ngôn ngữ, hội thoại đang nói tiếp, mã khách (trang công khai, khi nối máy chủ) và màn đang mở (trong ứng dụng, chỉ đường
 * dẫn — không query). `onLeave` đóng khung chat trước khi điều hướng (không trả focus về nút mở: trang đích đặt focus vào tiêu đề phần).
 *
 * **Lumo tự mở màn** người dùng vừa bảo mở: câu trả lời mang `navigate` thì `useOpenAssistantPage` (chung với thẻ đề xuất) quyết định có mở không
 * — màn lúc hỏi (`askedAt`) so với màn bây giờ, khung chat còn mở, Planner không đang Chỉnh sửa, vai trò mở được màn đó… (xem hook đó). Khung chat
 * dưới 768 px (`phone`, tờ phủ cả màn) đóng trước, từ 768 px vẫn mở. Không mở thì liên kết dưới câu trả lời vẫn còn.
 */
export function useAssistantChat(onLeave: () => void, phone: boolean) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { locale } = useLocale()
  const t = useT()
  const surface = useAssistantSurface()
  const { mutate } = useAskAssistantMutation(useAssistantContext(), useOpenAssistantPage(phone ? onLeave : undefined))
  const { request: briefing } = useBriefingQuery()

  function askContext(): AssistantAskContext {
    const viewer = surface === 'app' ? viewerContext() : null
    return {
      surface,
      locale,
      conversationId: assistantSession.conversationId(surface),
      guestKey: ASSISTANT_USES_AI && surface === 'public' ? assistantSession.guestKey() : null,
      ...(surface === 'app' ? { page: { path: pathname, title: document.title } } : {}),
      ...(viewer === null ? {} : { viewer }),
    }
  }

  /** `auto`: lượt Lumo tự gửi để đi tiếp chuỗi bước (`continueChain`) — hiện như tin của người dùng nhưng đánh dấu, và không tính là người dùng tự gõ. */
  function submit(question: string, topicId: TopicId | undefined, auto: boolean) {
    const text = question.trim()
    const { pending, entries } = assistantSession.get()
    if (text === '' || pending) return
    const last = entries.at(-1)
    const runs = !auto && topicId === undefined && last?.kind === 'answer' && last.topicId === 'advisor' ? parseRuns(text) : null
    if (runs !== null) {
      assistantSession.append({ kind: 'user', text }, { kind: 'advisor', runs })
      return
    }
    assistantSession.append({ kind: 'user', text, ...(auto ? { auto: true as const } : {}) })
    assistantSession.setPending(true)
    mutate({ question: text, topicId, generation: assistantSession.generation(), context: askContext(), askedAt: pathname })
  }

  function send(question: string, topicId?: TopicId) {
    submit(question, topicId, false)
  }

  /**
   * Chuỗi bước (`assistant-chain.ts`): gửi lượt "Tiếp tục các bước còn lại" bằng chữ của ngôn ngữ đang chọn, qua đúng đường hỏi thường. `false` khi có lượt đang chờ trả lời. Khung chat của ứng dụng đăng ký hàm này
   * làm nơi nhận khi dựng và gỡ khi bị gỡ — qua một tham chiếu mới nhất mỗi lần vẽ, vì `askContext` đọc màn, ngôn ngữ và Planner lúc gửi.
   */
  function continueChain(): boolean {
    if (assistantSession.get().pending) return false
    submit(t('assistant.chain.continue'), undefined, true)
    return true
  }
  const latestChain = useRef(continueChain)
  useLayoutEffect(() => {
    latestChain.current = continueChain
  })
  useEffect(() => (surface === 'app' ? registerChainSender(() => latestChain.current()) : undefined), [surface])

  /** "Hỏi Lumo chi tiết": cùng câu khách đã hỏi, gửi thẳng cho mô hình (không thêm lượt hỏi mới vào cuộc trò chuyện). */
  function escalate(question: string, topicId: TopicId) {
    if (assistantSession.get().pending) return
    assistantSession.setPending(true)
    mutate({ question, topicId, escalate: true, generation: assistantSession.generation(), context: askContext(), askedAt: pathname })
  }

  /** "Thử lại" dưới câu "chưa trả lời được": cùng câu đó, gửi thẳng cho mô hình (không thêm lượt hỏi mới, không lượt đếm). `pending` đặt ngay nên bấm đúp chỉ gửi một lần. */
  function retry(question: string) {
    if (assistantSession.get().pending) return
    assistantSession.setPending(true)
    mutate({ question, retry: true, generation: assistantSession.generation(), context: askContext(), askedAt: pathname })
  }

  function sendRuns(label: string, runs: number) {
    if (assistantSession.get().pending) return
    assistantSession.append({ kind: 'user', text: label }, { kind: 'advisor', runs })
  }

  function handoff() {
    const questions = assistantSession.get().entries.flatMap((entry) => (entry.kind === 'user' ? [entry.text] : []))
    onLeave()
    void navigate(contactPath({ type: 'INQUIRY' }), { state: handoffState(questions) })
  }

  return { send, escalate, retry, sendRuns, handoff, briefing }
}
