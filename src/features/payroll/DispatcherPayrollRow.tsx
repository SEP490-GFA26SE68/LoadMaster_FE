import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'

import type { DispatcherPayrollSummary } from './dispatcher-payroll-api'
import { PenaltyCell } from './payroll-cells'
import { useUpdateDispatcherPayrollLineMutation } from './useDispatcherPayrollQueries'

/** Một điều phối viên trong bảng lương tháng: ngày tăng ca và KPI sửa tại chỗ, lưu khi rời ô. */
export function DispatcherPayrollRow({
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
