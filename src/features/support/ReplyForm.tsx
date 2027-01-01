import { zodResolver } from '@hookform/resolvers/zod'
import { Send } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Textarea'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { replyFormSchema, translateSupportError, type ReplyFormValues } from './support-form'
import { SupportImagePicker } from './SupportImagePicker'

/** Cỡ cảm ứng cho kho và tài xế mở hộp thoại từ nút tài khoản 56 px (AGENTS mục 5, 10): nút 56 px, chữ từ 16 px. */
const TOUCH_BUTTON = 'pointer-coarse:h-14 pointer-coarse:text-body-lg'

/** Ô trả lời ở cuối cuộc trao đổi: chữ, ảnh đính kèm, nút gửi. Gửi lỗi thì chữ đang gõ và ảnh ở lại. */
export function ReplyForm({ onReply, pending }: { onReply: (text: string, images: string[]) => Promise<void>; pending: boolean }) {
  const t = useT()
  const [serverError, setServerError] = useState<unknown>(null)
  const [images, setImages] = useState<string[]>([])
  const form = useForm<ReplyFormValues>({ resolver: zodResolver(replyFormSchema), defaultValues: { text: '' } })
  const { errors } = form.formState

  async function handleValid({ text }: ReplyFormValues) {
    setServerError(null)
    try {
      await onReply(text, images)
      form.reset({ text: '' })
      setImages([])
    } catch (error) {
      setServerError(error)
    }
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(handleValid)} className="flex flex-col gap-3">
      <Textarea
        label={t('support.thread.reply')}
        placeholder={t('support.thread.replyPlaceholder')}
        rows={3}
        className="pointer-coarse:text-body-lg"
        error={translateSupportError(t, errors.text?.message)}
        {...form.register('text')}
      />
      <SupportImagePicker images={images} onChange={setImages} disabled={pending} />
      {serverError ? (
        <p role="alert" className="m-0 rounded-md border border-badge-danger-border bg-badge-danger-bg px-3 py-2 text-body text-badge-danger-fg">
          {dataErrorMessage(serverError, t)}
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={pending} className={TOUCH_BUTTON}>
          <Send strokeWidth={1.5} />{t('support.thread.send')}
        </Button>
      </div>
    </form>
  )
}
