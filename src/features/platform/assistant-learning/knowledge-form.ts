import { z } from 'zod'
import type { MessageKey } from '@/lib/i18n'
import { AUDIENCES, BODY_MAX, EVAL_MAX, TITLE_MAX, TRY_QUESTION_MAX, type KnowledgeItem } from './assistant-learning'

/**
 * Form một mục kiến thức (thêm và sửa dùng chung) và ô câu hỏi của "Hỏi thử". Message của schema là key từ điển nên lỗi đổi theo ngôn ngữ;
 * giới hạn độ dài là của máy chủ (`POST /knowledge`, `/try`). Hai ô eval bỏ trống là không gửi.
 */
export const TITLE_REQUIRED = 'assistantLearning.form.errors.titleRequired' satisfies MessageKey
export const TITLE_TOO_LONG = 'assistantLearning.form.errors.titleTooLong' satisfies MessageKey
export const BODY_REQUIRED = 'assistantLearning.form.errors.bodyRequired' satisfies MessageKey
export const BODY_TOO_LONG = 'assistantLearning.form.errors.bodyTooLong' satisfies MessageKey
export const EVAL_TOO_LONG = 'assistantLearning.form.errors.evalTooLong' satisfies MessageKey
export const QUESTION_REQUIRED = 'assistantLearning.try.questionRequired' satisfies MessageKey
export const QUESTION_TOO_LONG = 'assistantLearning.try.questionTooLong' satisfies MessageKey

export const knowledgeFormSchema = z.object({
  audience: z.enum(AUDIENCES),
  title: z.string().trim().min(1, TITLE_REQUIRED).max(TITLE_MAX, TITLE_TOO_LONG),
  body: z.string().trim().min(1, BODY_REQUIRED).max(BODY_MAX, BODY_TOO_LONG),
  evalQuestion: z.string().trim().max(EVAL_MAX, EVAL_TOO_LONG),
  evalExpect: z.string().trim().max(EVAL_MAX, EVAL_TOO_LONG),
})

export type KnowledgeFormValues = z.output<typeof knowledgeFormSchema>

export const tryFormSchema = z.object({
  question: z.string().trim().min(1, QUESTION_REQUIRED).max(TRY_QUESTION_MAX, QUESTION_TOO_LONG),
})

export type TryFormValues = z.output<typeof tryFormSchema>

/** Form thêm mục: mở sẵn đối tượng khách ở trang công khai. */
export const EMPTY_KNOWLEDGE_FORM: KnowledgeFormValues = { audience: 'PUBLIC', title: '', body: '', evalQuestion: '', evalExpect: '' }

export function knowledgeFormOf(item: KnowledgeItem): KnowledgeFormValues {
  return { audience: item.audience, title: item.title, body: item.body, evalQuestion: item.evalQuestion ?? '', evalExpect: item.evalExpect ?? '' }
}
