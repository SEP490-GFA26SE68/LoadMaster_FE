import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { dataErrorMessage, useT } from '@/lib/i18n'

import { nextMonthPeriod } from './payroll-api'

type BaseSalaryAdjustmentProps = {
  period: string
  currentBaseSalary: number
  /** Câu nói lương riêng áp dụng cho ai — mỗi vai trò một câu. */
  help: string
  savedMessage: string
  mutation: { isPending: boolean; error: Error | null }
  onSave: (change: { effectiveFrom: string; baseSalaryVnd: number }, options: { onSuccess: () => void }) => void
}

/** Lương cứng riêng của một người, áp dụng từ tháng sau kỳ đang xem (không bao giờ sớm hơn tháng sau). Dùng chung cho tài xế, điều phối, kho. */
export function BaseSalaryAdjustment({ period, currentBaseSalary, help, savedMessage, mutation, onSave }: BaseSalaryAdjustmentProps) {
  const t = useT()
  const afterPeriod = nextMonthPeriod(new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)) - 1, 1))
  const afterToday = nextMonthPeriod()
  const month = afterPeriod > afterToday ? afterPeriod : afterToday
  const [amount, setAmount] = useState('')
  const [saved, setSaved] = useState(false)
  const valid = amount !== '' && !isNaN(Number(amount)) && Number(amount) >= 0

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!valid) return
    onSave(
      { effectiveFrom: `${month}-01`, baseSalaryVnd: Number(amount) },
      {
        onSuccess: () => {
          setSaved(true)
          toast.success(savedMessage)
        },
      },
    )
  }

  return (
    <section className="rounded-md border border-line-soft p-4" aria-label={t('payroll.statement.editBaseSalary')}>
      <h3 className="font-semibold">{t('payroll.statement.editBaseSalary')}</h3>
      <p className="mt-1 text-small text-ink-2">
        {help} ({t('payroll.statement.effectiveFromNextMonth', { month })})
      </p>
      <form onSubmit={handleSave} className="mt-3 flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Input
            label={t('payroll.statement.newBaseSalary')}
            type="number"
            min="0"
            step="1"
            placeholder={String(currentBaseSalary)}
            value={amount}
            onChange={(event) => {
              setSaved(false)
              setAmount(event.currentTarget.value)
            }}
            required
            suffix={t('payroll.vnd')}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm" loading={mutation.isPending} disabled={!valid || mutation.isPending}>
          {t('payroll.statement.saveBaseSalary')}
        </Button>
      </form>
      {saved ? <p className="mt-2 text-small text-cyan-800">{savedMessage}</p> : null}
      {mutation.error ? <p role="alert" className="mt-2 text-small text-danger">{dataErrorMessage(mutation.error, t)}</p> : null}
    </section>
  )
}
