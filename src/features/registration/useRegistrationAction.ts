import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { fieldOfError } from './company-info-form'

/** Việc đang chạy: nút chính của bước, hay "Gửi lại mã" (nút chính chỉ khoá, không hiện xe chạy). */
export type RegistrationBusy = 'submit' | 'resend' | null

/** Tên ô mà lỗi máy chủ có thể nói tới, đủ cho cả hai biểu mẫu. */
type InfoForm = {
  setError: (field: 'companyCode' | 'taxCode' | 'email' | 'phone.number', error: { message: string }) => void
  setFocus: (field: 'companyCode' | 'taxCode' | 'email' | 'phone') => void
}

/**
 * Chạy một lượt gọi máy chủ của luồng đăng ký: lỗi thành toast; lỗi nói tới một ô thì gắn vào ô đó và đưa con trỏ tới ô khi biểu mẫu mở
 * khoá trở lại.
 */
export function useRegistrationAction(form: InfoForm) {
  const t = useT()
  const [busy, setBusy] = useState<RegistrationBusy>(null)
  const [wrongField, setWrongField] = useState<ReturnType<typeof fieldOfError>>(null)

  useEffect(() => {
    if (busy === null && wrongField !== null) form.setFocus(wrongField === 'phone.number' ? 'phone' : wrongField)
  }, [busy, wrongField, form])

  async function run(kind: Exclude<RegistrationBusy, null>, action: () => Promise<void>) {
    setBusy(kind)
    setWrongField(null)
    try {
      await action()
    } catch (err) {
      const message = dataErrorMessage(err, t)
      const field = fieldOfError(err)
      if (field) form.setError(field, { message })
      setWrongField(field)
      toast.error(message)
    } finally {
      setBusy(null)
    }
  }

  return { busy, run }
}
