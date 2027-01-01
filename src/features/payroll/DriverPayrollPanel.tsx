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
import { firstRateMonth, type PayrollRate } from './payroll-api'
import { payrollRateFormSchema, type PayrollRateFormInput, type PayrollRateFormValues } from './payroll-rate-form'
import { PayrollConfirmDialogs, type PayrollConfirm } from './PayrollConfirmDialogs'
import { PayrollRateSettings } from './PayrollRateSettings'
import { PayrollResults } from './PayrollResults'
import { isFuturePayrollMonth } from './payroll-version-row'
import { PayrollRateSection } from './PayrollRateSection'
import { rateForMonth } from './rate-for-month'
import {
  useCalculatePayrollPeriodMutation,
  useCreatePayrollRateMutation,
  useDeleteDraftPayrollPeriodMutation,
  useLockPayrollPeriodMutation,
  useUnlockPayrollPeriodMutation,
  usePayrollDriverStatementQuery,
  usePayrollPeriodQuery,
  usePayrollRatesQuery,
} from './usePayrollQueries'

function currentMonth(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Giá trị form của một phiên bản mức lương — khi chọn bản đã lưu và ngay sau khi lưu. */
function rateFormValues(effectiveFrom: string, rate: Omit<PayrollRateFormValues, 'effectiveFrom'>): PayrollRateFormInput {
  return {
    effectiveFrom: effectiveFrom.slice(0, 7),
    rateVndPerKg: String(rate.rateVndPerKg),
    commissionPercent: String(rate.commissionPercent),
    handlingFeeVndPerKg: String(rate.handlingFeeVndPerKg),
    handlingDriverPercent: String(rate.handlingDriverPercent),
    kpiTargetKg: rate.kpiTargetKg == null ? '' : String(rate.kpiTargetKg),
    kpiBonusVnd: rate.kpiTargetKg == null ? '' : String(rate.kpiBonusVnd),
  }
}

/** Tab Tài xế của Bảng lương: chọn kỳ và kết quả trên cùng, mức lương đang áp dụng gói trong một dòng. */
export function DriverPayrollPanel() {
  const t = useT()
  const format = useFormat()
  const [period, setPeriod] = useState(currentMonth)
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null)
  const [rateOpen, setRateOpen] = useState(false)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [confirm, setConfirm] = useState<PayrollConfirm | null>(null)
  const rates = usePayrollRatesQuery()
  const payroll = usePayrollPeriodQuery(period)
  const board = payroll.data
  const isFuturePeriod = isFuturePayrollMonth(period)
  const statement = usePayrollDriverStatementQuery(period, selectedDriverId)
  const createRate = useCreatePayrollRateMutation()
  const calculate = useCalculatePayrollPeriodMutation()
  const lock = useLockPayrollPeriodMutation()
  const unlock = useUnlockPayrollPeriodMutation()
  const deleteDraft = useDeleteDraftPayrollPeriodMutation()
  const versionActionPending = calculate.isPending || lock.isPending || unlock.isPending
  const hasRates = (rates.data?.length ?? 0) > 0
  const minMonth = firstRateMonth(hasRates, currentMonth())
  const rateForm = useForm<PayrollRateFormInput, unknown, PayrollRateFormValues>({
    resolver: zodResolver(payrollRateFormSchema),
    defaultValues: { effectiveFrom: minMonth, rateVndPerKg: '', commissionPercent: '', handlingFeeVndPerKg: '', handlingDriverPercent: '', kpiTargetKg: '', kpiBonusVnd: '' },
  })
  const { setValue, formState: { isDirty, defaultValues } } = rateForm
  const editingVersion = Boolean(defaultValues?.rateVndPerKg)

  const currentFormMonth = useWatch({ control: rateForm.control, name: 'effectiveFrom' })
  const isExistingMonth = rates.data?.some((r) => r.effectiveFrom.startsWith(currentFormMonth))
  const minMonthForInput = isExistingMonth ? currentFormMonth : minMonth
  const rateForPeriod = rateForMonth(rates.data ?? [], board?.period ?? period)
  const rateTerms = rateForPeriod ? [
    t('payroll.rate.termPerKg', { amount: format.currency(rateForPeriod.rateVndPerKg) }),
    t('payroll.rate.termCommission', { percent: format.decimal(rateForPeriod.commissionPercent) }),
    t('payroll.rate.termHandling', { amount: format.currency(rateForPeriod.handlingFeeVndPerKg), percent: format.decimal(rateForPeriod.handlingDriverPercent) }),
    ...(rateForPeriod.kpiTargetKg != null ? [t('payroll.rate.termKpi', { weight: format.weight(rateForPeriod.kpiTargetKg), amount: format.currency(rateForPeriod.kpiBonusVnd ?? 0) })] : []),
  ] : []
  const hasKpi = rateForPeriod?.kpiTargetKg != null || board?.drivers.some((driver) => driver.kpiAchieved) === true

  useEffect(() => {
    if (!isDirty && !editingVersion) setValue('effectiveFrom', minMonth)
  }, [editingVersion, isDirty, minMonth, setValue])

  /** Mở hộp: form chưa sửa gì thì điền sẵn mức áp dụng cho tháng sắp lập; chữ đang gõ dở được giữ. */
  function handleRateOpenChange(open: boolean) {
    if (open) {
      createRate.reset()
      const current = rateForMonth(rates.data ?? [], minMonth)
      if (!isDirty && current) rateForm.reset(rateFormValues(minMonth, current))
    }
    setRateOpen(open)
  }

  function handleSelectRate(rate: PayrollRate) {
    rateForm.reset(rateFormValues(rate.effectiveFrom, rate))
  }

  function saveRate(values: PayrollRateFormValues) {
    createRate.mutate(
      { ...values, effectiveFrom: `${values.effectiveFrom}-01` },
      {
        onSuccess: () => {
          toast.success(t('payroll.rateSaved'))
          setRateOpen(false)
          rateForm.reset(rateFormValues(values.effectiveFrom, values))
        },
      },
    )
  }

  function showPeriod(next: string) {
    setPeriod(next)
    setSelectedDriverId(null)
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
          title={t('payroll.rate.title')}
          from={rateForPeriod?.effectiveFrom ?? null}
          terms={rateTerms}
          hasRates={hasRates}
          loading={rates.isPending}
          loadError={rates.isError ? dataErrorMessage(rates.error, t) : null}
          open={rateOpen}
          pending={createRate.isPending}
          onOpenChange={handleRateOpenChange}
        >
          <PayrollRateSettings
            form={rateForm}
            onSubmit={rateForm.handleSubmit(saveRate)}
            pending={createRate.isPending}
            error={createRate.error ? dataErrorMessage(createRate.error, t) : null}
            rates={rates.data ?? []}
            loading={rates.isPending}
            loadError={rates.isError ? dataErrorMessage(rates.error, t) : null}
            minMonth={minMonthForInput}
            onSelectRate={handleSelectRate}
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
          <PayrollResults
            period={board}
            hasKpi={hasKpi}
            statement={statement.data}
            statementLoading={statement.isPending && selectedDriverId !== null}
            statementError={statement.error ? dataErrorMessage(statement.error, t) : null}
            selectedDriverId={selectedDriverId}
            onSelectDriver={setSelectedDriverId}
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
            setSelectedDriverId(null)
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
