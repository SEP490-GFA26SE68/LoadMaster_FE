import { useSyncExternalStore } from 'react'
import type { AssistantHandoff, AssistantLink, AssistantSurface, UiAction } from './assistant-api'
import type { TopicId } from './assistant-kb'
import type { AssistantProposal, ProposalResult, ProposalRun } from './assistant-proposal'
import type { PanelPlacement } from './panel-position'
import type { SmallTalkKind } from './assistant-route'

/**
 * Cuộc trò chuyện với trợ lý, chỉ trong bộ nhớ của trang (không `localStorage`): đóng rồi mở lại, hay chuyển giữa các trang công khai,
 * vẫn giữ; tải lại trang là mất. Nút mở (bundle đầu) và khung chat (chunk lười) cùng đọc một chỗ này. Khi nối máy chủ, mã hội thoại của
 * từng bề mặt cũng chỉ trong bộ nhớ; mã khách (`guestKey`) nằm ở `sessionStorage` của tab — tải lại trang vẫn là cùng một khách.
 */
export type AssistantEntry =
  | { readonly id: number; readonly kind: 'user'; readonly text: string }
  /** `question`: câu khách đã hỏi, khi hỏi lại được mô hình bằng "Hỏi Lumo chi tiết" (nối máy chủ, trang công khai). */
  | { readonly id: number; readonly kind: 'answer'; readonly topicId: TopicId; readonly question?: string }
  /** Câu xã giao của từ điển (chào, cảm ơn, tạm biệt, "ok"). */
  | { readonly id: number; readonly kind: 'smallTalk'; readonly smallTalk: SmallTalkKind }
  | { readonly id: number; readonly kind: 'fallback' }
  | { readonly id: number; readonly kind: 'advisor'; readonly runs: number }
  /** `cause`: lỗi của lượt gọi không có câu soạn sẵn thay thế (bản tin) — màn nói đúng lý do; vắng là câu "chưa trả lời được" chung. */
  | { readonly id: number; readonly kind: 'error'; readonly cause?: unknown }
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
      /** Thẻ đề xuất kèm câu trả lời (chỉ trong ứng dụng); `null` là không có thẻ. */
      readonly proposal: AssistantProposal | null
      /** Việc chạy của thẻ — ở đây, không ở state của thành phần, nên đóng mở khung chat không làm mất. */
      readonly run: ProposalRun
    }

/** `id` của khung chat — `aria-controls` của nút mở. */
export const ASSISTANT_PANEL_ID = 'tro-ly-lumo'

/** Khoá `sessionStorage` của mã khách. */
export const GUEST_KEY_STORAGE = 'loadmaster.tro-ly-lumo'
const GUEST_KEY = /^[A-Za-z0-9_-]{16,64}$/
const GUEST_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'

type NewEntry = AssistantEntry extends infer Entry ? (Entry extends AssistantEntry ? Omit<Entry, 'id'> : never) : never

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
}

const INITIAL: AssistantSession = { open: false, entries: [], pending: false, expanded: false, placement: null }

let session = INITIAL
let nextId = 1
/** Tăng mỗi lần "Bắt đầu lại": câu trả lời về muộn của cuộc trò chuyện cũ bị bỏ. */
let generation = 0
let conversations: Partial<Record<AssistantSurface, string>> = {}
let guest: string | null = null
/** Ai đang trò chuyện (`<bề mặt>:<khoá người dùng>`, khoá là `signedInKey`: mã và email): đổi người hay đổi bề mặt thì cuộc trò chuyện cũ không theo sang. */
let owner: string | null = null
/**
 * Khoá (`signedInKey`: mã **và** email — hai người thật cùng vai trò ở chế độ Keycloak có cùng `User.id`) của người đang đăng nhập như `AssistantSignedIn` (một thành phần trong `Providers`, luôn có mặt) báo; `null` là chưa ai báo hay đã đăng xuất. Không phải
 * một phần của state vẽ ra: không ai vẽ theo nó, chỉ vòng gửi của thẻ đề xuất hỏi.
 */
let signedIn: string | null = null
/** Thẻ đang chạy (mã mục) → người đã bấm Xác nhận lúc đó (`signedIn` lúc bấm). Mất mục là việc chạy đã bị dừng: đăng xuất, đổi người, hay xong. */
const startedBy = new Map<number, string | null>()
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

function setRun(id: number, run: ProposalRun) {
  update({ entries: session.entries.map((entry) => (entry.id === id && entry.kind === 'ai' ? { ...entry, run } : entry)) })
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
    update({ entries: [...session.entries, ...entries.map((entry) => ({ ...entry, id: nextId++ }) as AssistantEntry)] })
  },
  /** Hội thoại đang nói tiếp với máy chủ ở bề mặt đó; `null` là chưa có. */
  conversationId: (surface: AssistantSurface): string | null => conversations[surface] ?? null,
  setConversationId(surface: AssistantSurface, id: string) {
    conversations = { ...conversations, [surface]: id }
  },
  guestKey,
  /** Gắn cuộc trò chuyện với người đang xem; người khác (đăng xuất rồi đăng nhập, từ trang công khai vào ứng dụng) thì xoá và đóng khung. */
  bind(next: string) {
    if (owner !== null && owner !== next) {
      generation += 1
      conversations = {}
      startedBy.clear()
      update({ entries: [], pending: false, open: false })
    }
    owner = next
  },
  /**
   * Ai đang đăng nhập — `AssistantSignedIn` báo mỗi khi mã đổi, trong **layout effect** (cùng lượt commit với lúc `AuthProvider` đổi người, không trễ
   * thêm một lượt effect nào). Người khác (kể cả `null`: đăng xuất) với người đã bấm Xác nhận thì việc chạy của thẻ đó dừng **hẳn**:
   * cùng người đăng nhập lại cũng không chạy tiếp.
   */
  setSignedIn(next: string | null) {
    signedIn = next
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
  /** "Bỏ qua": chỉ khi chưa ai bấm Xác nhận. */
  dismissProposal(id: number) {
    if (cardOf(id)?.run.status === 'open') setRun(id, { status: 'dismissed', results: {} })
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
  /** "Bắt đầu lại": xoá cuộc trò chuyện (và hội thoại ở máy chủ), khung vẫn mở. */
  restart() {
    generation += 1
    conversations = {}
    startedBy.clear()
    update({ entries: [], pending: false })
  },
  /** Về trạng thái đầu (test). */
  reset() {
    session = INITIAL
    nextId = 1
    generation += 1
    conversations = {}
    guest = null
    owner = null
    signedIn = null
    startedBy.clear()
    for (const listener of listeners) listener()
  },
}

export function useAssistantSession(): AssistantSession {
  return useSyncExternalStore(assistantSession.subscribe, assistantSession.get, assistantSession.get)
}
