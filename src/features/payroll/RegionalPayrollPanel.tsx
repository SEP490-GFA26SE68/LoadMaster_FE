import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { formatMonthText } from '@/components/ui/date-text'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { MonthInput } from '@/components/ui/TemporalInput'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'

import { nextMonthPeriod, REGIONAL_PAYROLL_START as firstMonth } from './payroll-api'
import { isFuturePayrollMonth } from './payroll-version-row'
import { changeRegionalRate, fetchRegionalRates, type RegionalRate } from './regional-payroll-api'


export function RegionalPayrollPanel() {
  const t = useT()
  const format = useFormat()
  const companyId = useAuthSafe()?.user?.companyId
  const [period, setPeriod] = useState(() => {
    const next = nextMonthPeriod()
    return next < firstMonth ? firstMonth : next
  })
  const valid = period >= firstMonth
  const writable = valid && isFuturePayrollMonth(period)
  const queryClient = useQueryClient()
  const prefix = ['regional-payroll', companyId] as const
  const rates = useQuery({
    queryKey: [...prefix, period],
    queryFn: () => fetchRegionalRates(period),
    enabled: valid,
  })
  const [editing, setEditing] = useState<RegionalRate | null>(null)
  const [deleting, setDeleting] = useState<RegionalRate | null>(null)
  const change = useMutation({
    mutationFn: changeRegionalRate,
    onSuccess: async (_, { region, monthly }) => {
      await queryClient.invalidateQueries({ queryKey: prefix })
      setEditing(null)
      setDeleting(null)
      toast.success(t(monthly === null ? 'payroll.regional.removed' : 'payroll.regional.saved', { region }))
    },
    onError: error => toast.error(dataErrorMessage(error, t)),
  })

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <MonthInput
          label={t('payroll.regional.period')} min={firstMonth} value={period}
          onChange={setPeriod} disabled={change.isPending}
          error={!valid ? t('payroll.regional.invalidMonth') : undefined}
        />
        <p className="max-w-3xl flex-1 basis-80 text-sm text-text-2">{t('payroll.regional.hint')}</p>
      </div>
      {valid && !writable && <p className="text-sm text-text-2">{t('payroll.regional.readOnly')}</p>}
      {rates.isLoading && <p role="status">{t('payroll.loading')}</p>}
      {valid && rates.isError && (
        <div role="alert" className="flex items-center gap-3">
          {dataErrorMessage(rates.error, t)}
          <Button variant="secondary" onClick={() => void rates.refetch()}>{t('payroll.retry')}</Button>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {valid && !rates.isError && rates.data?.map(rate => {
          const { region, effectiveFrom } = rate
          const ownMonth = effectiveFrom === `${period}-01`
          return (
            <section key={region} className="rounded-xl border border-border bg-bg p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{t('payroll.regional.region', { region })}</h2>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                  {effectiveFrom
                    ? t('payroll.regional.applied', { month: formatMonthText(effectiveFrom.slice(0, 7)) })
                    : t('payroll.regional.defaultRate')}
                </span>
              </div>
              <p className="mt-4 text-2xl font-semibold tabular-nums">{format.currency(rate.monthly)}</p>
              <p className="mt-1 text-sm text-text-2">
                {t('payroll.regional.minimum')} · {format.currency(rate.minimumMonthly)}
              </p>
              {writable && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                  <Button variant="secondary" size="sm" disabled={change.isPending} onClick={() => setEditing(rate)}>
                    {t(ownMonth ? 'payroll.regional.edit' : 'payroll.regional.create', { region })}
                  </Button>
                  {ownMonth && (
                    <Button variant="ghost" size="sm" className="text-danger"
                      disabled={change.isPending} onClick={() => setDeleting(rate)}>
                      {t('payroll.regional.remove', { region })}
                    </Button>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>
      {editing && (
        <RateEditor
          rate={editing} period={period} pending={change.isPending}
          onCancel={() => setEditing(null)}
          onSave={monthly => change.mutate({ region: editing.region, period, monthly })}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open danger pending={change.isPending}
          title={t('payroll.regional.removeTitle', { region: deleting.region, month: formatMonthText(period) })}
          description={t('payroll.regional.removeHint')}
          cancelLabel={t('payroll.cancel')} confirmLabel={t('payroll.regional.confirm')}
          onOpenChange={open => { if (!open && !change.isPending) setDeleting(null) }}
          onConfirm={() => change.mutate({ region: deleting.region, period, monthly: null })}
        />
      )}
    </div>
  )
}

function RateEditor({ rate, period, pending, onCancel, onSave }: {
  rate: RegionalRate
  period: string
  pending: boolean
  onCancel: () => void
  onSave: (monthly: number) => void
}) {
  const t = useT()
  const format = useFormat()
  const schema = z.object({
    monthly: z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(rate.minimumMonthly)),
  })
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { monthly: String(rate.monthly) },
  })
  const minimum = format.currency(rate.minimumMonthly)
  const title = rate.effectiveFrom === `${period}-01` ? 'payroll.regional.edit' : 'payroll.regional.create'
  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) onCancel() }}>
      <DialogContent>
        <form onSubmit={form.handleSubmit(values => onSave(values.monthly))} className="space-y-5">
          <DialogHeader
            title={t(title, { region: rate.region })}
            description={`${formatMonthText(period)} · ${t('payroll.regional.minimum')} ${minimum}`}
          />
          <div className="px-7">
            <Input
              {...form.register('monthly')} required numeric inputMode="numeric" disabled={pending}
              label={t('payroll.regional.amount')}
              error={form.formState.errors.monthly ? t('payroll.regional.invalid', { amount: minimum }) : undefined}
            />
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
