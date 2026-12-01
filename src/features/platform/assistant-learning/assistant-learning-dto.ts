/**
 * Hình dạng JSON của phần "Lumo học" của máy chủ: mọi đường dẫn dưới `/api/assistant/learning` (vai trò `SYSTEM_SUPPORTER`,
 * `SYSTEM_ADMIN`), phản hồi bọc `{ success, data }` như các API khác. Chỉ `assistant-learning-api.ts` đọc các kiểu này; màn dùng kiểu
 * đã đọc chặt ở `assistant-learning.ts`. Chưa có bảng học (V63) thì mọi endpoint trả 503 `ASSISTANT_LEARNING_UNAVAILABLE`.
 */

/** `GET /signals?days=14` — một dòng của `weak`: câu hỏi và câu trả lời đã che email, số điện thoại. */
export type WeakSignalDto = {
  readonly question: string
  /** Trên kênh `APP` luôn `null` (chữ của công ty khách không lên màn nền tảng). */
  readonly reply: string | null
  readonly kind: string
  readonly reason: string | null
  /** ISO-8601 có múi giờ. */
  readonly at: string
  readonly channel: string
}

export type LearningSignalsDto = {
  readonly days: number
  readonly turns: number
  readonly up: number
  readonly down: number
  readonly failures: number
  readonly handoffs: number
  readonly cardsConfirmed: number
  readonly cardsDismissed: number
  /** Tối đa 50, mới nhất trước. */
  readonly weak: readonly WeakSignalDto[]
}

/** Một mục kiến thức. `updatedAt` là chuỗi nguyên của máy chủ — gửi lại y nguyên khi duyệt. */
export type KnowledgeItemDto = {
  readonly id: number
  readonly status: string
  readonly audience: string
  readonly title: string
  readonly body: string
  readonly evalQuestion: string | null
  readonly evalExpect: string | null
  readonly sourceCount: number
  readonly createdAt: string
  readonly decidedAt: string | null
  readonly updatedAt: string
}

/** `POST /knowledge`. */
export type KnowledgeInputDto = {
  readonly audience: string
  readonly title: string
  readonly body: string
  readonly evalQuestion?: string
  readonly evalExpect?: string
}

/**
 * `PUT /knowledge/{id}`: cùng thân và thêm `updatedAt` — chuỗi nguyên của bản người sửa đã mở; bản trong bảng đã đổi thì 409
 * `ASSISTANT_KNOWLEDGE_STATE`.
 */
export type KnowledgeUpdateDto = KnowledgeInputDto & { readonly updatedAt: string }

/** `POST /knowledge/{id}/approve`: `updatedAt` của bản người duyệt đã đọc; bản trong bảng đã đổi thì 409 `ASSISTANT_KNOWLEDGE_STATE`. */
export type KnowledgeApproveDto = { readonly updatedAt: string }

/** `POST /drafts` — `days` 1..30; trả 0..6 nháp mới. */
export type DraftRequestDto = { readonly days: number }
export type DraftResultDto = { readonly created: readonly KnowledgeItemDto[] }

/** `POST /knowledge/{id}/try`. */
export type TryRequestDto = { readonly question: string }
export type TryResultDto = { readonly reply: string }

/** `GET /eval-cases` — mục `APPROVED` có `evalQuestion`. */
export type EvalCaseDto = {
  readonly question: string
  readonly expect: string
  readonly audience: string
  readonly title: string
}
