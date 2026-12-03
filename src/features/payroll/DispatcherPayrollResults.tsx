import { Wallet } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'

import { nextMonthPeriod } from './payroll-api'
import type { DispatcherPayrollPeriod, DispatcherPayrollStatement, DispatcherPayrollSummary } from './dispatcher-payroll-api'
import { DispatcherPenaltyDialog } from './DispatcherPenaltyDialog'
import { PAYROLL_TABLE_PAGE_SIZE, PayrollDialogPager, usePagedPayrollItems } from './payroll-dialog-pager'
import { useSetDispatcherBaseSalaryMutation, useUpdateDispatcherPayrollLineMutation } from './useDispatcherPayrollQueries'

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
          <CardTitle as="h2" id="dispatcher-payroll-period-title">{t('payroll.results.title', { period: period.period })}</CardTitle>
          <span className={locked ? 'rounded-full bg-cyan-50 px-3 py-1 text-small font-semibold text-cyan-800' : 'rounded-full bg-amber-50 px-3 py-1 text-small font-semibold text-amber-800'}>
            {t(locked ? 'payroll.statusLocked' : 'payroll.statusDraft')}
          </span>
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
                    <Metric label={t('payroll.dispatcher.overtimeHour')} value={`${format.currency(statement.overtimeVndPerHour)} ${t('payroll.dispatcher.overtimeHourUnit')}`} />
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
                  <DispatcherBaseSalaryAdjustment
                    period={statement.period}
                    dispatcherId={statement.dispatcherId}
                    currentBaseSalary={statement.baseSalaryVnd}
                  />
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

function DispatcherPayrollRow({
  period,
  dispatcher,
  kpiBonus,
  locked,
  selected,
  onSelect,
  onEditPenalty,
}: {
  period: string
  dispatcher: DispatcherPayrollSummary
  kpiBonus: number
  locked: boolean
  selected: boolean
  onSelect: () => void
  onEditPenalty: () => void
}) {
  const t = useT()
  const format = useFormat()
  const update = useUpdateDispatcherPayrollLineMutation()
  const [overtimeDays, setOvertimeDays] = useState(String(dispatcher.overtimeDays))
  const [kpiAchieved, setKpiAchieved] = useState(dispatcher.kpiAmountVnd > 0)

  useEffect(() => {
    setOvertimeDays(String(dispatcher.overtimeDays))
    setKpiAchieved(dispatcher.kpiAmountVnd > 0)
  }, [dispatcher.overtimeDays, dispatcher.kpiAmountVnd])

  function revertLine() {
    setOvertimeDays(String(dispatcher.overtimeDays))
    setKpiAchieved(dispatcher.kpiAmountVnd > 0)
  }

  function save(nextDays = overtimeDays, nextAchieved = kpiAchieved) {
    const days = Number(nextDays)
    const kpi = nextAchieved ? kpiBonus : 0
    if (!Number.isInteger(days) || days < 0) return
    if (days === dispatcher.overtimeDays && kpi === dispatcher.kpiAmountVnd) return
    update.mutate(
      { period, dispatcherId: dispatcher.dispatcherId, input: { overtimeDays: days, kpiAmountVnd: kpi } },
      {
        onError: (error) => {
          revertLine()
          toast.error(dataErrorMessage(error, t))
        },
      },
    )
  }

  function changeKpi(value: string) {
    const nextAchieved = value === 'achieved'
    if (nextAchieved && kpiBonus <= 0) {
      toast.error(t('payroll.dispatcher.kpiBonusRequired'))
      return
    }
    setKpiAchieved(nextAchieved)
    save(overtimeDays, nextAchieved)
  }

  return (
    <tr className="border-b border-line-soft">
      <td className="px-3 py-2">
        <button
          type="button"
          className="text-left font-semibold text-primary underline-offset-2 hover:underline"
          aria-pressed={selected}
          onClick={onSelect}>
          {dispatcher.dispatcherName}
        </button>
      </td>
      <td className="px-3 py-2 text-right">{format.currency(dispatcher.baseSalaryVnd)}</td>
      <td className="px-3 py-2 text-right">
        <input
          aria-label={t('payroll.dispatcher.overtimeDaysOf', { name: dispatcher.dispatcherName })}
          type="number"
          min="0"
          max="31"
          step="1"
          className="w-20 rounded-md border border-line-soft bg-surface px-2 py-1 text-right disabled:opacity-60"
          disabled={update.isPending}
          value={overtimeDays}
          onChange={(event) => setOvertimeDays(event.currentTarget.value)}
          onBlur={() => save()}
        />
      </td>
      <td className="px-3 py-2 text-right">{format.currency(dispatcher.overtimeAmountVnd)}</td>
      <td className="px-3 py-2 text-right">
        <Select
          value={kpiAchieved ? 'achieved' : 'missed'}
          onValueChange={changeKpi}
          disabled={update.isPending}
        >
          <SelectTrigger
            aria-label={t('payroll.dispatcher.kpiOf', { name: dispatcher.dispatcherName })}
            className="ml-auto h-8 w-36 px-2 text-small"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="missed">{t('payroll.dispatcher.kpiMissed')}</SelectItem>
            <SelectItem value="achieved">{t('payroll.dispatcher.kpiAchieved')}</SelectItem>
          </SelectContent>
        </Select>
      </td>
      <td className="px-3 py-2 text-right">
        <PenaltyCell
          locked={locked}
          amount={format.currency(dispatcher.penaltyVnd ?? 0)}
          hasPenalty={(dispatcher.penaltyVnd ?? 0) > 0}
          note={dispatcher.penaltyNote ?? null}
          editLabel={t('payroll.results.penaltyEdit', { name: dispatcher.dispatcherName, amount: format.currency(dispatcher.penaltyVnd ?? 0) })}
          onEdit={onEditPenalty}
        />
      </td>
      <td className="px-3 py-2 text-right font-semibold">{format.currency(dispatcher.totalSalaryVnd)}</td>
    </tr>
  )
}

function DispatcherBaseSalaryAdjustment({
  period,
  dispatcherId,
  currentBaseSalary,
}: {
  period: string
  dispatcherId: number
  currentBaseSalary: number
}) {
  const t = useT()
  const year = Number(period.slice(0, 4))
  const month = Number(period.slice(5, 7))
  const nextMonthAfterSelectedPeriod = nextMonthPeriod(new Date(year, month - 1, 1))
  const nextMonthAfterCurrentPeriod = nextMonthPeriod()
  const nextMonth = nextMonthAfterSelectedPeriod > nextMonthAfterCurrentPeriod
    ? nextMonthAfterSelectedPeriod
    : nextMonthAfterCurrentPeriod
  const [amount, setAmount] = useState('')
  const [saved, setSaved] = useState(false)
  const mutation = useSetDispatcherBaseSalaryMutation()

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const numericAmount = Number(amount)
    if (isNaN(numericAmount) || numericAmount < 0) return
    mutation.mutate(
      {
        dispatcherId,
        effectiveFrom: `${nextMonth}-01`,
        baseSalaryVnd: numericAmount,
      },
      {
        onSuccess: () => {
          setSaved(true)
          toast.success(t('payroll.dispatcher.baseSalarySaved'))
        },
      },
    )
  }

  return (
    <section className="rounded-md border border-line-soft p-4" aria-label={t('payroll.statement.editBaseSalary')}>
      <h3 className="font-semibold">{t('payroll.statement.editBaseSalary')}</h3>
      <p className="mt-1 text-small text-ink-2">
        {t('payroll.dispatcher.baseSalaryOverrideHelp')} ({t('payroll.statement.effectiveFromNextMonth', { month: nextMonth })})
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
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          loading={mutation.isPending}
          disabled={!amount || isNaN(Number(amount)) || Number(amount) < 0 || mutation.isPending}
        >
          {t('payroll.statement.saveBaseSalary')}
        </Button>
      </form>
      {saved ? <p className="mt-2 text-small text-cyan-800">{t('payroll.dispatcher.baseSalarySaved')}</p> : null}
      {mutation.error ? <p role="alert" className="mt-2 text-small text-danger">{dataErrorMessage(mutation.error, t)}</p> : null}
    </section>
  )
}

/** Ô tiền phạt của một dòng: bảng nháp là nút mở hộp nhập (tên đọc được nói rõ của ai), bảng chốt chỉ là số. Lý do hiện khi rê chuột. */
function PenaltyCell({ locked, amount, hasPenalty, note, editLabel, onEdit }: {
  locked: boolean
  amount: string
  hasPenalty: boolean
  note: string | null
  editLabel: string
  onEdit: () => void
}) {
  const text = <span className={hasPenalty ? 'text-danger' : 'text-ink-3'}>{amount}</span>
  if (locked) return <span title={note ?? undefined}>{text}</span>
  return (
    <button
      type="button"
      aria-label={editLabel}
      title={note ?? undefined}
      onClick={onEdit}
      className="rounded-sm underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-primary"
    >
      {text}
    </button>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-surface-2 p-3">
      <p className="text-small text-ink-2">{label}</p>
      <p className="mt-1 font-display text-h3 font-bold text-ink-strong">{value}</p>
    </div>
  )
}
