import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/Button'
import { MonthInput } from '@/components/ui/TemporalInput'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'

import { CalculatePayrollButton } from './CalculatePayrollButton'
import { DispatcherPayrollRateSettings } from './DispatcherPayrollRateSettings'
import { DispatcherPayrollResults } from './DispatcherPayrollResults'
import { firstRateMonth } from './payroll-api'
import { kpiBonusForPeriod } from './dispatcher-payroll-api'
import {
  dispatcherPayrollRateFormSchema,
  dispatcherRateFormValues,
  type DispatcherPayrollRateFormInput,
  type DispatcherPayrollRateFormValues,
} from './dispatcher-payroll-rate-form'
import { PayrollConfirmDialogs, type PayrollConfirm } from './PayrollConfirmDialogs'
import { isFuturePayrollMonth } from './payroll-version-row'
import { PayrollRateSection } from './PayrollRateSection'
import { rateForMonth } from './rate-for-month'
import {
  useCalculateDispatcherPayrollPeriodMutation,
  useCreateDispatcherPayrollRateMutation,
  useDeleteDraftDispatcherPayrollPeriodMutation,
  useDispatcherPayrollPeriodQuery,
  useDispatcherPayrollRatesQuery,
  useDispatcherPayrollStatementQuery,
  useLockDispatcherPayrollPeriodMutation,
  useUnlockDispatcherPayrollPeriodMutation,
} from './useDispatcherPayrollQueries'

function currentMonth(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Tab Điều phối của Bảng lương — bố cục và luồng như tab Tài xế. */
export function DispatcherPayrollPanel() {
  const t = useT()
  const format = useFormat()
  const [period, setPeriod] = useState(currentMonth)
  const [selectedDispatcherId, setSelectedDispatcherId] = useState<string | null>(null)
  const [rateOpen, setRateOpen] = useState(false)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [confirm, setConfirm] = useState<PayrollConfirm | null>(null)
  const rates = useDispatcherPayrollRatesQuery()
  const payroll = useDispatcherPayrollPeriodQuery(period)
  const board = payroll.data
  const isFuturePeriod = isFuturePayrollMonth(period)
  const statement = useDispatcherPayrollStatementQuery(period, selectedDispatcherId)
  const createRate = useCreateDispatcherPayrollRateMutation()
  const calculate = useCalculateDispatcherPayrollPeriodMutation()
  const lock = useLockDispatcherPayrollPeriodMutation()
  const unlock = useUnlockDispatcherPayrollPeriodMutation()
  const deleteDraft = useDeleteDraftDispatcherPayrollPeriodMutation()
  const versionActionPending = calculate.isPending || lock.isPending || unlock.isPending
  const hasRates = (rates.data?.length ?? 0) > 0
  const minMonth = firstRateMonth(hasRates, currentMonth())
  const rateForm = useForm<DispatcherPayrollRateFormInput, unknown, DispatcherPayrollRateFormValues>({
    resolver: zodResolver(dispatcherPayrollRateFormSchema),
    defaultValues: { effectiveFrom: minMonth, overtimeHoursPerDay: '', overtimeDaysPerMonth: '', kpiAmountVnd: '' },
  })
  const { setValue, formState: { isDirty, defaultValues } } = rateForm
  const editingVersion = Boolean(defaultValues?.overtimeHoursPerDay)

  const currentFormMonth = useWatch({ control: rateForm.control, name: 'effectiveFrom' })
  const isExistingMonth = rates.data?.some((rate) => rate.effectiveFrom.startsWith(currentFormMonth))
  const minMonthForInput = isExistingMonth ? currentFormMonth : minMonth
  const rateForPeriod = rateForMonth(rates.data ?? [], board?.period ?? period)
  const rateTerms = rateForPeriod ? [
    t('payroll.rate.termOvertime', { hours: format.decimal(rateForPeriod.overtimeHoursPerDay), days: format.decimal(rateForPeriod.overtimeDaysPerMonth) }),
    ...(rateForPeriod.kpiAmountVnd ? [t('payroll.rate.termKpiBonus', { amount: format.currency(rateForPeriod.kpiAmountVnd) })] : []),
  ] : []

  useEffect(() => {
    if (!isDirty && !editingVersion) setValue('effectiveFrom', minMonth)
  }, [editingVersion, isDirty, minMonth, setValue])

  /** Mở hộp: form chưa sửa gì thì điền sẵn mức áp dụng cho tháng sắp lập; chữ đang gõ dở được giữ. */
  function handleRateOpenChange(open: boolean) {
    if (open) {
      createRate.reset()
      const current = rateForMonth(rates.data ?? [], minMonth)
      if (!isDirty && current) rateForm.reset(dispatcherRateFormValues(minMonth, current))
    }
    setRateOpen(open)
  }

  function saveRate(values: DispatcherPayrollRateFormValues) {
    createRate.mutate(
      { ...values, effectiveFrom: `${values.effectiveFrom}-01` },
      {
        onSuccess: () => {
          toast.success(t('payroll.rateSaved'))
          setRateOpen(false)
          rateForm.reset(dispatcherRateFormValues(values.effectiveFrom, values))
        },
      },
    )
  }

  function showPeriod(next: string) {
    setPeriod(next)
    setSelectedDispatcherId(null)
  }

  return (
    <>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-56">
            <MonthInput
              label={t('payroll.periodLabel')}
              value={period}
              onChange={showPeriod}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <CalculatePayrollButton
              period={period}
              rates={rates.data}
              calculated={Boolean(payroll.data)}
              pending={calculate.isPending}
              disabled={payroll.data?.status === 'LOCKED' || createRate.isPending || lock.isPending || deleteDraft.isPending}
              onCalculate={() => calculate.mutate(period, { onSuccess: () => toast.success(t('payroll.calculated')) })}
            />
            {payroll.data?.status === 'DRAFT' ? (
              <>
                <Button
                  variant="danger"
                  loading={deleteDraft.isPending}
                  disabled={calculate.isPending || lock.isPending || deleteDraft.isPending}
                  onClick={() => setConfirm({ kind: 'delete', period })}>
                  {t('payroll.deleteDraft')}
                </Button>
                <Button
                  variant="primary"
                  loading={lock.isPending}
                  disabled={isFuturePeriod || calculate.isPending || lock.isPending || deleteDraft.isPending}
                  onClick={() => setConfirm({ kind: 'lock', period })}>
                  {t('payroll.lockPeriod')}
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <PayrollRateSection
          title={t('payroll.dispatcher.rateTitle')}
          from={rateForPeriod?.effectiveFrom ?? null}
          terms={rateTerms}
          hasRates={hasRates}
          loading={rates.isPending}
          loadError={rates.isError ? dataErrorMessage(rates.error, t) : null}
          open={rateOpen}
          pending={createRate.isPending}
          onOpenChange={handleRateOpenChange}
        >
          <DispatcherPayrollRateSettings
            form={rateForm}
            onSubmit={rateForm.handleSubmit(saveRate)}
            pending={createRate.isPending}
            error={createRate.error ? dataErrorMessage(createRate.error, t) : null}
            rates={rates.data ?? []}
            loading={rates.isPending}
            loadError={rates.isError ? dataErrorMessage(rates.error, t) : null}
            minMonth={minMonthForInput}
            onSelectRate={(rate) => rateForm.reset(dispatcherRateFormValues(rate.effectiveFrom, rate))}
            versionsOpen={versionsOpen}
            onVersionsOpenChange={setVersionsOpen}
            onLockVersion={(version) => setConfirm({ kind: 'lockVersion', period: version })}
            onUnlockVersion={(version) => setConfirm({ kind: 'unlockVersion', period: version })}
            versionActionPending={versionActionPending}
          />
        </PayrollRateSection>

        {payroll.data?.status === 'DRAFT' && isFuturePeriod ? (
          <p role="note" className="text-small text-ink-2">{t('payroll.futurePeriodLockDescription')}</p>
        ) : null}

        {calculate.error || lock.error || unlock.error || deleteDraft.error ? (
          <p role="alert" className="text-small text-danger">{dataErrorMessage(calculate.error ?? lock.error ?? unlock.error ?? deleteDraft.error, t)}</p>
        ) : null}
        {rates.isPending || payroll.isPending ? (
          <div role="status" aria-label={t('payroll.loading')} className="flex justify-center py-16"><Spinner /></div>
        ) : payroll.isError ? (
          <EmptyState
            mascot="error"
            title={t('payroll.loadErrorTitle')}
            description={dataErrorMessage(payroll.error, t)}
            action={<Button variant="secondary" onClick={() => void payroll.refetch()}>{t('payroll.retry')}</Button>}
          />
        ) : board ? (
          <DispatcherPayrollResults
            period={board}
            kpiBonus={kpiBonusForPeriod(board.period, rates.data ?? [], board.kpiAmountVnd)}
            statement={statement.data}
            statementLoading={statement.isPending && selectedDispatcherId !== null}
            statementError={statement.error ? dataErrorMessage(statement.error, t) : null}
            selectedDispatcherId={selectedDispatcherId}
            onSelectDispatcher={setSelectedDispatcherId}
          />
        ) : (
          <EmptyState mascot="empty" title={t('payroll.unlockedPeriodTitle')} description={t('payroll.unlockedPeriodDescription')} />
        )}
      </div>

      <PayrollConfirmDialogs
        confirm={confirm}
        rates={rates.data ?? []}
        onClose={() => setConfirm(null)}
        onDone={(done) => {
          if (done.kind === 'delete') {
            setSelectedDispatcherId(null)
            createRate.reset()
          } else if (done.kind !== 'lock') {
            showPeriod(done.period)
            setVersionsOpen(false)
            setRateOpen(false)
          }
        }}
        mutations={{ calculate, lock, unlock, deleteDraft }}
      />
    </>
  )
}
