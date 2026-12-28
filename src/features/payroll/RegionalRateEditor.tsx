import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/Button'
import { formatMonthText } from '@/components/ui/date-text'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { useFormat, useT } from '@/lib/i18n'

import type { RegionalRate } from './regional-payroll-api'

/** Hộp thoại sửa mức lương của một vùng; không cho thấp hơn mức tối thiểu của vùng đó. */
export function RegionalRateEditor({ rate, period, pending, onCancel, onSave }: {
  rate: RegionalRate
  period: string
  pending: boolean
  onCancel: () => void
  onSave: (values: { monthly: number; hourly: number }) => void
}) {
  const t = useT()
  const format = useFormat()
  const schema = z.object({
    monthly: z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(rate.minimumMonthly)),
    hourly: z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(rate.minimumHourly)),
  })
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { monthly: String(rate.monthly), hourly: String(rate.hourly ?? rate.minimumHourly) },
  })
  const minimum = format.currency(rate.minimumMonthly)
  const title = rate.effectiveFrom === `${period}-01` ? 'payroll.regional.edit' : 'payroll.regional.create'
  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) onCancel() }}>
      <DialogContent>
        <form onSubmit={form.handleSubmit(onSave)} className="space-y-5">
          <DialogHeader
            title={t(title, { region: rate.region })}
            description={`${formatMonthText(period)} · ${t('payroll.regional.minimum')} ${minimum}`}
          />
          <div className="space-y-4 px-7">
            <Input
              {...form.register('monthly')} required numeric inputMode="numeric" disabled={pending}
              label={t('payroll.regional.amount')}
              error={form.formState.errors.monthly ? t('payroll.regional.invalid', { amount: minimum }) : undefined}
            />
            <Input
              {...form.register('hourly')} required numeric inputMode="numeric" disabled={pending}
              label={t('payroll.regional.hourlyAmount')}
              error={form.formState.errors.hourly
                ? t('payroll.regional.invalid', { amount: format.currency(rate.minimumHourly) }) : undefined}
            />
            <p className="text-small text-text-2">
              {t('payroll.regional.hourly')} · {format.currency(rate.minimumHourly)}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>
              {t('payroll.cancel')}
            </Button>
            <Button type="submit" loading={pending}>{t('payroll.regional.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
