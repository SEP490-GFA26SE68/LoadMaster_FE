import { zodResolver } from '@hookform/resolvers/zod'
import { BookOpenText } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/RadioGroup'
import { Textarea } from '@/components/ui/Textarea'
import { fieldLabelClass } from '@/components/ui/field-styles'
import { isApiError } from '@/lib/api-client'
import { dataErrorMessage, useT, type TFunction } from '@/lib/i18n'
import { AUDIENCES, BODY_MAX, EVAL_MAX, TITLE_MAX, type KnowledgeItem } from './assistant-learning'
import { EMPTY_KNOWLEDGE_FORM, knowledgeFormOf, knowledgeFormSchema, type KnowledgeFormValues } from './knowledge-form'
import { useCreateKnowledgeMutation, useSingleFlight, useUpdateKnowledgeMutation } from './useAssistantLearning'

/** Mã lỗi của máy chủ khi mục đã đổi trên máy chủ từ lúc người dùng mở nó (hay không còn ở trạng thái cho phép). */
const STATE_CHANGED = 'ASSISTANT_KNOWLEDGE_STATE'

/** Câu lỗi của một ô: key từ điển do schema đặt; chỉ câu "tối đa" có `{max}`, ô khác bỏ qua tham số thừa. */
function fieldError(t: TFunction, key: string | undefined, max: number): string | undefined {
  if (key === undefined) return undefined
  // TFunction không suy được từ key động (như `dataErrorMessage`)
  return (t as unknown as (key: string, params: { max: number }) => string)(key, { max })
}

/**
 * Thêm hay sửa một mục kiến thức. `item` vắng là thêm mục (nháp mới); có `item` là sửa — gửi kèm `updatedAt` của **bản đã mở** (`item` chốt lúc
 * bấm Sửa, không đổi khi danh sách tải lại sau lưng). Mục đã duyệt, đã gỡ hay đã bỏ mà sửa thì về Nháp: hộp thoại nói trước điều đó.
 *
 * Máy chủ trả 409 `ASSISTANT_KNOWLEDGE_STATE` (bản đã đổi): hộp thoại **giữ nguyên** và chữ đã gõ, báo nội dung vừa đổi, danh sách tải lại
 * (hook ghi làm việc đó) — không mất chữ nào. Nút Lưu tắt vì bản đang mở đã cũ: chép chữ ra, đóng, mở lại mục để sửa trên bản mới.
 * Lỗi khác hiện ngay trong hộp thoại, bấm Lưu lại được.
 */
export function KnowledgeFormDialog({ item, onClose, onSaved }: {
  item: KnowledgeItem | null
  onClose: () => void
  onSaved: (saved: { title: string; backToDraft: boolean }) => void
}) {
  const t = useT()
  const create = useCreateKnowledgeMutation()
  const update = useUpdateKnowledgeMutation()
  const singleFlight = useSingleFlight()
  const [error, setError] = useState<string | null>(null)
  const [stale, setStale] = useState(false)
  const form = useForm<KnowledgeFormValues>({
    resolver: zodResolver(knowledgeFormSchema),
    defaultValues: item === null ? EMPTY_KNOWLEDGE_FORM : knowledgeFormOf(item),
  })
  const { register, control, formState: { errors } } = form
  const saving = create.isPending || update.isPending
  const backToDraft = item !== null && item.status !== 'DRAFT'

  async function save(values: KnowledgeFormValues) {
    await singleFlight(async () => {
      setError(null)
      try {
        if (item === null) await create.mutateAsync(values)
        else await update.mutateAsync({ id: item.id, fields: values, updatedAt: item.updatedAt })
        onSaved({ title: values.title, backToDraft })
      } catch (cause) {
        if (isApiError(cause) && cause.code === STATE_CHANGED) setStale(true)
        else setError(dataErrorMessage(cause, t))
      }
    })
  }

  return (
    <Dialog open onOpenChange={(open) => (open || saving ? undefined : onClose())}>
      <DialogContent className="w-150">
        <form noValidate onSubmit={form.handleSubmit(save)}>
          <DialogHeader
            icon={BookOpenText}
            title={item === null ? t('assistantLearning.form.createTitle') : t('assistantLearning.form.editTitle')}
            description={t('assistantLearning.form.description')}
          />
          <div className="flex max-h-[62vh] flex-col gap-4 overflow-y-auto px-7 py-5">
            {backToDraft ? <Banner tone="info">{t('assistantLearning.form.backToDraft')}</Banner> : null}
            {stale ? <Banner tone="warning" role="alert">{t('assistantLearning.form.stale')}</Banner> : null}
            {error === null ? null : <Banner tone="danger" role="alert">{error}</Banner>}

            <fieldset className="flex flex-col gap-1.5">
              <legend className={fieldLabelClass}>{t('assistantLearning.form.audience')}</legend>
              <Controller
                control={control}
                name="audience"
                render={({ field }) => (
                  <RadioGroup value={field.value} onValueChange={field.onChange} className="gap-2">
                    {AUDIENCES.map((audience) => (
                      <RadioGroupItem key={audience} value={audience} label={t(`assistantLearning.knowledge.audience.${audience}`)} />
                    ))}
                  </RadioGroup>
                )}
              />
            </fieldset>
            <Input
              label={t('assistantLearning.form.titleLabel')}
              required
              error={fieldError(t, errors.title?.message, TITLE_MAX)}
              {...register('title')}
            />
            <Textarea
              label={t('assistantLearning.form.body')}
              required
              rows={6}
              error={fieldError(t, errors.body?.message, BODY_MAX)}
              {...register('body')}
            />
            <Input
              label={t('assistantLearning.form.evalQuestion')}
              hint={t('assistantLearning.form.evalHint')}
              error={fieldError(t, errors.evalQuestion?.message, EVAL_MAX)}
              {...register('evalQuestion')}
            />
            <Input
              label={t('assistantLearning.form.evalExpect')}
              error={fieldError(t, errors.evalExpect?.message, EVAL_MAX)}
              {...register('evalExpect')}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t('assistantLearning.form.cancel')}</Button>
            <Button type="submit" loading={saving} disabled={stale || saving}>{t('assistantLearning.form.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
