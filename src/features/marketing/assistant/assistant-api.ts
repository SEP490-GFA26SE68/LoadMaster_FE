import { api, createApiClient, isApiError, type ApiClient } from '@/lib/api-client'
import { backendConfig, usesBackend } from '@/lib/backend-config'
import type { Locale } from '@/lib/i18n'
import {
  ASSISTANT_SUPPORTS,
  type AssistantConversationDto,
  type AssistantFeedbackRequestDto,
  type AssistantMessageRequestDto,
  type AssistantPublicFeedbackRequestDto,
  type AssistantPublicMessageRequestDto,
  type AssistantReplyDto,
  type AssistantRouteEventDto,
  type CardOutcomeDto,
} from './assistant-dto'
import type { RatingChoice } from './assistant-feedback'
import type { TopicId } from './assistant-kb'
import { matchTopic } from './assistant-match'
import { actionCardOf, proposalOf } from './assistant-proposal'
import { routeQuestion, type SmallTalkKind } from './assistant-route'
import { askOrSaySo, type UnavailableReason } from './assistant-unavailable'
import { hasCard } from './cards/card-executors'
import type { AssistantCard } from './cards/card-types'
import type { ViewerContext } from './viewer-bridge'

/**
 * Lớp mạng của trợ lý "Hỏi Lumo" — nơi duy nhất biết câu trả lời đến từ đâu.
 *
 * | Hàm                  | Endpoint                                                                         |
 * |----------------------|----------------------------------------------------------------------------------|
 * | `askAssistant`       | `POST /api/assistant/public/messages` · `POST /api/assistant/messages`           |
 * | `recordRoute`        | `POST /api/assistant/public/route-events`                                        |
 * | `reportOutcome`      | `POST /api/assistant/conversations/{hội thoại}/cards/{thẻ}/outcome`              |
 * | `loadConversation`   | `GET /api/assistant/conversations/{hội thoại}`                                   |
 * | `sendFeedback`       | `POST /api/assistant/feedback` · `POST /api/assistant/public/feedback`           |
 *
 * Câu xã giao (chào, cảm ơn, tạm biệt, "ok" — `routeQuestion` của `assistant-route.ts`) luôn trả câu ngắn của từ điển, ở mọi bề mặt, kể
 * cả khi đang nói tiếp với mô hình. Nhóm `assistant` chưa nối máy chủ (kho mẫu): câu còn lại khớp với bộ câu trả lời soạn sẵn ở trình
 * duyệt (`assistant-match.ts`). Lớp này trả câu ngay; nhịp "đang trả lời" (2–6 giây từ lúc gửi) nằm ở `useAskAssistantMutation`. Nối máy chủ, trang
 * công khai: câu gợi ý (kèm `topicId`) và câu gõ mà bộ định tuyến chọn mức soạn sẵn trả câu soạn sẵn (khách bấm "Hỏi Lumo chi tiết" thì
 * cùng câu đó đi tới mô hình, `escalate`), câu còn lại đi tới mô hình; trong ứng dụng câu gõ luôn đi tới mô hình. Mô hình không trả lời
 * được thì `assistant-unavailable.ts` chọn câu soạn sẵn đúng chủ đề hay nói thật; lỗi khác ném ra như mọi lượt gọi.
 */
/**
 * Một lượt trả lời có thể gọi công cụ vài vòng và suy nghĩ trước câu khó. Máy chủ không mở vòng mới sau 60 giây và một lần gọi mô hình tối đa
 * 30 giây, nên chờ lâu hơn tổng hai số đó: bỏ cuộc trước máy chủ thì khách thấy "chưa trả lời được" trong khi câu trả lời thật vẫn đang tới.
 */
export const ASSISTANT_TIMEOUT_MS = 95_000

const ON_BACKEND = usesBackend('assistant')

/** Câu trả lời đến từ mô hình (nhóm `assistant` nối máy chủ) hay từ bộ câu trả lời soạn sẵn. */
export const ASSISTANT_USES_AI = ON_BACKEND

/** Trang công khai (khách, mã khách) hay trong ứng dụng (người đã đăng nhập). */
export type AssistantSurface = 'public' | 'app'

/** Hai lối gửi thẳng câu cho mô hình, bỏ qua bộ định tuyến — `escalate`: "Hỏi Lumo chi tiết" dưới một câu soạn sẵn; `retry`: "Thử lại", không thêm lượt đếm nào. */
export type AssistantQuestion = { readonly question: string; readonly topicId?: TopicId; readonly escalate?: true; readonly retry?: true }

export type AssistantAskContext = {
  readonly surface: AssistantSurface
  readonly locale: Locale
  /** Hội thoại đang nói tiếp với máy chủ; `null` mở hội thoại mới. */
  readonly conversationId: string | null
  /** Mã khách của phiên trình duyệt — bắt buộc ở trang công khai khi nối máy chủ. */
  readonly guestKey: string | null
  /** Màn đang mở trong ứng dụng; `path` chỉ có đường dẫn, không có query. */
  readonly page?: { readonly path: string; readonly title: string }
  /** Planner bản máy chủ đang mở (`viewer-bridge.ts`); vắng khi không có. */
  readonly viewer?: ViewerContext
}

/** Lệnh giao diện cho màn 3D (kỹ năng hỏi về phương án). */
export type UiAction = {
  readonly type: string
  readonly packageCode?: string
  readonly preset?: string
  readonly step?: number
  readonly mode?: string
  readonly tab?: string
}

export type AssistantLink = { readonly label: string; readonly to: string }
export type AssistantHandoff = { readonly offered: boolean; readonly ticketCode: string | null }

export type AssistantReply =
  /** `escalatable`: câu soạn sẵn thay cho mô hình đang dùng được — màn mời "Hỏi Lumo chi tiết". */
  | { readonly kind: 'topic'; readonly topicId: TopicId; readonly escalatable: boolean }
  | { readonly kind: 'smallTalk'; readonly smallTalk: SmallTalkKind }
  | { readonly kind: 'fallback' }
  /** Nối máy chủ: mô hình chưa trả lời được và không câu soạn sẵn nào đúng chủ đề. */
  | { readonly kind: 'unavailable'; readonly reason: UnavailableReason }
  | {
      readonly kind: 'text'
      readonly conversationId: string
      /** Mã của chính câu trả lời này (để đánh giá nó); `null` khi máy chủ không gửi (máy chủ cũ) — câu đó không có nút đánh giá. */
      readonly replyId: string | null
      readonly text: string
      readonly uiActions: readonly UiAction[]
      readonly links: readonly AssistantLink[]
      /** Màn người dùng vừa bảo Lumo mở (`pageToOpen` quyết định có mở thật không); `null` là không có lệnh mở. */
      readonly navigate: AssistantLink | null
      /** Thẻ đề xuất của máy chủ (chỉ trong ứng dụng); `null` là không có thẻ, hay thẻ app không hiểu hay chưa chạy được — câu trả lời chỉ là chữ. */
      readonly proposal: AssistantCard | null
      readonly handoff: AssistantHandoff
    }

function prepared(input: AssistantQuestion): AssistantReply {
  const topicId = input.topicId ?? matchTopic(input.question)
  return topicId === null ? { kind: 'fallback' } : { kind: 'topic', topicId, escalatable: false }
}

/** Trường `null` của máy chủ thành trường vắng. */
function uiActionOf(dto: NonNullable<AssistantReplyDto['uiActions']>[number]): UiAction {
  return Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== null && value !== undefined)) as UiAction
}

/**
 * Liên kết dưới câu trả lời, có màn Lumo được bảo mở (`navigate`) đứng đầu nếu máy chủ chưa đưa nó vào (so theo đường dẫn). Máy chủ có thể
 * đã đưa đủ ba liên kết khác mà vẫn có `navigate`; màn tự mở bị chốt chặn (đang Chỉnh sửa, hộp thoại che, rời ứng dụng…) thì liên kết là lối
 * mở duy nhất. Trần ba liên kết do `openableLinks` giữ lúc vẽ, nên liên kết thừa ở cuối rơi ra, không phải liên kết của màn được bảo mở.
 */
function linksOf(dto: AssistantReplyDto, navigate: AssistantLink | null): AssistantLink[] {
  const links = (dto.links ?? []).map(({ label, to }) => ({ label, to }))
  return navigate === null || links.some(({ to }) => to === navigate.to) ? links : [navigate, ...links]
}

/**
 * Thẻ của máy chủ thành thẻ của màn: thẻ đưa yêu cầu giao vào chuyến, hay thẻ một việc **có việc để chạy** (`hasCard`, bảng `CARD_EXECUTORS`) — loại máy chủ biết mà app chưa chạy được
 * (hay thiếu mã số cần) thì không có thẻ, câu trả lời chỉ là chữ.
 */
function cardOf(dto: AssistantReplyDto['proposal']): AssistantCard | null {
  const assign = proposalOf(dto)
  if (assign !== null) return assign
  const card = actionCardOf(dto)
  return card !== null && hasCard(card.type) ? card : null
}

/** Thẻ đề xuất chỉ có trong ứng dụng: khách ở trang công khai không có chuyến nào để đưa yêu cầu vào, nên `proposal` bị bỏ ở đó. */
function replyOf(dto: AssistantReplyDto, surface: AssistantSurface): AssistantReply {
  const navigate = dto.navigate ? { label: dto.navigate.label, to: dto.navigate.to } : null
  return {
    kind: 'text',
    conversationId: dto.conversationId,
    // Vắng, `null` hay chuỗi rỗng đều là không có mã
    replyId: dto.replyId || null,
    text: dto.reply,
    uiActions: (dto.uiActions ?? []).map(uiActionOf),
    links: linksOf(dto, navigate),
    navigate,
    proposal: surface === 'app' ? cardOf(dto.proposal) : null,
    handoff: { offered: dto.handoff?.offered === true, ticketCode: dto.handoff?.ticketCode ?? null },
  }
}

async function post(question: string, context: AssistantAskContext, conversationId: string | null): Promise<AssistantReply> {
  const continued = conversationId === null ? {} : { conversationId }
  if (context.surface === 'public') {
    if (context.guestKey === null) throw new Error('Trang công khai gọi trợ lý mà thiếu mã khách')
    const body: AssistantPublicMessageRequestDto = { ...continued, message: question, locale: context.locale, guestKey: context.guestKey, supports: ASSISTANT_SUPPORTS }
    return replyOf(await api().post<AssistantReplyDto>('/api/assistant/public/messages', { body, timeoutMs: ASSISTANT_TIMEOUT_MS }), 'public')
  }
  const body: AssistantMessageRequestDto = {
    ...continued,
    message: question,
    locale: context.locale,
    ...(context.page ? { page: context.page } : {}),
    ...(context.viewer ? { viewer: context.viewer } : {}),
    supports: ASSISTANT_SUPPORTS,
  }
  return replyOf(await api().post<AssistantReplyDto>('/api/assistant/messages', { body, timeoutMs: ASSISTANT_TIMEOUT_MS }), 'app')
}

/** Máy chủ không biết hội thoại (tài khoản khác, hội thoại đã xoá, mã lạ): 404 — như không có, không lộ gì. */
const isUnknownConversation = (error: unknown): boolean => isApiError(error) && (error.code === 'RESOURCE_NOT_FOUND' || error.code === 'NOT_FOUND')

/** Máy chủ không còn nhận hội thoại cũ (tài khoản khác, hội thoại đã xoá): mở hội thoại mới một lần. */
async function askServer(question: string, context: AssistantAskContext): Promise<AssistantReply> {
  try {
    return await post(question, context, context.conversationId)
  } catch (error) {
    if (context.conversationId === null || !isUnknownConversation(error)) throw error
    return post(question, context, null)
  }
}

/** Chờ trước lần thử lại duy nhất của `reportOutcome` khi mất mạng: mạng chập chờn thường chưa về ngay. */
export const OUTCOME_RETRY_MS = 1500

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Báo kết cục của một thẻ đề xuất về máy chủ, để Lumo biết thẻ vừa soạn đã ra sao ở lượt sau. **Màn gửi rồi quên**: không chờ, không bao giờ hiện lỗi của nó
 * (thẻ đã chạy xong rồi, người dùng không làm gì được với lời báo hỏng). Trả `true` khi máy chủ nhận; `false` khi không — hội thoại hay thẻ không phải của người
 * gửi (404), thẻ máy chủ không còn nhớ, lỗi 5xx, hay mất mạng cả hai lần. Mất mạng (`NETWORK_ERROR`) thì thử lại **một** lần sau `OUTCOME_RETRY_MS`; lỗi khác không
 * thử lại. Không bao giờ ném (kể cả mã không thành đường dẫn được, như nửa cặp thay thế lẻ). Bước sau của chuỗi (Lumo nói tiếp) chờ giá trị này; màn thì không.
 *
 * `stillSender` — "vẫn là người đã bấm?" — được hỏi trước **mỗi** lần gửi, kể cả lần thử lại sau khi chờ: `api()` lấy token lúc gửi, nên người đã đăng xuất
 * hay người khác đã vào trong lúc chờ thì lời báo không được đi (không token, hay token của người khác). Không còn là người gửi thì trả `false`, không gửi gì.
 * Mặc định luôn đúng. Nơi gọi tự dựng câu hỏi từ phiên: file này không kéo phiên vào (`assistant-session.ts` chỉ lấy kiểu từ đây).
 */
// POST /api/assistant/conversations/{hội thoại}/cards/{thẻ}/outcome
export async function reportOutcome(conversationId: string, cardId: string, outcome: CardOutcomeDto, stillSender: () => boolean = () => true): Promise<boolean> {
  if (!ON_BACKEND) return false
  for (let attempt = 1; ; attempt += 1) {
    try {
      if (!stillSender()) return false
      await api().post<unknown>(`/api/assistant/conversations/${encodeURIComponent(conversationId)}/cards/${encodeURIComponent(cardId)}/outcome`, { body: outcome })
      return true
    } catch (error) {
      if (attempt >= 2 || !(isApiError(error) && error.code === 'NETWORK_ERROR')) return false
    }
    await wait(OUTCOME_RETRY_MS)
  }
}

/** Một dòng chữ của cuộc trò chuyện đã có ở máy chủ: người hỏi (`user`) hay Lumo (`assistant`). */
export type ConversationLine = { readonly role: 'user' | 'assistant'; readonly text: string }

/**
 * Lịch sử chữ của một hội thoại: `messages` đã có; `gone` máy chủ không biết hội thoại này (404) — màn bắt đầu cuộc mới, không báo lỗi; `failed` chưa đọc được
 * (mất mạng, lỗi máy chủ) — cuộc trò chuyện vẫn nói tiếp được, chỉ chưa có chữ cũ.
 */
export type ConversationHistory =
  | { readonly kind: 'messages'; readonly messages: readonly ConversationLine[] }
  | { readonly kind: 'gone' }
  | { readonly kind: 'failed' }

/** Chỉ chữ của người hỏi và của Lumo; vai khác, dòng trống hay không phải chữ thì bỏ. */
function linesOf(dto: AssistantConversationDto | null): ConversationLine[] {
  return (dto?.messages ?? []).flatMap(({ role, content }) =>
    (role === 'user' || role === 'assistant') && typeof content === 'string' && content.trim() !== '' ? [{ role, text: content }] : [],
  )
}

/** Không bao giờ ném: người dùng mở lại khung chat sau khi tải trang, lỗi ở đây không được làm hỏng nó. */
// GET /api/assistant/conversations/{hội thoại}
export async function loadConversation(conversationId: string): Promise<ConversationHistory> {
  try {
    const dto = await api().get<AssistantConversationDto | null>(`/api/assistant/conversations/${encodeURIComponent(conversationId)}`)
    return { kind: 'messages', messages: linesOf(dto) }
  } catch (error) {
    return isUnknownConversation(error) ? { kind: 'gone' } : { kind: 'failed' }
  }
}

/** Client không gắn token: lượt đếm của trang công khai không mang gì nhận ra người xem, kể cả khi đang đăng nhập. */
let publicClient: ApiClient | undefined
const publicApi = () => (publicClient ??= createApiClient({ baseUrl: backendConfig.apiUrl, accessToken: () => Promise.resolve(null) }))

/**
 * Đếm một lượt trả lời ở trang công khai không gọi mô hình, hay một lần "Hỏi Lumo chi tiết": gửi rồi quên — không chờ, lỗi thì bỏ, không
 * báo gì. Chỉ mức, chủ đề và ngôn ngữ; không bao giờ có chữ khách gõ hay mã khách. Kho mẫu không gửi gì.
 */
// POST /api/assistant/public/route-events
export function recordRoute(route: AssistantRouteEventDto['route'], topicId: TopicId | null, locale: Locale): void {
  if (!ON_BACKEND) return
  const body: AssistantRouteEventDto = { route, topicId, locale }
  publicApi().post('/api/assistant/public/route-events', { body }).catch(() => undefined)
}

/** Nơi gửi một lời đánh giá: câu trả lời nào (`replyId`, của hội thoại `conversationId` lúc câu về tới app) ở bề mặt nào. `guestKey`: bắt buộc ở trang công khai. */
export type FeedbackTarget = {
  readonly surface: AssistantSurface
  readonly conversationId: string
  readonly replyId: string
  readonly guestKey: string | null
}

/**
 * Gửi (hay đổi) đánh giá của một câu trả lời. Người đã đăng nhập: token của họ. Khách: `guestKey` trong thân, **không token** — kể cả khi đang đăng nhập (client không gắn token
 * như `recordRoute`). Lỗi ném nguyên cho nơi gọi (`useReplyFeedback`): màn cần phân biệt `isLearningUnavailable` với lỗi khác.
 */
// POST /api/assistant/feedback (trong ứng dụng) · POST /api/assistant/public/feedback (trang công khai)
export async function sendFeedback({ surface, conversationId, replyId, guestKey }: FeedbackTarget, { rating, reason }: RatingChoice): Promise<void> {
  const body: AssistantFeedbackRequestDto = { conversationId, replyId, rating, ...(reason === null ? {} : { reason }) }
  if (surface === 'app') {
    await api().post<unknown>('/api/assistant/feedback', { body })
    return
  }
  if (guestKey === null) throw new Error('Trang công khai đánh giá câu trả lời mà thiếu mã khách')
  const guestBody: AssistantPublicFeedbackRequestDto = { ...body, guestKey }
  await publicApi().post<unknown>('/api/assistant/public/feedback', { body: guestBody })
}

/** Máy chủ chưa có bảng học (503 `ASSISTANT_LEARNING_UNAVAILABLE`): không đánh giá được ở phiên này — màn ẩn nút, không báo lỗi. Mọi lỗi khác là lỗi thường. */
export const isLearningUnavailable = (error: unknown): boolean => isApiError(error) && error.status === 503 && error.code === 'ASSISTANT_LEARNING_UNAVAILABLE'

const askModel = (input: AssistantQuestion, context: AssistantAskContext): Promise<AssistantReply> =>
  askOrSaySo(() => askServer(input.question, context), input, context.locale)

// POST /api/assistant/public/messages (trang công khai) · POST /api/assistant/messages (trong ứng dụng)
export async function askAssistant(input: AssistantQuestion, context: AssistantAskContext): Promise<AssistantReply> {
  if (input.retry) return askModel(input, context)
  const guest = ON_BACKEND && context.surface === 'public'
  if (input.escalate) {
    if (guest) recordRoute('ESCALATED', input.topicId ?? null, context.locale)
    return askModel(input, context)
  }
  const decision =
    input.topicId === undefined ? routeQuestion(input.question, { inConversation: context.conversationId !== null, locale: context.locale }) : null
  if (decision?.route === 'SMALL_TALK') {
    if (guest) recordRoute('SMALL_TALK', null, context.locale)
    return { kind: 'smallTalk', smallTalk: decision.smallTalk }
  }
  const topicId = input.topicId ?? (decision?.route === 'PREPARED' ? decision.topicId : undefined)
  if (guest && topicId !== undefined) {
    recordRoute('PREPARED', topicId, context.locale)
    return { kind: 'topic', topicId, escalatable: true }
  }
  if (!ON_BACKEND || input.topicId !== undefined) {
    return prepared(input)
  }
  return askModel(input, context)
}
