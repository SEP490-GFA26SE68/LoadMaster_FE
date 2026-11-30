import { zodResolver } from '@hookform/resolvers/zod'
import { FlaskConical } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Textarea } from '@/components/ui/Textarea'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { TRY_QUESTION_MAX, type KnowledgeItem } from './assistant-learning'
import { tryFormSchema, type TryFormValues } from './knowledge-form'
import { useSingleFlight, useTryKnowledgeMutation } from './useAssistantLearning'

/**
 * "Hỏi thử": Lumo trả lời một câu hỏi bằng mục này (mô hình chạy lâu, chờ tới 95 giây). Một lượt hỏi mỗi lúc — ô và nút tắt trong lúc chờ,
 * không tự gửi lại. Câu trả lời vẽ thành chữ thường: không HTML, không Markdown, không liên kết bấm được.
 */
export function KnowledgeTryDialog({ item, onClose }: { item: KnowledgeItem; onClose: () => void }) {
  const t = useT()
  const ask = useTryKnowledgeMutation()
  const singleFlight = useSingleFlight()
  const [reply, setReply] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const form = useForm<TryFormValues>({ resolver: zodResolver(tryFormSchema), defaultValues: { question: '' } })
  const { register, formState: { errors } } = form
  const asking = ask.isPending

  async function submit({ question }: TryFormValues) {
    await singleFlight(async () => {
      setError(null)
      setReply(null)
      try {
        setReply(await ask.mutateAsync({ id: item.id, question }))
      } catch (cause) {
        setError(dataErrorMessage(cause, t))
      }
    })
  }

  const questionError = errors.question?.message === undefined
    ? undefined
    : errors.question.message === 'assistantLearning.try.questionTooLong'
      ? t('assistantLearning.try.questionTooLong', { max: TRY_QUESTION_MAX })
      : t('assistantLearning.try.questionRequired')

  return (
    <Dialog open onOpenChange={(open) => (open || asking ? undefined : onClose())}>
      <DialogContent className="w-150">
        <form noValidate onSubmit={form.handleSubmit(submit)}>
          <DialogHeader icon={FlaskConical} title={t('assistantLearning.try.title')} description={t('assistantLearning.try.description')} />
          <div className="flex max-h-[62vh] flex-col gap-4 overflow-y-auto px-7 py-5">
            <p className="text-body font-semibold break-words text-ink-strong">{item.title}</p>
            <Textarea label={t('assistantLearning.try.question')} rows={3} readOnly={asking} error={questionError} {...register('question')} />
            {asking ? <Banner tone="info">{t('assistantLearning.try.waiting')}</Banner> : null}
            {error === null ? null : <Banner tone="danger" role="alert">{error}</Banner>}
            {/* Vùng status có mặt từ đầu: trình đọc màn hình chỉ đọc chữ mới vào một vùng đã có sẵn, không đọc vùng vừa hiện ra. Khi rỗng, `-mt-4` trừ khoảng cách giữa các khối (không dùng `hidden`: vùng bị ẩn không còn là vùng thông báo) */}
            <div role="status" className="flex flex-col empty:-mt-4">
              {reply === null ? null : (
                <section aria-label={t('assistantLearning.try.reply')} className="flex flex-col gap-1.5 rounded-lg border border-border bg-n-50 px-3.5 py-3">
                  <h3 className="text-small font-semibold text-ink-2">{t('assistantLearning.try.reply')}</h3>
                  {reply === ''
                    ? <p className="text-body text-ink-3">{t('assistantLearning.try.replyEmpty')}</p>
                    : <p className="text-body whitespace-pre-wrap break-words text-ink-1">{reply}</p>}
                </section>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" disabled={asking} onClick={onClose}>{t('assistantLearning.try.close')}</Button>
            <Button type="submit" loading={asking}>{t('assistantLearning.try.ask')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
