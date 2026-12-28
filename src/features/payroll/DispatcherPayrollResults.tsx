import { Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { useFormat, useT } from '@/lib/i18n'

import { BaseSalaryAdjustment } from './BaseSalaryAdjustment'
import type { DispatcherPayrollPeriod, DispatcherPayrollStatement } from './dispatcher-payroll-api'
import { DispatcherPayrollRow } from './DispatcherPayrollRow'
import { DispatcherPenaltyDialog } from './DispatcherPenaltyDialog'
import { Metric } from './payroll-cells'
import { PAYROLL_TABLE_PAGE_SIZE, PayrollDialogPager, usePagedPayrollItems } from './payroll-dialog-pager'
import { PayrollVersionStatusBadge } from './payroll-version-row'
import { useSetDispatcherBaseSalaryMutation } from './useDispatcherPayrollQueries'

type DispatcherPayrollResultsProps = {
  period: DispatcherPayrollPeriod
  kpiBonus: number
  statement: DispatcherPayrollStatement | undefined
  statementLoading: boolean
  statementError: string | null
  selectedDispatcherId: string | null
  onSelectDispatcher: (dispatcherId: string | null) => void
}

export function DispatcherPayrollResults({
  period,
  kpiBonus,
  statement,
  statementLoading,
  statementError,
  selectedDispatcherId,
  onSelectDispatcher,
}: DispatcherPayrollResultsProps) {
  const t = useT()
  const format = useFormat()
  const total = period.dispatchers.reduce((sum, dispatcher) => sum + dispatcher.totalSalaryVnd, 0)
  const locked = period.status === 'LOCKED'
  const page = usePagedPayrollItems(period.dispatchers, PAYROLL_TABLE_PAGE_SIZE)
  const [penaltyDispatcherId, setPenaltyDispatcherId] = useState<number | null>(null)
  const penaltyDispatcher = locked ? undefined : period.dispatchers.find((dispatcher) => dispatcher.dispatcherId === penaltyDispatcherId)

  useEffect(() => {
    if (selectedDispatcherId === null) return
    const index = period.dispatchers.findIndex((dispatcher) => String(dispatcher.dispatcherId) === selectedDispatcherId)
    if (index < 0) return
    const nextPage = Math.floor(index / PAYROLL_TABLE_PAGE_SIZE)
    if (nextPage !== page.pageIndex) page.setPageIndex(nextPage)
  }, [selectedDispatcherId, period.dispatchers])

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card>
        <CardHeader className="justify-between">
          <CardTitle as="h2" id="dispatcher-payroll-period-title">{t('payroll.results.title', { period: format.monthYear(period.period) })}</CardTitle>
          <PayrollVersionStatusBadge status={period.status} />
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Metric label={t('payroll.results.total')} value={format.currency(total)} />
            <Metric label={t('payroll.dispatcher.dispatchers')} value={format.integer(period.dispatchers.length)} />
          </div>
          {period.dispatchers.length === 0 ? <p className="text-small text-ink-2">{t('payroll.dispatcher.noDispatchers')}</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left text-small">
                <thead><tr className="border-b border-line-strong text-ink-2">
                  <th className="px-3 py-2">{t('payroll.dispatcher.person')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.rate.baseShort')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.dispatcher.overtimeDays')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.dispatcher.overtimeAmount')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.dispatcher.kpi')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.results.penalty')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.results.total')}</th>
                </tr></thead>
                <tbody>
                  {page.items.map((dispatcher) => (
                    <DispatcherPayrollRow
                      key={dispatcher.dispatcherId}
                      period={period.period}
                      dispatcher={dispatcher}
                      kpiBonus={kpiBonus}
                      locked={locked}
                      selected={selectedDispatcherId === String(dispatcher.dispatcherId)}
                      onSelect={() => onSelectDispatcher(selectedDispatcherId === String(dispatcher.dispatcherId) ? null : String(dispatcher.dispatcherId))}
                      onEditPenalty={() => setPenaltyDispatcherId(dispatcher.dispatcherId)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {period.dispatchers.length === 0 ? null : (
            <PayrollDialogPager
              pageIndex={page.pageIndex}
              pageCount={page.pageCount}
              pageSize={page.pageSize}
              total={page.total}
              label={t('payroll.dispatcher.tablePagination')}
              onPageChange={page.setPageIndex}
              className="px-0"
            />
          )}
        </CardBody>
      </Card>

      {penaltyDispatcher ? (
        <DispatcherPenaltyDialog period={period.period} dispatcher={penaltyDispatcher} onClose={() => setPenaltyDispatcherId(null)} />
      ) : null}

      <Dialog open={selectedDispatcherId !== null} onOpenChange={(open) => { if (!open) onSelectDispatcher(null) }}>
        {selectedDispatcherId === null ? null : (
          <DialogContent className="w-[min(44rem,calc(100vw-3rem))] max-h-[min(90dvh,52rem)]">
            {statementLoading ? (
              <div role="status" aria-label={t('payroll.loading')} className="flex justify-center px-7 py-16"><Spinner /></div>
            ) : statementError ? (
              <>
                <DialogHeader icon={Wallet} title={t('payroll.statement.title', { name: t('payroll.dispatcher.person') })} />
                <p role="alert" className="px-7 py-5 text-small text-danger">{statementError}</p>
              </>
            ) : statement?.calculated ? (
              <>
                <DialogHeader icon={Wallet} title={t('payroll.statement.title', { name: statement.dispatcherName })} />
                <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-7 py-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Metric label={t('payroll.statement.baseSalary')} value={format.currency(statement.baseSalaryVnd)} />
                    <Metric label={t('payroll.dispatcher.overtimeHour')} value={t('payroll.dispatcher.overtimeHourValue', { amount: format.currency(statement.overtimeVndPerHour) })} />
                    <Metric label={t('payroll.dispatcher.overtimeHoursPerDay')} value={`${statement.overtimeHoursPerDay} ${t('payroll.dispatcher.hoursUnit')}`} />
                    <Metric label={t('payroll.dispatcher.overtimeDays')} value={format.integer(statement.overtimeDays)} />
                    <Metric label={t('payroll.dispatcher.overtimeAmount')} value={format.currency(statement.overtimeAmountVnd)} />
                    <Metric label={t('payroll.dispatcher.kpi')} value={statement.kpiAmountVnd > 0 ? t('payroll.dispatcher.kpiAchieved') : t('payroll.dispatcher.kpiMissed')} />
                    <Metric label={t('payroll.dispatcher.kpiBonus')} value={format.currency(statement.kpiAmountVnd)} />
                    {(statement.penaltyVnd ?? 0) > 0 ? (
                      <Metric label={t('payroll.statement.penalty')} value={`−${format.currency(statement.penaltyVnd ?? 0)}`} />
                    ) : null}
                    <Metric label={t('payroll.statement.totalSalary')} value={format.currency(statement.totalSalaryVnd)} />
                  </div>
                  {(statement.penaltyVnd ?? 0) > 0 && statement.penaltyNote ? (
                    <p className="m-0 text-small text-ink-2">{t('payroll.statement.penaltyNote', { note: statement.penaltyNote })}</p>
                  ) : null}
                  <p className="text-small text-ink-2">
                    {t('payroll.dispatcher.overtimeFormula', {
                      rate: format.currency(statement.overtimeVndPerHour),
                      hours: String(statement.overtimeHoursPerDay),
                      days: format.integer(statement.overtimeDays),
                    })}
                  </p>
                  <DispatcherBaseSalary key={statement.dispatcherId} statement={statement} />
                </div>
              </>
            ) : (
              <div role="status" aria-label={t('payroll.loading')} className="flex justify-center px-7 py-16"><Spinner /></div>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">{t('payroll.close')}</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}

/** Lương cứng riêng — lần ghi sống cùng hộp thoại nên mở người khác là sạch lỗi cũ. */
function DispatcherBaseSalary({ statement }: { statement: { dispatcherId: number; period: string; baseSalaryVnd: number } }) {
  const t = useT()
  const setBaseSalary = useSetDispatcherBaseSalaryMutation()
  return (
    <BaseSalaryAdjustment
      period={statement.period}
      currentBaseSalary={statement.baseSalaryVnd}
      help={t('payroll.dispatcher.baseSalaryOverrideHelp')}
      savedMessage={t('payroll.dispatcher.baseSalarySaved')}
      mutation={setBaseSalary}
      onSave={(change, options) => setBaseSalary.mutate({ dispatcherId: statement.dispatcherId, ...change }, options)}
    />
  )
}
