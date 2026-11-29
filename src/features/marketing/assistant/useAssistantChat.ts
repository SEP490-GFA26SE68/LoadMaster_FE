import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { canOpenRoute, isPublicRoute } from '@/app/route-access'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { REGISTRATION_CAPABILITIES } from '@/features/registration/useRegistrationQuery'
import { usesBackend } from '@/lib/backend-config'
import { useLocale } from '@/lib/i18n'
import { contactPath } from '../contact-form'
import { parseRuns } from './assistant-advisor'
import { ASSISTANT_USES_AI, type AssistantAskContext } from './assistant-api'
import { handoffState } from './assistant-handoff'
import type { AssistantContext, TopicId } from './assistant-kb'
import { pageToOpen } from './assistant-navigate'
import { ASSISTANT_PANEL_ID, assistantSession } from './assistant-session'
import { useAssistantSurface } from './assistant-surface'
import { useAskAssistantMutation } from './useAssistantQuery'
import { useBriefingQuery } from './useBriefingQuery'
import { viewerContext, viewerEditing } from './viewer-bridge'

/** Giờ đến của app là mock tối ưu tuyến (có luật nghỉ bắt buộc) khi nhóm `trips` chưa nối máy chủ. */
const MOCK_ROUTES = !usesBackend('trips')

/**
 * Khung chat đang bị một hộp thoại modal khác che — ví dụ "Rời trang khi chưa lưu?" sau khi người dùng bấm một liên kết của thanh điều hướng.
 * Dấu hiệu đáng tin là `pointer-events: none` của chính khung: khi một lớp Radix modal mở phía trên, mọi lớp bên dưới (kể cả khung chat không modal
 * từ 768 px) bị `DismissableLayer` đặt `pointer-events: none` — không bấm được gì trong khung. Không dùng `aria-hidden`: Radix (`aria-hidden` của nó)
 * bỏ qua phần tử chứa vùng `aria-live`, mà khung chat có hai vùng như vậy nên không bao giờ bị ẩn. Tờ phủ cả màn dưới 768 px cũng là modal nhưng là lớp
 * trên cùng (`pointer-events: auto`): không tính là bị che.
 */
function panelCovered(): boolean {
  const panel = document.getElementById(ASSISTANT_PANEL_ID)
  return panel !== null && getComputedStyle(panel).pointerEvents === 'none'
}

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
 * **Lumo tự mở màn** người dùng vừa bảo mở: câu trả lời mang `navigate` thì `pageToOpen` quyết định có mở không — màn lúc hỏi (`askedAt`)
 * so với màn bây giờ (`here`, `null` khi khung chat đã bị gỡ; đường dẫn cộng query), khung chat còn mở và không bị hộp thoại modal khác che
 * (`panelCovered`), Planner không đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt, vai trò mở được màn đó, đích không rời khung ứng dụng sang
 * trang công khai (`isPublicRoute`), chưa ở đó. Mở thì `navigate(to)` — trang đang có dữ liệu chưa lưu vẫn hiện hộp "Rời trang" của nó; khung
 * chat dưới 768 px (`phone`, tờ phủ cả màn) đóng trước, từ 768 px vẫn mở. Không mở thì liên kết dưới câu trả lời vẫn còn.
 */
export function useAssistantChat(onLeave: () => void, phone: boolean) {
  const role = useAuthSafe()?.user?.role
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { locale } = useLocale()
  const surface = useAssistantSurface()
  // Màn bây giờ (đường dẫn và query), đặt trước khi vẽ; về `null` khi gỡ khung chat (lúc đổi màn, effect chạy lại ngay trong cùng lượt commit)
  const here = useRef<{ pathname: string; search: string } | null>(null)
  useLayoutEffect(() => {
    here.current = { pathname, search }
    return () => {
      here.current = null
    }
  }, [pathname, search])

  const { mutate } = useAskAssistantMutation(useAssistantContext(), (link, askedAt) => {
    const to = pageToOpen({
      navigate: link,
      canOpen: (path) => canOpenRoute(path, (permission) => can(role, permission)),
      leavesApp: (path) => surface === 'app' && isPublicRoute(path),
      askedAt,
      here: here.current?.pathname ?? null,
      hereSearch: here.current?.search ?? '',
      panelOpen: assistantSession.get().open && !panelCovered(),
      editing: viewerEditing(),
    })
    if (to === null) return
    if (phone) onLeave()
    void navigate(to)
  })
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

  function send(question: string, topicId?: TopicId) {
    const text = question.trim()
    const { pending, entries } = assistantSession.get()
    if (text === '' || pending) return
    const last = entries.at(-1)
    const runs = topicId === undefined && last?.kind === 'answer' && last.topicId === 'advisor' ? parseRuns(text) : null
    if (runs !== null) {
      assistantSession.append({ kind: 'user', text }, { kind: 'advisor', runs })
      return
    }
    assistantSession.append({ kind: 'user', text })
    assistantSession.setPending(true)
    mutate({ question: text, topicId, generation: assistantSession.generation(), context: askContext(), askedAt: pathname })
  }

  /** "Hỏi Lumo chi tiết": cùng câu khách đã hỏi, gửi thẳng cho mô hình (không thêm lượt hỏi mới vào cuộc trò chuyện). */
  function escalate(question: string, topicId: TopicId) {
    if (assistantSession.get().pending) return
    assistantSession.setPending(true)
    mutate({ question, topicId, escalate: true, generation: assistantSession.generation(), context: askContext(), askedAt: pathname })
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

  return { send, escalate, sendRuns, handoff, briefing }
}
