import type { EvalCaseDto, KnowledgeItemDto, LearningSignalsDto, WeakSignalDto } from './assistant-learning-dto'

/**
 * Luật thuần của màn Lumo học: các enum của hợp đồng, giới hạn độ dài, và cách đọc chặt thân phản hồi của máy chủ. Chữ từ máy chủ (tiêu đề,
 * nội dung, câu hỏi, câu trả lời) chỉ là chữ thường — màn vẽ thành text node, không bao giờ thành HTML hay Markdown có liên kết.
 */

export const KNOWLEDGE_STATUSES = ['DRAFT', 'APPROVED', 'REJECTED', 'RETIRED'] as const
export type KnowledgeStatus = (typeof KNOWLEDGE_STATUSES)[number]

/** Kênh của câu hỏi và đối tượng của mục kiến thức: `PUBLIC` khách ở trang công khai, `APP` người dùng trong ứng dụng. */
export const AUDIENCES = ['PUBLIC', 'APP'] as const
export type Audience = (typeof AUDIENCES)[number]

export const WEAK_KINDS = ['DOWN', 'FAILURE', 'HANDOFF'] as const
export type WeakKind = (typeof WEAK_KINDS)[number]

export const WEAK_REASONS = ['WRONG', 'MISSING', 'UNCLEAR', 'OTHER'] as const
export type WeakReason = (typeof WEAK_REASONS)[number]

/** Giới hạn của máy chủ (`POST /knowledge`, `/try`): form chặn trước khi gửi. */
export const TITLE_MAX = 120
export const BODY_MAX = 600
export const EVAL_MAX = 500
export const TRY_QUESTION_MAX = 500

/** Số liệu và câu yếu của 14 ngày gần nhất; nháp soạn từ chính khoảng đó. */
export const LEARNING_DAYS = 14

export type WeakSignal = {
  readonly question: string
  /** `null`: không có chữ trả lời để xem — luôn vậy ở kênh `APP`. */
  readonly reply: string | null
  /** `null`: loại máy chủ gửi app chưa biết. */
  readonly kind: WeakKind | null
  readonly reason: WeakReason | null
  readonly at: string
  readonly channel: Audience
}

export type LearningSignals = {
  readonly days: number
  readonly turns: number
  readonly up: number
  readonly down: number
  readonly failures: number
  readonly handoffs: number
  readonly cardsConfirmed: number
  readonly cardsDismissed: number
  readonly weak: readonly WeakSignal[]
}

export type KnowledgeItem = {
  readonly id: number
  readonly status: KnowledgeStatus
  readonly audience: Audience
  readonly title: string
  readonly body: string
  readonly evalQuestion: string | null
  readonly evalExpect: string | null
  readonly sourceCount: number
  readonly createdAt: string
  readonly decidedAt: string | null
  /** Chuỗi nguyên của máy chủ: gửi lại y nguyên khi duyệt, không đổi dạng. */
  readonly updatedAt: string
}

export type EvalCase = { readonly question: string; readonly expect: string; readonly audience: string; readonly title: string }

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value)

const countOf = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0)

const textOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null)

const isRecord = (value: unknown): boolean => typeof value === 'object' && value !== null

/**
 * Một dòng câu yếu. Câu hỏi không có chữ thì bỏ dòng. Kênh lạ coi như `APP` và kênh `APP` không bao giờ mang câu trả lời — kể cả khi máy
 * chủ lỡ gửi: chữ của công ty khách không lên màn nền tảng.
 */
function weakOf(dto: WeakSignalDto): WeakSignal | null {
  if (!isRecord(dto) || typeof dto.question !== 'string' || dto.question === '' || typeof dto.at !== 'string') return null
  const channel: Audience = dto.channel === 'PUBLIC' ? 'PUBLIC' : 'APP'
  return {
    question: dto.question,
    reply: channel === 'APP' ? null : textOrNull(dto.reply),
    kind: isOneOf(WEAK_KINDS, dto.kind) ? dto.kind : null,
    reason: isOneOf(WEAK_REASONS, dto.reason) ? dto.reason : null,
    at: dto.at,
    channel,
  }
}

export function signalsOf(dto: LearningSignalsDto): LearningSignals {
  return {
    days: countOf(dto.days),
    turns: countOf(dto.turns),
    up: countOf(dto.up),
    down: countOf(dto.down),
    failures: countOf(dto.failures),
    handoffs: countOf(dto.handoffs),
    cardsConfirmed: countOf(dto.cardsConfirmed),
    cardsDismissed: countOf(dto.cardsDismissed),
    weak: (Array.isArray(dto.weak) ? dto.weak : []).flatMap((row) => weakOf(row) ?? []),
  }
}

/** Một mục kiến thức; thiếu mã, trạng thái hay đối tượng lạ, hay thiếu chữ thì không đọc được và bị bỏ (không có nút nào an toàn cho nó). */
export function knowledgeOf(dto: KnowledgeItemDto): KnowledgeItem | null {
  if (!isRecord(dto) || !Number.isSafeInteger(dto.id) || !isOneOf(KNOWLEDGE_STATUSES, dto.status) || !isOneOf(AUDIENCES, dto.audience)) return null
  if (typeof dto.title !== 'string' || typeof dto.body !== 'string' || typeof dto.updatedAt !== 'string' || typeof dto.createdAt !== 'string') return null
  return {
    id: dto.id,
    status: dto.status,
    audience: dto.audience,
    title: dto.title,
    body: dto.body,
    evalQuestion: textOrNull(dto.evalQuestion),
    evalExpect: textOrNull(dto.evalExpect),
    sourceCount: countOf(dto.sourceCount),
    createdAt: dto.createdAt,
    decidedAt: textOrNull(dto.decidedAt),
    updatedAt: dto.updatedAt,
  }
}

export function knowledgeListOf(dtos: readonly KnowledgeItemDto[] | null | undefined): KnowledgeItem[] {
  return (Array.isArray(dtos) ? dtos : []).flatMap((dto) => knowledgeOf(dto) ?? [])
}

export function evalCasesOf(dtos: readonly EvalCaseDto[] | null | undefined): EvalCase[] {
  return (Array.isArray(dtos) ? dtos : []).flatMap((dto) =>
    isRecord(dto) && typeof dto.question === 'string' ? [{ question: dto.question, expect: textOrNull(dto.expect) ?? '', audience: textOrNull(dto.audience) ?? '', title: textOrNull(dto.title) ?? '' }] : [])
}

/** Ba tab của danh sách kiến thức: nháp, đã duyệt, đã gỡ (gỡ khỏi Lumo: mục đã duyệt bị gỡ, và nháp bị bỏ). */
export const KNOWLEDGE_TABS = ['draft', 'approved', 'removed'] as const
export type KnowledgeTab = (typeof KNOWLEDGE_TABS)[number]

export const TAB_STATUSES: Readonly<Record<KnowledgeTab, readonly KnowledgeStatus[]>> = {
  draft: ['DRAFT'],
  approved: ['APPROVED'],
  removed: ['REJECTED', 'RETIRED'],
}

export function itemsOfTab(items: readonly KnowledgeItem[], tab: KnowledgeTab): KnowledgeItem[] {
  return items.filter((item) => TAB_STATUSES[tab].includes(item.status))
}

/** Mục còn có thể hỏi thử: đang là nháp hay đang được Lumo dùng. */
export const canTry = (item: KnowledgeItem): boolean => item.status === 'DRAFT' || item.status === 'APPROVED'

/** Thông báo ở đầu màn sau một thao tác (đã lưu, đã duyệt, lỗi…): một thông báo mỗi lúc, thay bằng thông báo của thao tác sau. */
export type LearningNotice = { readonly tone: 'info' | 'warning' | 'danger'; readonly text: string }
