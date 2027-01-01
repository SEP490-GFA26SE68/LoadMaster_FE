import { useSyncExternalStore } from 'react'
import type { AssistantHandoff, AssistantLink, AssistantSurface, ConversationLine, UiAction } from './assistant-api'
import { sameChoice, type RatingChoice, type ReplyRating } from './assistant-feedback'
import type { TopicId } from './assistant-kb'
import type { ProposalResult, ProposalRun } from './assistant-proposal'
import type { AssistantCard, RunProgress } from './cards/card-types'
import type { PanelPlacement } from './panel-position'
import type { SmallTalkKind } from './assistant-route'
import type { UnavailableReason } from './assistant-unavailable'

/**
 * Cuộc trò chuyện với trợ lý, chỉ trong bộ nhớ của trang (không `localStorage`): đóng rồi mở lại, hay chuyển giữa các trang công khai,
 * vẫn giữ. Nút mở (bundle đầu) và khung chat (chunk lười) cùng đọc một chỗ này. Khi nối máy chủ, mã hội thoại của bề mặt `public` cũng chỉ
 * trong bộ nhớ (tải lại là mất); mã khách (`guestKey`) nằm ở `sessionStorage` của tab — tải lại trang vẫn là cùng một khách. Riêng bề mặt `app`:
 * mã hội thoại nằm ở `sessionStorage` (`CONVERSATION_STORAGE`) cùng khoá của người (`signedInKey`), nên tải lại trang đúng người đó đọc lại được hội
 * thoại ở máy chủ — chữ cũ nạp lên đầu cuộc trò chuyện (`restoreHistory`), không thẻ, không liên kết. Khoá mất khi "Bắt đầu lại", đăng xuất, đổi
 * người, rời app; đóng tab là mất như mã khách.
 */
export type AssistantEntry =
  /** `auto`: lượt Lumo tự gửi để đi tiếp chuỗi bước sau một thẻ xong (`assistant-chain.ts`) — hiện như tin của người dùng, kèm dòng nhỏ "Lumo tự tiếp tục"; không tính là người dùng tự gõ. */
  | { readonly id: number; readonly kind: 'user'; readonly text: string; readonly auto?: true }
  /** `question`: câu khách đã hỏi, khi hỏi lại được mô hình bằng "Hỏi Lumo chi tiết" (nối máy chủ, trang công khai). */
  | { readonly id: number; readonly kind: 'answer'; readonly topicId: TopicId; readonly question?: string }
  /** Câu xã giao của từ điển (chào, cảm ơn, tạm biệt, "ok"). */
  | { readonly id: number; readonly kind: 'smallTalk'; readonly smallTalk: SmallTalkKind }
  | { readonly id: number; readonly kind: 'fallback' }
  /** Lumo nói thật là chưa trả lời được; `question`: câu vừa hỏi, để "Thử lại" gửi lại đúng câu đó. */
  | { readonly id: number; readonly kind: 'unavailable'; readonly reason: UnavailableReason; readonly question: string }
  | { readonly id: number; readonly kind: 'advisor'; readonly runs: number }
  /** `cause`: lỗi của lượt gọi không có câu soạn sẵn thay thế (bản tin) — màn nói đúng lý do; vắng là câu "chưa trả lời được" chung. */
  | { readonly id: number; readonly kind: 'error'; readonly cause?: unknown }
  /** Dòng nhỏ "Cuộc trò chuyện trước" đứng trên chữ nạp lại sau khi tải trang. */
  | { readonly id: number; readonly kind: 'previous' }
  /** Một dòng chữ của cuộc trò chuyện trước (người hỏi hay Lumo), nạp lại từ máy chủ: chỉ chữ — không liên kết, thẻ, lệnh mở màn hay đánh giá. */
  | { readonly id: number; readonly kind: 'restored'; readonly role: ConversationLine['role']; readonly text: string }
  /** Bản tin "Tóm tắt hôm nay": gạch đầu dòng và liên kết do máy chủ dựng, giờ máy chủ đếm số. */
  | {
      readonly id: number
      readonly kind: 'briefing'
      readonly generatedAt: string
      readonly bullets: readonly string[]
      readonly links: readonly AssistantLink[]
    }
  | {
      readonly id: number
      readonly kind: 'ai'
      readonly text: string
      readonly links: readonly AssistantLink[]
      readonly handoff: AssistantHandoff
      readonly uiActions: readonly UiAction[]
      /** Lúc câu trả lời về tới app (mốc ISO), ghi một lần khi nó vào cuộc trò chuyện: thẻ đề xuất nói "Soạn lúc …" theo đó. */
      readonly preparedAt: string
      /** Thẻ đề xuất kèm câu trả lời (chỉ trong ứng dụng): thẻ đưa yêu cầu vào chuyến hay thẻ một việc; `null` là không có thẻ. */
      readonly proposal: AssistantCard | null
      /** Việc chạy của thẻ — ở đây, không ở state của thành phần, nên đóng mở khung chat không làm mất. */
      readonly run: ProposalRun
      /** Mã của chính câu trả lời ở máy chủ; `null` (máy chủ cũ không gửi) là không có nút đánh giá. */
      readonly replyId: string | null
      /** Hội thoại của câu này **lúc nó về tới app** — đánh giá gửi tới đó, không tới hội thoại hiện tại của phiên (có thể đã khác). */
      readonly conversationId: string
      /** Đánh giá của câu: người dùng đã chọn gì, máy chủ đang giữ gì (`assistant-feedback.ts`). */
      readonly rating: ReplyRating
    }

/** `id` của khung chat — `aria-controls` của nút mở. */
export const ASSISTANT_PANEL_ID = 'tro-ly-lumo'

/** Khoá `sessionStorage` của mã khách. */
export const GUEST_KEY_STORAGE = 'loadmaster.tro-ly-lumo'
const GUEST_KEY = /^[A-Za-z0-9_-]{16,64}$/
const GUEST_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'

/** Khoá `sessionStorage` của hội thoại bề mặt `app`: `{ person, id }` — `person` là `signedInKey`, `id` là mã hội thoại của máy chủ. */
export const CONVERSATION_STORAGE = 'loadmaster.lumo.hoi-thoai'
/** Mã hội thoại của máy chủ (`c_…`, tới 40 ký tự) có dạng này; mã khác từ bộ nhớ không đi vào đường dẫn nào. */
const CONVERSATION_ID = /^[A-Za-z0-9_-]{1,64}$/

type NewEntry = AssistantEntry extends infer Entry ? (Entry extends AssistantEntry ? Omit<Entry, 'id'> : never) : never

/** Hội thoại của app đã đọc lại sau khi tải trang, đang chờ chữ cũ: `generation` là đời của phiên lúc đó — chữ về sau khi phiên đã đổi thì bỏ. */
export type AssistantRestore = { readonly id: string; readonly generation: number }

export type AssistantSession = {
  readonly open: boolean
  readonly entries: readonly AssistantEntry[]
  readonly pending: boolean
  /** Khung chat phóng to (từ 768 px). Giữ qua "Bắt đầu lại" và khi chuyển giữa hai trang công khai. */
  readonly expanded: boolean
  /**
   * Chỗ người dùng kéo khung chat tới (từ 768 px); `null` là chỗ mặc định. Như `expanded`: giữ khi đóng mở lại và qua "Bắt đầu lại", tải
   * lại trang là về mặc định.
   */
  readonly placement: PanelPlacement | null
  /**
   * Máy chủ chưa có bảng học (503 `ASSISTANT_LEARNING_UNAVAILABLE`): nút đánh giá ẩn ở mọi câu trả lời, tới khi tải lại trang. Giữ qua "Bắt đầu lại" và đổi người — chỉ
   * `reset` (test) xoá.
   */
  readonly feedbackOff: boolean
}

const INITIAL: AssistantSession = { open: false, entries: [], pending: false, expanded: false, placement: null, feedbackOff: false }

let session = INITIAL
let nextId = 1
/** Tăng mỗi lần "Bắt đầu lại": câu trả lời về muộn của cuộc trò chuyện cũ bị bỏ. */
let generation = 0
let conversations: Partial<Record<AssistantSurface, string>> = {}
let guest: string | null = null
/** Ai đang trò chuyện (`<bề mặt>:<khoá người dùng>`, khoá là `signedInKey`: mã và email): đổi người hay đổi bề mặt thì cuộc trò chuyện cũ không theo sang. */
let owner: string | null = null
/** Hội thoại của app vừa đọc lại từ `sessionStorage` sau khi tải trang, chưa ai đi lấy chữ cũ của nó (`takeRestore`); mỗi lần tải trang chỉ một lần. */
let restoring: string | null = null
/**
 * Khoá (`signedInKey`: mã **và** email — hai người thật cùng vai trò ở chế độ Keycloak có cùng `User.id`) của người đang đăng nhập như `AssistantSignedIn` (một thành phần trong `Providers`, luôn có mặt) báo; `null` là chưa ai báo hay đã đăng xuất. Không phải
 * một phần của state vẽ ra: không ai vẽ theo nó, chỉ vòng gửi của thẻ đề xuất hỏi.
 */
let signedIn: string | null = null
/** Thẻ đang chạy (mã mục) → người đã bấm Xác nhận lúc đó (`signedIn` lúc bấm). Mất mục là việc chạy đã bị dừng: đăng xuất, đổi người, hay xong. */
const startedBy = new Map<number, string | null>()
/** Số lượt người dùng tự gõ (hay bấm gợi ý) trong cuộc trò chuyện này: chuỗi bước hỏi nó đổi hay không từ lúc thẻ xong (`assistant-chain.ts`). */
let typedTurns = 0
/** Số lượt Lumo tự gửi liên tiếp kể từ lượt người dùng tự gõ gần nhất. */
let autoTurns = 0
const listeners = new Set<() => void>()

function update(patch: Partial<AssistantSession>) {
  session = { ...session, ...patch }
  for (const listener of listeners) listener()
}

/** Mục `ai` có thẻ đề xuất; `null` khi mục không còn (bắt đầu lại, đổi người) hay không có thẻ. */
function cardOf(id: number) {
  const entry = session.entries.find((candidate) => candidate.id === id)
  return entry?.kind === 'ai' && entry.proposal !== null ? entry : null
}

/**
 * Chữ cũ của máy chủ trừ các lượt đã có sẵn trên màn. Từ cuối cuộc trò chuyện đang hiện đi lên, mỗi cặp `user` rồi `ai` liền nhau mà hai dòng **cuối** của chữ cũ là cùng cặp
 * (chữ đã cắt khoảng trắng hai đầu) thì bỏ hai dòng đó; cặp không khớp là dừng. Chỉ ở đuôi, không tìm khắp chữ cũ: câu hỏi gợi ý lặp lại giữa hai lượt, bỏ theo chữ thì mất
 * dòng thật.
 */
function withoutTurnsOnScreen(lines: readonly ConversationLine[], entries: readonly AssistantEntry[]): readonly ConversationLine[] {
  let end = lines.length
  for (let at = entries.length - 2; at >= 0 && end >= 2; at -= 1) {
    const question = entries[at]
    const answer = entries[at + 1]
    if (question?.kind !== 'user' || answer?.kind !== 'ai') continue
    const askedLine = lines[end - 2]
    const answeredLine = lines[end - 1]
    if (askedLine?.role !== 'user' || askedLine.text.trim() !== question.text.trim() || answeredLine?.role !== 'assistant' || answeredLine.text.trim() !== answer.text.trim()) break
    end -= 2
  }
  return lines.slice(0, end)
}

function setRun(id: number, run: ProposalRun) {
  update({ entries: session.entries.map((entry) => (entry.id === id && entry.kind === 'ai' ? { ...entry, run } : entry)) })
}

/** Hai tiến độ của thẻ chạy tối ưu 3D giống hệt nhau (cùng phase, và với `waiting` cùng trạng thái job và cùng `attached`). */
function sameProgress(a: RunProgress | undefined, b: RunProgress): boolean {
  if (a === undefined || a.phase !== b.phase) return false
  return a.phase !== 'waiting' || (b.phase === 'waiting' && a.status === b.status && a.attached === b.attached)
}

/** Mục `ai` đánh giá được (có mã câu trả lời); `null` khi mục không còn (bắt đầu lại, đổi người) hay không có mã. */
function rateable(id: number) {
  const entry = session.entries.find((candidate) => candidate.id === id)
  return entry?.kind === 'ai' && entry.replyId !== null ? entry : null
}

function setRating(id: number, rating: ReplyRating) {
  update({ entries: session.entries.map((entry) => (entry.id === id && entry.kind === 'ai' ? { ...entry, rating } : entry)) })
}

/** Khoá người của chủ cuộc trò chuyện ở bề mặt `app` (`app:<signedInKey>`); `null` khi là bề mặt khác hay chưa ai đăng nhập (`app:`). */
function appPerson(who: string | null): string | null {
  return who !== null && who.startsWith('app:') && who.length > 'app:'.length ? who.slice('app:'.length) : null
}

/**
 * Hội thoại đã lưu của bề mặt `app`: mã hội thoại và người của nó. Hỏng (không phải JSON, thiếu trường, mã sai dạng) hay trình duyệt chặn bộ nhớ của
 * trang thì như không có — cuộc trò chuyện mới, không lỗi.
 */
function savedConversation(): { readonly person: string; readonly id: string } | null {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(CONVERSATION_STORAGE) ?? 'null')
    if (typeof stored !== 'object' || stored === null) return null
    const { person, id } = stored as Record<string, unknown>
    return typeof person === 'string' && person !== '' && typeof id === 'string' && CONVERSATION_ID.test(id) ? { person, id } : null
  } catch {
    return null
  }
}

function saveConversation(person: string, id: string) {
  try {
    sessionStorage.setItem(CONVERSATION_STORAGE, JSON.stringify({ person, id }))
  } catch {
    // Trình duyệt chặn bộ nhớ của trang: cuộc trò chuyện vẫn nói tiếp trong lần mở trang này, chỉ không qua được lần tải lại
  }
}

function forgetConversation() {
  try {
    sessionStorage.removeItem(CONVERSATION_STORAGE)
  } catch {
    // như trên
  }
}

/**
 * Chủ vừa gắn là một người ở bề mặt `app` mà chưa có hội thoại trong bộ nhớ: đọc lại hội thoại đã lưu của **chính người đó**. Khoá của người khác là
 * khoá cũ — bỏ. Chữ của hội thoại không đọc ở đây (bundle đầu không kéo lớp mạng): khung chat lấy khi dựng (`takeRestore`).
 */
function recallConversation() {
  const person = appPerson(owner)
  if (person === null || conversations.app !== undefined) return
  const saved = savedConversation()
  if (saved === null) return
  if (saved.person !== person) {
    forgetConversation()
    return
  }
  conversations = { ...conversations, app: saved.id }
  restoring = saved.id
}

function newGuestKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, (byte) => GUEST_ALPHABET[byte % GUEST_ALPHABET.length]).join('')
}

/** Mã khách của tab: đọc `sessionStorage`, không có (hay trình duyệt chặn) thì sinh mới; trong một lần mở trang luôn là một mã. */
function guestKey(): string {
  if (guest !== null) return guest
  try {
    const stored = sessionStorage.getItem(GUEST_KEY_STORAGE)
    if (stored !== null && GUEST_KEY.test(stored)) return (guest = stored)
  } catch {
    // Trình duyệt chặn bộ nhớ của trang: mã chỉ sống tới khi tải lại
  }
  guest = newGuestKey()
  try {
    sessionStorage.setItem(GUEST_KEY_STORAGE, guest)
  } catch {
    // như trên
  }
  return guest
}

export const assistantSession = {
  get: (): AssistantSession => session,
  generation: (): number => generation,
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  setOpen: (open: boolean) => update({ open }),
  setPending: (pending: boolean) => update({ pending }),
  setExpanded: (expanded: boolean) => update({ expanded }),
  setPlacement: (placement: PanelPlacement | null) => update({ placement }),
  append(...entries: readonly NewEntry[]) {
    for (const entry of entries) {
      if (entry.kind !== 'user') continue
      if (entry.auto === true) {
        autoTurns += 1
      } else {
        typedTurns += 1
        autoTurns = 0
      }
    }
    update({ entries: [...session.entries, ...entries.map((entry) => ({ ...entry, id: nextId++ }) as AssistantEntry)] })
  },
  /** Hội thoại đang nói tiếp với máy chủ ở bề mặt đó; `null` là chưa có. */
  conversationId: (surface: AssistantSurface): string | null => conversations[surface] ?? null,
  /** Ghi mã hội thoại của bề mặt đó; ở bề mặt `app` (có người đăng nhập đã gắn qua `bind`) còn lưu vào `sessionStorage` để tải lại trang đọc lại được. */
  setConversationId(surface: AssistantSurface, id: string) {
    conversations = { ...conversations, [surface]: id }
    const person = appPerson(owner)
    if (surface === 'app' && person !== null) saveConversation(person, id)
  },
  guestKey,
  /**
   * Gắn cuộc trò chuyện với người đang xem; người khác (đăng xuất rồi đăng nhập, từ trang công khai vào ứng dụng) thì xoá và đóng khung — cuộc trò chuyện
   * của người cũ ở app mất luôn khoá đã lưu. Lần gắn đầu của một lần tải trang (hay sau khi xoá) mà chủ là một người ở app thì đọc lại hội thoại đã lưu
   * của người đó nếu có.
   */
  bind(next: string) {
    if (owner !== null && owner !== next) {
      if (appPerson(owner) !== null) forgetConversation()
      generation += 1
      conversations = {}
      restoring = null
      startedBy.clear()
      typedTurns = 0
      autoTurns = 0
      update({ entries: [], pending: false, open: false })
    }
    owner = next
    recallConversation()
  },
  /**
   * Khung chat dựng lên hỏi: hội thoại nào vừa được đọc lại từ `sessionStorage` mà chưa ai lấy chữ cũ? Trả nó **một lần** (kèm đời của phiên lúc này, để chữ về
   * muộn sau "Bắt đầu lại" hay đổi người bị bỏ); lần sau và mọi nút mở khác là `null`.
   */
  takeRestore(): AssistantRestore | null {
    if (restoring === null) return null
    const restore = { id: restoring, generation }
    restoring = null
    return restore
  },
  /**
   * Chữ cũ về: đứng **trên đầu** cuộc trò chuyện, dưới một dòng "Cuộc trò chuyện trước", trước mọi dòng đã có — người dùng gõ xong khi máy chủ còn đang trả lời
   * thì dòng của họ không bị đè hay đảo chỗ. Bỏ khi cuộc trò chuyện đã khác (đời của phiên đổi, hay hội thoại đã thay bằng cái mới) hay không có dòng nào.
   * Máy chủ trả **sau khi** một lượt của người dùng đã xong (GET kẹt lâu) thì lượt đó đã ở cả hai nơi: cặp cuối của chữ cũ trùng câu hỏi + câu trả lời đang hiện thì bỏ
   * (`withoutTurnsOnScreen`) — không còn dòng nào thì cũng không có dòng "Cuộc trò chuyện trước".
   */
  restoreHistory(restore: AssistantRestore, history: readonly ConversationLine[]) {
    const lines = withoutTurnsOnScreen(history, session.entries)
    if (restore.generation !== generation || conversations.app !== restore.id || lines.length === 0) return
    const restored = [{ kind: 'previous' }, ...lines.map(({ role, text }) => ({ kind: 'restored', role, text }))].map((entry) => ({ ...entry, id: nextId++ }) as AssistantEntry)
    update({ entries: [...restored, ...session.entries] })
  },
  /** Máy chủ không còn hội thoại này (404): quên mã và khoá — câu hỏi kế tiếp mở hội thoại mới. Chỉ khi nó vẫn là hội thoại hiện tại của phiên. */
  dropConversation(restore: AssistantRestore) {
    if (restore.generation !== generation || conversations.app !== restore.id) return
    const { app: _gone, ...rest } = conversations
    conversations = rest
    forgetConversation()
  },
  /**
   * Ai đang đăng nhập — `AssistantSignedIn` báo mỗi khi mã đổi, trong **layout effect** (cùng lượt commit với lúc `AuthProvider` đổi người, không trễ
   * thêm một lượt effect nào). Người khác (kể cả `null`: đăng xuất) với người đã bấm Xác nhận thì việc chạy của thẻ đó dừng **hẳn**:
   * cùng người đăng nhập lại cũng không chạy tiếp.
   */
  setSignedIn(next: string | null) {
    const previous = signedIn
    signedIn = next
    // Một người đã đăng nhập rồi đi (đăng xuất) hay người khác vào: hội thoại đã lưu không còn là của ai ở đây. Lần báo đầu của một lần tải trang (từ `null`)
    // thì không xoá: khoá đó chính là cuộc trò chuyện sắp được đọc lại.
    if (previous !== null && previous !== next) forgetConversation()
    for (const [entry, by] of startedBy) if (by !== next) startedBy.delete(entry)
  },
  /** Người đang đăng nhập như đã báo (`null`: chưa ai báo hay đã đăng xuất). */
  signedIn: (): string | null => signedIn,
  /**
   * Thẻ đề xuất: người dùng bấm Xác nhận. `true` chỉ khi thẻ còn `open` — và trạng thái đổi sang `running` ngay lúc này, trước lời gọi đầu
   * tiên, nên bấm đúp (hay hai thẻ cùng một mục) không gửi hai lần. Nhớ người đang đăng nhập lúc bấm (`proposalRunning`).
   */
  startProposal(id: number): boolean {
    if (cardOf(id)?.run.status !== 'open') return false
    startedBy.set(id, signedIn)
    setRun(id, { status: 'running', results: {} })
    return true
  },
  /** Ghi kết quả của một yêu cầu; mục đã mất (bắt đầu lại, đổi người) hay thẻ không còn chạy thì bỏ im lặng. */
  setProposalResult(id: number, requirementId: string, result: ProposalResult) {
    const card = cardOf(id)
    if (card?.run.status !== 'running') return
    setRun(id, { ...card.run, results: { ...card.run.results, [requirementId]: result } })
  },
  /** Xong (kể cả có yêu cầu lỗi hay bị dừng giữa chừng). Gọi nhiều lần cũng được; mục đã mất thì bỏ. */
  endProposal(id: number) {
    startedBy.delete(id)
    const card = cardOf(id)
    if (card?.run.status === 'running') setRun(id, { ...card.run, status: 'done' })
  },
  /**
   * Thẻ chạy tối ưu 3D báo việc chạy đang ở đâu (`ProposalRun.progress`) — chỉ khi thẻ còn `running`; mục đã mất hay thẻ đã xong thì bỏ im lặng. Tiến độ cuối (`long` · `pending` · `storage`) ở lại
   * trên mục sau `endProposal`: đó là cách thẻ nói vì sao nó kết thúc mà chưa biết kết quả. Tiến độ không đổi (cùng trạng thái job đọc lại mỗi 2 giây) thì không báo gì cho ai: thẻ không vẽ lại vô ích.
   */
  setProposalProgress(id: number, progress: RunProgress) {
    const card = cardOf(id)
    if (card?.run.status !== 'running') return
    if (sameProgress(card.run.progress, progress)) return
    setRun(id, { ...card.run, progress })
  },
  /**
   * Có thẻ chạy tối ưu 3D **khác** của chuyến này đang chạy không (`tripId` là mã số của chuyến)? Hai thẻ cùng chuyến không chạy cùng lúc: thẻ sau chờ thẻ trước — hai lần bấm là hai lần tính credit
   * nếu cái trước chưa kịp lưu khoá. Chỉ đếm thẻ đang `running`; thẻ `id` không tự chặn mình.
   */
  optimizationRunning(id: number, tripId: string): boolean {
    return session.entries.some((entry) => entry.id !== id && entry.kind === 'ai' && entry.proposal?.type === 'RUN_OPTIMIZATION' && entry.proposal.tripId === tripId && entry.run.status === 'running')
  },
  /** Số lượt người dùng tự gõ (hay bấm gợi ý) từ đầu cuộc trò chuyện; chuỗi bước hỏi nó có đổi từ lúc thẻ xong không. */
  typedTurns: (): number => typedTurns,
  /** Số lượt Lumo tự gửi liên tiếp kể từ lượt người dùng tự gõ gần nhất; một lượt tự gõ đưa nó về 0. */
  autoTurns: (): number => autoTurns,
  /**
   * Lần bấm chưa làm gì (thẻ chạy tối ưu 3D: màn Thiết lập tối ưu của chuyến mở giữa lúc thẻ chờ, `CardOutcome.notStarted`): thẻ từ `running` về `open`, không kết quả, không tiến độ — như một lần bấm bị chặn,
   * bấm lại được. Chỉ khi việc chạy vẫn là của người bấm (`proposalRunning`): bị đăng xuất, đổi người hay "Bắt đầu lại" cắt thì `false`, không đụng gì.
   */
  reopenProposal(id: number): boolean {
    if (!startedBy.has(id) || cardOf(id)?.run.status !== 'running') return false
    startedBy.delete(id)
    setRun(id, { status: 'open', results: {} })
    return true
  },
  /** "Bỏ qua": chỉ khi chưa ai bấm Xác nhận. `true` khi thẻ vừa chuyển sang "đã bỏ qua" (nơi gọi báo kết cục đúng một lần); thẻ đã bấm hay đã mất thì `false`. */
  dismissProposal(id: number): boolean {
    if (cardOf(id)?.run.status !== 'open') return false
    setRun(id, { status: 'dismissed', results: {} })
    return true
  },
  /**
   * Vòng gửi của thẻ có được gửi tiếp không: mục của thẻ còn đó và vẫn `running` (mã mục không bao giờ dùng lại, nên "Bắt đầu lại" hay đổi người
   * — xoá mục — là hết), và người bấm Xác nhận vẫn là người đang đăng nhập (`setSignedIn`). Không phụ thuộc nút mở trợ lý nào đang dựng: đi
   * giữa khung ứng dụng và màn toàn màn hình làm mọi nút biến mất một lúc mà người dùng vẫn đăng nhập. Nơi không ai báo người đăng nhập (cây
   * không có `AssistantSignedIn`, như test đơn vị) thì người lúc bấm là `null` và vẫn khớp `null` — việc chạy không bị cắt. Hỏi trước **mỗi** lời gọi.
   */
  proposalRunning(id: number): boolean {
    return startedBy.has(id) && cardOf(id)?.run.status === 'running'
  },
  /**
   * Hội thoại của thẻ: cái ghi trên chính mục của nó (lúc câu trả lời về tới app), không phải hội thoại hiện tại của phiên — thẻ cũ có thể thuộc hội thoại mà máy chủ đã
   * thay bằng cái mới. Kết cục của thẻ báo tới đó. `null` khi mục không còn hay không có thẻ.
   */
  cardConversationId: (id: number): string | null => cardOf(id)?.conversationId ?? null,
  /**
   * Người dùng chọn Hữu ích / Chưa tốt (kèm lý do) cho một câu trả lời: nút hiện theo lựa chọn ngay. `true` chỉ khi nơi gọi phải **bắt đầu vòng gửi** (`useReplyFeedback`) — chưa có vòng
   * nào đang chạy; đang gửi thì lựa chọn chỉ được ghi lại và vòng đang chạy lấy nó (`nextRating`), nên mỗi lúc một lời gọi. `false` cũng khi không có gì đổi (bấm lại nút đang chọn),
   * mục đã mất, câu không có mã, hay đánh giá đã tắt (`setFeedbackOff`).
   */
  chooseRating(id: number, choice: RatingChoice): boolean {
    const entry = rateable(id)
    if (entry === null || session.feedbackOff || sameChoice(entry.rating.choice, choice)) return false
    setRating(id, { ...entry.rating, choice, failed: false, sending: true })
    return !entry.rating.sending
  },
  /**
   * Vòng gửi hỏi: gửi gì tiếp? Lựa chọn mới nhất nếu máy chủ chưa giữ nó — lựa chọn giữa chừng bị thay thì bỏ qua —, `null` khi không còn gì (máy chủ đã giữ lựa chọn cuối, mục đã mất, hay
   * đánh giá đã tắt): vòng dừng, `sending` về `false`. Hỏi trước **mỗi** lời gọi.
   */
  nextRating(id: number): RatingChoice | null {
    const entry = rateable(id)
    if (entry === null) return null
    const { choice, saved } = entry.rating
    if (choice !== null && !sameChoice(choice, saved) && !session.feedbackOff) return choice
    setRating(id, { ...entry.rating, sending: false })
    return null
  },
  /** Máy chủ đã nhận `choice`; mục đã mất thì bỏ im lặng. */
  savedRating(id: number, choice: RatingChoice) {
    const entry = rateable(id)
    if (entry !== null) setRating(id, { ...entry.rating, saved: choice })
  },
  /** Lời gọi lỗi: nút về điều máy chủ đang giữ, một dòng báo (`failed`), vòng gửi dừng — lựa chọn đang chờ gửi cũng bỏ. Mục đã mất thì bỏ im lặng. */
  failRating(id: number) {
    const entry = rateable(id)
    if (entry !== null) setRating(id, { choice: entry.rating.saved, saved: entry.rating.saved, sending: false, failed: true })
  },
  /** Máy chủ chưa có bảng học (503 `ASSISTANT_LEARNING_UNAVAILABLE`): ẩn nút đánh giá ở mọi câu trả lời tới khi tải lại trang. */
  setFeedbackOff() {
    if (!session.feedbackOff) update({ feedbackOff: true })
  },
  /** "Bắt đầu lại": xoá cuộc trò chuyện (và hội thoại ở máy chủ), khung vẫn mở. Ở app thì khoá đã lưu cũng mất: tải lại trang không mang nó về. */
  restart() {
    if (appPerson(owner) !== null) forgetConversation()
    generation += 1
    conversations = {}
    restoring = null
    startedBy.clear()
    typedTurns = 0
    autoTurns = 0
    update({ entries: [], pending: false })
  },
  /** Về trạng thái đầu (test); khoá hội thoại ở `sessionStorage` cũng bỏ. */
  reset() {
    session = INITIAL
    nextId = 1
    generation += 1
    conversations = {}
    restoring = null
    guest = null
    owner = null
    signedIn = null
    startedBy.clear()
    typedTurns = 0
    autoTurns = 0
    forgetConversation()
    for (const listener of listeners) listener()
  },
}

export function useAssistantSession(): AssistantSession {
  return useSyncExternalStore(assistantSession.subscribe, assistantSession.get, assistantSession.get)
}
