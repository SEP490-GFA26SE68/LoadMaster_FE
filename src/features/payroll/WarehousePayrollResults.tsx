import { Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { useFormat, useT } from '@/lib/i18n'

import { BaseSalaryAdjustment } from './BaseSalaryAdjustment'
import { Metric, PenaltyCell } from './payroll-cells'
import { PAYROLL_TABLE_PAGE_SIZE, PayrollDialogPager, usePagedPayrollItems } from './payroll-dialog-pager'
import { PayrollVersionStatusBadge } from './payroll-version-row'
import type { WarehousePayrollPeriod, WarehousePayrollStatement, WarehousePayrollSummary } from './warehouse-payroll-api'
import { WarehousePenaltyDialog } from './WarehousePenaltyDialog'
import { WarehousePayrollStatementDetails } from './WarehousePayrollStatementDetails'
import { useSetWarehouseBaseSalaryMutation } from './useWarehousePayrollQueries'

type WarehousePayrollResultsProps = {
  period: WarehousePayrollPeriod
  hasKpi: boolean
  statement: WarehousePayrollStatement | undefined
  statementLoading: boolean
  statementError: string | null
  selectedWorkerId: string | null
  onSelectWorker: (workerId: string | null) => void
}

/** Bảng lương kho của một tháng (một dòng mỗi nhân viên) và hộp chi tiết của người đang chọn — như bảng lương điều phối. */
export function WarehousePayrollResults({
  period, hasKpi, statement, statementLoading, statementError, selectedWorkerId, onSelectWorker,
}: WarehousePayrollResultsProps) {
  const t = useT()
  const format = useFormat()
  const total = period.workers.reduce((sum, worker) => sum + worker.totalSalaryVnd, 0)
  const locked = period.status === 'LOCKED'
  const page = usePagedPayrollItems(period.workers, PAYROLL_TABLE_PAGE_SIZE)
  const [penaltyWorkerId, setPenaltyWorkerId] = useState<string | null>(null)
  const penaltyWorker = locked ? undefined : period.workers.find((worker) => worker.workerId === penaltyWorkerId)

  useEffect(() => {
    if (selectedWorkerId === null) return
    const index = period.workers.findIndex((worker) => worker.workerId === selectedWorkerId)
    if (index < 0) return
    const nextPage = Math.floor(index / PAYROLL_TABLE_PAGE_SIZE)
    if (nextPage !== page.pageIndex) page.setPageIndex(nextPage)
  }, [selectedWorkerId, period.workers])

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card>
        <CardHeader className="justify-between">
          <CardTitle as="h2" id="warehouse-payroll-period-title">{t('payroll.results.title', { period: format.monthYear(period.period) })}</CardTitle>
          <PayrollVersionStatusBadge status={period.status} />
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Metric label={t('payroll.results.total')} value={format.currency(total)} />
            <Metric label={t('payroll.warehouse.workers')} value={format.integer(period.workers.length)} />
          </div>
          {period.workers.length === 0 ? <p className="text-small text-ink-2">{t('payroll.warehouse.noWorkers')}</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left text-small">
                <thead><tr className="border-b border-line-strong text-ink-2">
                  <th className="px-3 py-2">{t('payroll.warehouse.person')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.rate.baseShort')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.warehouse.loadedPackages')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.warehouse.loadedKg')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.warehouse.loadedAmount')}</th>
                  {hasKpi ? <th className="px-3 py-2 text-right">{t('payroll.results.kpiBonus')}</th> : null}
                  <th className="px-3 py-2 text-right">{t('payroll.results.penalty')}</th>
                  <th className="px-3 py-2 text-right">{t('payroll.results.total')}</th>
                </tr></thead>
                <tbody>
                  {page.items.map((worker) => (
                    <WarehousePayrollRow
                      key={worker.workerId}
                      worker={worker}
                      hasKpi={hasKpi}
                      locked={locked}
                      selected={selectedWorkerId === worker.workerId}
                      onSelect={() => onSelectWorker(selectedWorkerId === worker.workerId ? null : worker.workerId)}
                      onEditPenalty={() => setPenaltyWorkerId(worker.workerId)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {period.workers.length === 0 ? null : (
            <PayrollDialogPager
              pageIndex={page.pageIndex}
              pageCount={page.pageCount}
              pageSize={page.pageSize}
              total={page.total}
              label={t('payroll.warehouse.tablePagination')}
              onPageChange={page.setPageIndex}
              className="px-0"
            />
          )}
        </CardBody>
      </Card>

      {penaltyWorker ? (
        <WarehousePenaltyDialog period={period.period} worker={penaltyWorker} onClose={() => setPenaltyWorkerId(null)} />
      ) : null}

      <Dialog open={selectedWorkerId !== null} onOpenChange={(open) => { if (!open) onSelectWorker(null) }}>
        {selectedWorkerId === null ? null : (
          <DialogContent className="flex max-h-[min(90dvh,52rem)] w-[min(48rem,calc(100vw-3rem))] flex-col">
            {statementLoading ? (
              <div role="status" aria-label={t('payroll.loading')} className="flex justify-center px-7 py-16"><Spinner /></div>
            ) : statementError ? (
              <>
                <DialogHeader icon={Wallet} title={t('payroll.statement.title', { name: t('payroll.warehouse.person') })} />
                <p role="alert" className="px-7 py-5 text-small text-danger">{statementError}</p>
              </>
            ) : statement?.calculated ? (
              <>
                <DialogHeader icon={Wallet} title={t('payroll.statement.title', { name: statement.workerName })} />
                <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-7 py-5">
                  <WarehousePayrollStatementDetails statement={statement} />
                  <WarehouseBaseSalary key={statement.workerId} statement={statement} />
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

function WarehousePayrollRow({
  worker,
  hasKpi,
  locked,
  selected,
  onSelect,
  onEditPenalty,
}: {
  worker: WarehousePayrollSummary
  hasKpi: boolean
  locked: boolean
  selected: boolean
  onSelect: () => void
  onEditPenalty: () => void
}) {
  const t = useT()
  const format = useFormat()
  return (
    <tr className="border-b border-line-soft">
      <td className="px-3 py-2">
        <button
          type="button"
          className="text-left font-semibold text-primary underline-offset-2 hover:underline"
          aria-pressed={selected}
          onClick={onSelect}>
          {worker.workerName}
        </button>
      </td>
      <td className="px-3 py-2 text-right">{format.currency(worker.baseSalaryVnd)}</td>
      <td className="px-3 py-2 text-right font-mono tabular-nums">{format.integer(worker.loadedPackages)}</td>
      <td className="px-3 py-2 text-right font-mono tabular-nums">{format.weight(worker.loadedKg)}</td>
      <td className="px-3 py-2 text-right">{format.currency(worker.loadedAmountVnd)}</td>
      {hasKpi ? (
        <td className="px-3 py-2 text-right">
          {worker.kpiAchieved
            ? `${t('payroll.results.kpiAchieved')}: ${format.currency(worker.kpiBonusVnd)}`
            : <span className="text-ink-3">{t('payroll.results.kpiMissed')}</span>}
        </td>
      ) : null}
      <td className="px-3 py-2 text-right">
        <PenaltyCell
          locked={locked}
          amount={format.currency(worker.penaltyVnd ?? 0)}
          hasPenalty={(worker.penaltyVnd ?? 0) > 0}
          note={worker.penaltyNote ?? null}
          editLabel={t('payroll.results.penaltyEdit', { name: worker.workerName, amount: format.currency(worker.penaltyVnd ?? 0) })}
          onEdit={onEditPenalty}
        />
      </td>
      <td className="px-3 py-2 text-right font-semibold">{format.currency(worker.totalSalaryVnd)}</td>
    </tr>
  )
}

/** Lương cứng riêng — lần ghi sống cùng hộp thoại nên mở người khác là sạch lỗi cũ. */
function WarehouseBaseSalary({ statement }: { statement: { workerId: string; period: string; baseSalaryVnd: number } }) {
  const t = useT()
  const setBaseSalary = useSetWarehouseBaseSalaryMutation()
  return (
    <BaseSalaryAdjustment
      period={statement.period}
      currentBaseSalary={statement.baseSalaryVnd}
      help={t('payroll.warehouse.baseSalaryOverrideHelp')}
      savedMessage={t('payroll.warehouse.baseSalarySaved')}
      mutation={setBaseSalary}
      onSave={(change, options) => setBaseSalary.mutate({ workerId: statement.workerId, ...change }, options)}
    />
  )
}
