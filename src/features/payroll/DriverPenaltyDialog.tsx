import { CircleMinus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/Button'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { dataErrorMessage, useT, type MessageKey } from '@/lib/i18n'

import type { PayrollDriverSummary } from './payroll-api'
import { useSetDriverPenaltyMutation } from './usePayrollQueries'

export const PENALTY_NOTE_MAX = 200
/** Máy chủ nhận tối đa 13 chữ số (`@Digits(integer = 13)`). */
const PENALTY_MAX_DIGITS = 13

type PenaltyErrors = { readonly amount?: MessageKey; readonly note?: MessageKey }

/**
 * Chữ trong ô tiền phạt → số đồng; `null` khi không phải số nguyên không âm. Nhận dấu chấm ngăn nghìn như người Việt hay gõ
 * (`50.000`), nhưng `100.5` không phải cách viết nghìn nên là sai.
 */
export function parsePenaltyAmount(text: string): number | null {
  const trimmed = text.trim()
  const digits = /^\d{1,3}(\.\d{3})+$/.test(trimmed) ? trimmed.replaceAll('.', '') : trimmed
  return /^\d+$/.test(digits) ? Number(digits) : null
}

/** Kiểm form tiền phạt như máy chủ: số nguyên đồng không âm; có phạt thì phải có lý do (bỏ khoảng trắng), tối đa 200 ký tự. */
export function penaltyFormErrors(amountText: string, note: string): PenaltyErrors {
  if (amountText.trim() === '') return { amount: 'payroll.penalty.amountRequired' }
  const amount = parsePenaltyAmount(amountText)
  if (amount === null) return { amount: 'payroll.penalty.amountInvalid' }
  if (String(amount).length > PENALTY_MAX_DIGITS) return { amount: 'payroll.penalty.amountTooLarge' }
  if (note.trim().length > PENALTY_NOTE_MAX) return { note: 'payroll.penalty.noteTooLong' }
  if (amount > 0 && note.trim() === '') return { note: 'payroll.penalty.noteRequired' }
  return {}
}

/** Hộp nhập tiền phạt của một tài xế trong bảng lương nháp (quản lý công ty). */
export function DriverPenaltyDialog({ period, driver, onClose }: {
  period: string
  driver: PayrollDriverSummary
  onClose: () => void
}) {
  const t = useT()
  const mutation = useSetDriverPenaltyMutation(period)
  const [amount, setAmount] = useState(String(driver.penaltyVnd ?? 0))
  const [note, setNote] = useState(driver.penaltyNote ?? '')
  const [errors, setErrors] = useState<PenaltyErrors>({})

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = penaltyFormErrors(amount, note)
    setErrors(found)
    if (found.amount || found.note) return
    const penaltyVnd = parsePenaltyAmount(amount) ?? 0
    mutation.mutate(
      { driverId: driver.driverId, input: { penaltyVnd, note: penaltyVnd > 0 ? note.trim() : null } },
      {
        onSuccess: () => {
          toast.success(t('payroll.penalty.saved'))
          onClose()
        },
      },
    )
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent>
        <DialogHeader
          icon={CircleMinus}
          tone="warning"
          title={t('payroll.penalty.title', { name: driver.driverName })}
          description={t('payroll.penalty.description', { period })}
        />
        <form onSubmit={handleSubmit} noValidate>
          <div className="flex flex-col gap-4 px-7 py-5">
            <Input
              label={t('payroll.penalty.amount')}
              inputMode="numeric"
              numeric
              suffix={t('payroll.vnd')}
              value={amount}
              onChange={(event) => setAmount(event.currentTarget.value)}
              error={errors.amount ? t(errors.amount) : undefined}
            />
            <Textarea
              label={t('payroll.penalty.note')}
              rows={3}
              value={note}
              onChange={(event) => setNote(event.currentTarget.value)}
              hint={t('payroll.penalty.noteHint')}
              error={errors.note ? t(errors.note) : undefined}
            />
            {mutation.error ? <p role="alert" className="m-0 text-small text-danger">{dataErrorMessage(mutation.error, t)}</p> : null}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">{t('payroll.close')}</Button>
            </DialogClose>
            <Button type="submit" loading={mutation.isPending}>{t('payroll.penalty.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
