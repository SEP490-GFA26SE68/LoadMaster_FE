import { ASSISTANT_TIMEOUT_MS } from '@/features/marketing/assistant/assistant-api'
import { api } from '@/lib/api-client'
import { usesBackend } from '@/lib/backend-config'
import type {
  DraftRequestDto,
  DraftResultDto,
  EvalCaseDto,
  KnowledgeApproveDto,
  KnowledgeInputDto,
  KnowledgeItemDto,
  KnowledgeUpdateDto,
  LearningSignalsDto,
  TryRequestDto,
  TryResultDto,
} from './assistant-learning-dto'
import {
  evalCasesOf,
  knowledgeListOf,
  knowledgeListsOf,
  LEARNING_DAYS,
  signalsOf,
  type Audience,
  type EvalCase,
  type KnowledgeItem,
  type KnowledgeLists,
  type KnowledgeStatus,
  type LearningSignals,
} from './assistant-learning'

/**
 * Lớp mạng của màn Lumo học (`/nen-tang/lumo-hoc`), mọi đường dẫn dưới `/api/assistant/learning`, token của người dùng (quản trị hệ thống,
 * hỗ trợ khách hàng).
 *
 * | Hàm                    | Endpoint                                              |
 * |------------------------|-------------------------------------------------------|
 * | `fetchLearningSignals` | `GET /signals?days=14`                                |
 * | `fetchKnowledgeList`   | `GET /knowledge?status=` (bốn lần, mỗi trạng thái một) |
 * | `createKnowledge`      | `POST /knowledge`                                     |
 * | `updateKnowledge`      | `PUT /knowledge/{id}` (kèm `updatedAt` của bản đã mở) |
 * | `approveKnowledge`     | `POST /knowledge/{id}/approve` (`{ updatedAt }`)      |
 * | `rejectKnowledge`      | `POST /knowledge/{id}/reject`                         |
 * | `retireKnowledge`      | `POST /knowledge/{id}/retire`                         |
 * | `draftFromWeakSignals` | `POST /drafts` (mô hình soạn, chờ tới 95 giây)        |
 * | `tryKnowledge`         | `POST /knowledge/{id}/try` (mô hình trả lời, 95 giây) |
 * | `fetchEvalCases`       | `GET /eval-cases`                                     |
 *
 * Chỉ có khi nhóm `assistant` nối máy chủ: kho mẫu không có bảng học. Chưa chạy V63 thì mọi endpoint trả 503 `ASSISTANT_LEARNING_UNAVAILABLE`
 * (`isLearningUnavailable` ở `marketing/assistant/assistant-api.ts` nhận ra). Các lệnh ghi **không đọc thân trả về**: thân sai dạng sau khi
 * máy chủ đã làm xong không thành lỗi; màn đọc lại danh sách.
 */
export const ASSISTANT_LEARNING_ON_BACKEND = usesBackend('assistant')

const BASE = '/api/assistant/learning'

/** Các ô của form kiến thức; hai ô eval bỏ trống thì không gửi. */
export type KnowledgeFields = {
  readonly audience: Audience
  readonly title: string
  readonly body: string
  readonly evalQuestion: string
  readonly evalExpect: string
}

function inputOf(fields: KnowledgeFields): KnowledgeInputDto {
  return {
    audience: fields.audience,
    title: fields.title,
    body: fields.body,
    ...(fields.evalQuestion === '' ? {} : { evalQuestion: fields.evalQuestion }),
    ...(fields.evalExpect === '' ? {} : { evalExpect: fields.evalExpect }),
  }
}

// GET /api/assistant/learning/signals?days=14
export async function fetchLearningSignals(): Promise<LearningSignals> {
  return signalsOf(await api().get<LearningSignalsDto>(`${BASE}/signals`, { query: { days: LEARNING_DAYS } }))
}

// GET /api/assistant/learning/knowledge?status=… — mỗi trạng thái một lần đọc, mỗi lần tối đa 200 mục, `updatedAt` mới nhất trước. Không đọc chung
// (thiếu `status`): máy chủ cắt ở 200 mục mới nhất của mọi trạng thái, mục đã duyệt cũ rơi khỏi danh sách và không còn gỡ được
export async function fetchKnowledgeList(): Promise<KnowledgeLists> {
  const read = (status: KnowledgeStatus) => api().get<readonly KnowledgeItemDto[]>(`${BASE}/knowledge`, { query: { status } })
  const [DRAFT, APPROVED, REJECTED, RETIRED] = await Promise.all([read('DRAFT'), read('APPROVED'), read('REJECTED'), read('RETIRED')])
  return knowledgeListsOf({ DRAFT, APPROVED, REJECTED, RETIRED })
}

// POST /api/assistant/learning/knowledge
export async function createKnowledge(fields: KnowledgeFields): Promise<void> {
  await api().post<unknown>(`${BASE}/knowledge`, { body: inputOf(fields) })
}

// PUT /api/assistant/learning/knowledge/{id} — `updatedAt` y nguyên của bản người sửa đã mở; bản đã đổi thì 409 `ASSISTANT_KNOWLEDGE_STATE`
export async function updateKnowledge(id: number, fields: KnowledgeFields, updatedAt: string): Promise<void> {
  const body: KnowledgeUpdateDto = { ...inputOf(fields), updatedAt }
  await api().put<unknown>(`${BASE}/knowledge/${id}`, { body })
}

// POST /api/assistant/learning/knowledge/{id}/approve — `updatedAt` y nguyên của bản người duyệt đã đọc
export async function approveKnowledge(id: number, updatedAt: string): Promise<void> {
  const body: KnowledgeApproveDto = { updatedAt }
  await api().post<unknown>(`${BASE}/knowledge/${id}/approve`, { body })
}

// POST /api/assistant/learning/knowledge/{id}/reject
export async function rejectKnowledge(id: number): Promise<void> {
  await api().post<unknown>(`${BASE}/knowledge/${id}/reject`)
}

// POST /api/assistant/learning/knowledge/{id}/retire
export async function retireKnowledge(id: number): Promise<void> {
  await api().post<unknown>(`${BASE}/knowledge/${id}/retire`)
}

// POST /api/assistant/learning/drafts — mô hình soạn nháp từ câu yếu của 14 ngày; chờ tới 95 giây, không tự gửi lại
export async function draftFromWeakSignals(): Promise<KnowledgeItem[]> {
  const body: DraftRequestDto = { days: LEARNING_DAYS }
  const result = await api().post<DraftResultDto>(`${BASE}/drafts`, { body, timeoutMs: ASSISTANT_TIMEOUT_MS })
  return knowledgeListOf(result?.created)
}

// POST /api/assistant/learning/knowledge/{id}/try — hỏi thử một câu với mục này; chữ trả về là chữ thường
export async function tryKnowledge(id: number, question: string): Promise<string> {
  const body: TryRequestDto = { question }
  const result = await api().post<TryResultDto>(`${BASE}/knowledge/${id}/try`, { body, timeoutMs: ASSISTANT_TIMEOUT_MS })
  return typeof result?.reply === 'string' ? result.reply : ''
}

// GET /api/assistant/learning/eval-cases
export async function fetchEvalCases(): Promise<EvalCase[]> {
  return evalCasesOf(await api().get<readonly EvalCaseDto[]>(`${BASE}/eval-cases`))
}
