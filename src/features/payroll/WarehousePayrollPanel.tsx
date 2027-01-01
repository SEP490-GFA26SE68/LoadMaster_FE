import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/Button'
import { MonthInput } from '@/components/ui/TemporalInput'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'

import { firstRateMonth } from './payroll-api'
import { CalculatePayrollButton } from './CalculatePayrollButton'
import { PayrollConfirmDialogs, type PayrollConfirm } from './PayrollConfirmDialogs'
import { isFuturePayrollMonth } from './payroll-version-row'
import { PayrollRateSection } from './PayrollRateSection'
import { rateForMonth } from './rate-for-month'
import {
  EMPTY_WAREHOUSE_RATE_FORM,
  warehousePayrollRateFormSchema,
  warehouseRateFormValues,
  type WarehousePayrollRateFormInput,
  type WarehousePayrollRateFormValues,
} from './warehouse-payroll-rate-form'
import { WarehousePayrollRateSettings } from './WarehousePayrollRateSettings'
import { WarehousePayrollResults } from './WarehousePayrollResults'
import {
  useCalculateWarehousePayrollPeriodMutation,
  useCreateWarehousePayrollRateMutation,
  useDeleteDraftWarehousePayrollPeriodMutation,
  useLockWarehousePayrollPeriodMutation,
  useUnlockWarehousePayrollPeriodMutation,
  useWarehousePayrollPeriodQuery,
  useWarehousePayrollRatesQuery,
  useWarehousePayrollStatementQuery,
} from './useWarehousePayrollQueries'

function currentMonth(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/**
 * Tab "Kho" của `/bang-luong`: mức lương nhân viên kho (tiền mỗi kg đã xếp, KPI tuỳ chọn), tính / chốt / mở chốt / xoá bản
 * nháp theo tháng, bảng một dòng mỗi nhân viên và phiếu lương từng người kèm các chuyến đã xếp. Bố cục và luồng như tab Tài xế.
 */
export function WarehousePayrollPanel() {
  const t = useT()
  const format = useFormat()
  const [period, setPeriod] = useState(currentMonth)
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null)
  const [rateOpen, setRateOpen] = useState(false)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [confirm, setConfirm] = useState<PayrollConfirm | null>(null)
  const rates = useWarehousePayrollRatesQuery()
  const payroll = useWarehousePayrollPeriodQuery(period)
  const board = payroll.data
  const isFuturePeriod = isFuturePayrollMonth(period)
  const statement = useWarehousePayrollStatementQuery(period, selectedWorkerId)
  const createRate = useCreateWarehousePayrollRateMutation()
  const calculate = useCalculateWarehousePayrollPeriodMutation()
  const lock = useLockWarehousePayrollPeriodMutation()
  const unlock = useUnlockWarehousePayrollPeriodMutation()
  const deleteDraft = useDeleteDraftWarehousePayrollPeriodMutation()
  const busy = calculate.isPending || lock.isPending || deleteDraft.isPending
  const hasRates = (rates.data?.length ?? 0) > 0
  const minMonth = firstRateMonth(hasRates, currentMonth())
  const rateForm = useForm<WarehousePayrollRateFormInput, unknown, WarehousePayrollRateFormValues>({
    resolver: zodResolver(warehousePayrollRateFormSchema),
    defaultValues: { effectiveFrom: minMonth, ...EMPTY_WAREHOUSE_RATE_FORM },
  })
  const { setValue, formState: { isDirty, defaultValues } } = rateForm
  const editingVersion = Boolean(defaultValues?.rateVndPerKg)
  const formMonth = useWatch({ control: rateForm.control, name: 'effectiveFrom' })
  const isExistingMonth = rates.data?.some((rate) => rate.effectiveFrom.startsWith(formMonth))
  const rateForPeriod = rateForMonth(rates.data ?? [], board?.period ?? period)
  const rateTerms = rateForPeriod ? [
    t('payroll.rate.termLoadedPerKg', { amount: format.currency(rateForPeriod.rateVndPerKg) }),
    ...(rateForPeriod.kpiTargetKg != null ? [t('payroll.rate.termKpi', { weight: format.weight(rateForPeriod.kpiTargetKg), amount: format.currency(rateForPeriod.kpiBonusVnd ?? 0) })] : []),
  ] : []
  const hasKpi = rateForPeriod?.kpiTargetKg != null || board?.workers.some((worker) => worker.kpiAchieved) === true

  useEffect(() => {
    if (!isDirty && !editingVersion) setValue('effectiveFrom', minMonth)
  }, [editingVersion, isDirty, minMonth, setValue])

  /** Mở hộp: form chưa sửa gì thì điền sẵn mức áp dụng cho tháng sắp lập; chữ đang gõ dở được giữ. */
  function handleRateOpenChange(open: boolean) {
    if (open) {
      createRate.reset()
      const current = rateForMonth(rates.data ?? [], minMonth)
      if (!isDirty && current) rateForm.reset(warehouseRateFormValues(minMonth, current))
    }
    setRateOpen(open)
  }

  function saveRate(values: WarehousePayrollRateFormValues) {
    createRate.mutate(
      { ...values, effectiveFrom: `${values.effectiveFrom}-01` },
      {
        onSuccess: () => {
          toast.success(t('payroll.rateSaved'))
          setRateOpen(false)
          rateForm.reset(warehouseRateFormValues(values.effectiveFrom, values))
        },
      },
    )
  }

  function showPeriod(next: string) {
    setPeriod(next)
    setSelectedWorkerId(null)
  }

  return (
    <>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-56">
            <MonthInput label={t('payroll.periodLabel')} value={period} onChange={(value) => showPeriod(value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <CalculatePayrollButton
              period={period}
              rates={rates.data}
              calculated={Boolean(payroll.data)}
              pending={calculate.isPending}
              disabled={payroll.data?.status === 'LOCKED' || busy || createRate.isPending}
              onCalculate={() => calculate.mutate(period, { onSuccess: () => toast.success(t('payroll.calculated')) })}
            />
            {payroll.data?.status === 'DRAFT' ? (
              <>
                <Button variant="danger" loading={deleteDraft.isPending} disabled={busy} onClick={() => setConfirm({ kind: 'delete', period })}>
                  {t('payroll.deleteDraft')}
                </Button>
                <Button variant="primary" loading={lock.isPending} disabled={busy || isFuturePeriod} onClick={() => setConfirm({ kind: 'lock', period })}>
                  {t('payroll.lockPeriod')}
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <PayrollRateSection
          title={t('payroll.warehouse.rateTitle')}
          from={rateForPeriod?.effectiveFrom ?? null}
          terms={rateTerms}
          hasRates={hasRates}
          loading={rates.isPending}
          loadError={rates.isError ? dataErrorMessage(rates.error, t) : null}
          open={rateOpen}
          pending={createRate.isPending}
          onOpenChange={handleRateOpenChange}
        >
          <WarehousePayrollRateSettings
            form={rateForm}
            onSubmit={rateForm.handleSubmit(saveRate)}
            pending={createRate.isPending}
            error={createRate.error ? dataErrorMessage(createRate.error, t) : null}
            rates={rates.data ?? []}
            loading={rates.isPending}
            loadError={rates.isError ? dataErrorMessage(rates.error, t) : null}
            minMonth={isExistingMonth ? formMonth : minMonth}
            onSelectRate={(rate) => rateForm.reset(warehouseRateFormValues(rate.effectiveFrom, rate))}
            versionsOpen={versionsOpen}
            onVersionsOpenChange={setVersionsOpen}
            onLockVersion={(version) => setConfirm({ kind: 'lockVersion', period: version })}
            onUnlockVersion={(version) => setConfirm({ kind: 'unlockVersion', period: version })}
            versionActionPending={calculate.isPending || lock.isPending || unlock.isPending}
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
          <WarehousePayrollResults
            period={board}
            hasKpi={hasKpi}
            statement={statement.data}
            statementLoading={statement.isPending && selectedWorkerId !== null}
            statementError={statement.error ? dataErrorMessage(statement.error, t) : null}
            selectedWorkerId={selectedWorkerId}
            onSelectWorker={setSelectedWorkerId}
          />
        ) : hasRates ? (
          <EmptyState mascot="empty" title={t('payroll.unlockedPeriodTitle')} description={t('payroll.unlockedPeriodDescription')} />
        ) : (
          <EmptyState mascot="empty" title={t('payroll.noPeriodTitle')} description={t('payroll.warehouse.noPeriodDescription')} />
        )}
      </div>

      <PayrollConfirmDialogs
        confirm={confirm}
        rates={rates.data ?? []}
        onClose={() => setConfirm(null)}
        onDone={(done) => {
          if (done.kind === 'delete') {
            setSelectedWorkerId(null)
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
