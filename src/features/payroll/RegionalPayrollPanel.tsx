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
import { ApiError } from '@/lib/api-client'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'

import { nextMonthPeriod, REGIONAL_PAYROLL_START as firstMonth } from './payroll-api'
import { currentPayrollMonth } from './payroll-version-row'
import { changeRegionalRate, fetchRegionalRates, resetRegionalRates, syncMinimumWages, type RegionalRate } from './regional-payroll-api'


const syncErrors = {
  LIMIT: 'payroll.regional.syncLimit',
  AUTH: 'payroll.regional.syncAuth',
  DATA: 'payroll.regional.syncData',
  DATE: 'payroll.regional.syncDate',
  NETWORK: 'payroll.regional.syncNetwork',
  HTTP: 'payroll.regional.syncHttp',
} as const

export function RegionalPayrollPanel() {
  const t = useT()
  const format = useFormat()
  const companyId = useAuthSafe()?.user?.companyId
  const [period, setPeriod] = useState(() => {
    const next = nextMonthPeriod()
    return next < firstMonth ? firstMonth : next
  })
  const valid = period >= firstMonth
  const past = period < currentPayrollMonth()
  const queryClient = useQueryClient()
  const prefix = ['regional-payroll', companyId] as const
  const rates = useQuery({
    queryKey: [...prefix, period],
    queryFn: () => fetchRegionalRates(period),
    enabled: valid,
  })
  const locked = rates.data?.some(rate => rate.locked)
  const missingWages = rates.error instanceof ApiError && rates.error.code === 'PAYROLL_MINIMUM_WAGE_MISSING'
  const writable = valid && !past && !locked
  const sync = useMutation({
    mutationFn: syncMinimumWages,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: prefix })
      toast.success(t('payroll.regional.synced'))
    },
    onError: error => {
      if (!(error instanceof ApiError) || error.code !== 'APIBOX_LOOKUP_FAILED') {
        toast.error(dataErrorMessage(error, t))
        return
      }
      const reason = error.params.reason
      const key = typeof reason === 'string' && Object.hasOwn(syncErrors, reason)
        ? syncErrors[reason as keyof typeof syncErrors] : 'payroll.regional.syncFailed'
      toast.error(t(key))
    },
  })
  const [resetOpen, setResetOpen] = useState(false)
  const refreshPayroll = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: prefix }),
    ...['payroll', 'warehouse-payroll', 'dispatcher-payroll'].map(key =>
      queryClient.invalidateQueries({ queryKey: [key] })),
  ])
  const reset = useMutation({
    mutationFn: resetRegionalRates,
    onSuccess: async () => {
      await refreshPayroll()
      setResetOpen(false)
      toast.success(t('payroll.regional.restored'))
    },
    onError: error => toast.error(dataErrorMessage(error, t)),
  })
  const [editing, setEditing] = useState<RegionalRate | null>(null)
  const [deleting, setDeleting] = useState<RegionalRate | null>(null)
  const change = useMutation({
    mutationFn: changeRegionalRate,
    onSuccess: async (_, { region, monthly }) => {
      await refreshPayroll()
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
          onChange={setPeriod} disabled={change.isPending || reset.isPending}
          error={!valid ? t('payroll.regional.invalidMonth') : undefined}
        />
        <Button variant="secondary" loading={sync.isPending} disabled={change.isPending || reset.isPending}
          onClick={() => sync.mutate()}>{t('payroll.regional.sync')}</Button>
        {writable && rates.isSuccess && (
          <Button variant="secondary" disabled={change.isPending || sync.isPending || reset.isPending}
            onClick={() => setResetOpen(true)}>{t('payroll.regional.restore')}</Button>
        )}
      </div>
      {valid && !writable && !missingWages && (
        <p className="text-sm text-text-2">{t(locked ? 'payroll.regional.locked' : 'payroll.regional.readOnly')}</p>
      )}
      {rates.isLoading && <p role="status">{t('payroll.loading')}</p>}
      {valid && missingWages && (
        <p role="status" className="rounded-lg border border-border bg-bg p-4 text-sm text-text-2">
          {dataErrorMessage(rates.error, t)}
        </p>
      )}
      {valid && rates.isError && !missingWages && (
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
              <p className="mt-1 text-sm text-text-2">
                {t('payroll.regional.hourly')} · {format.currency(rate.minimumHourly)}
              </p>
              <p className="mt-1 text-sm font-semibold text-text-1">
                {t('payroll.regional.hourlyAmount')} · {format.currency(rate.hourly ?? rate.minimumHourly)}
              </p>
              <p className="mt-1 text-sm text-text-2">
                {rate.decree} · {rate.minimumEffectiveFrom?.split('-').reverse().join('/')}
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
      {resetOpen && (
        <ConfirmDialog
          open danger pending={reset.isPending}
          title={t('payroll.regional.restoreTitle', { month: formatMonthText(period) })}
          description={t('payroll.regional.restoreHint')}
          cancelLabel={t('payroll.cancel')} confirmLabel={t('payroll.regional.confirmRestore')}
          onOpenChange={open => { if (!open && !reset.isPending) setResetOpen(false) }}
          onConfirm={() => reset.mutate(period)}
        />
      )}
      {editing && (
        <RateEditor
          rate={editing} period={period} pending={change.isPending}
          onCancel={() => setEditing(null)}
          onSave={values => change.mutate({ region: editing.region, period, ...values })}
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
            <p className="text-sm text-text-2">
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
