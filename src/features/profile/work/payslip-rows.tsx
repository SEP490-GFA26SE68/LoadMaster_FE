import { Receipt } from 'lucide-react'
import { useState } from 'react'
import { useOwnDispatcherPayrollQuery } from '@/features/payroll/useDispatcherPayrollQueries'
import { useOwnDriverPayrollQuery, usePayrollPeriodQuery } from '@/features/payroll/usePayrollQueries'
import { useOwnWarehousePayrollQuery } from '@/features/payroll/useWarehousePayrollQueries'
import { useFormat, useT } from '@/lib/i18n'
import { monthOf, previousMonth } from '../profile-work'
import { allOf, type WorkQuery } from './work-query'
import { WorkRow } from './WorkRow'

type PayStatus = 'DRAFT' | 'LOCKED' | null | undefined
type Statement = { readonly calculated: boolean; readonly status?: PayStatus; readonly totalSalaryVnd?: number | null }

function useThisMonth() {
  return useState(() => monthOf(new Date()))[0]
}

/** Trạng thái của kỳ lương bằng chữ: chưa tính thì nói "Chưa tính", không hiện 0 đồng. */
function usePayStatus() {
  const t = useT()
  return (status: PayStatus) =>
    t(status === 'LOCKED' ? 'payroll.statusLocked' : status === 'DRAFT' ? 'payroll.statusDraft' : 'profile.work.payNotCalculated')
}

type PayslipRowProps = { period: string; query: WorkQuery; statement: Statement | undefined; to?: string }

function PayslipRow({ period, query, statement, to }: PayslipRowProps) {
  const t = useT()
  const format = useFormat()
  const payStatus = usePayStatus()
  const total = statement?.calculated ? (statement.totalSalaryVnd ?? undefined) : undefined
  return (
    <WorkRow
      icon={Receipt}
      label={t('profile.work.payslip', { month: format.monthYear(period) })}
      query={query}
      value={total === undefined ? undefined : format.currency(total)}
      note={payStatus(statement?.calculated ? statement.status : null)}
      to={to}
    />
  )
}

/** Web không có màn phiếu lương của tài xế (phiếu đầy đủ ở app điện thoại) nên dòng này chỉ để đọc. */
export function DriverPayslipRow() {
  const period = useThisMonth()
  const query = useOwnDriverPayrollQuery(period)
  return <PayslipRow period={period} query={query} statement={query.data} />
}

export function DispatcherPayslipRow() {
  const period = useThisMonth()
  const query = useOwnDispatcherPayrollQuery(period)
  return <PayslipRow period={period} query={query} statement={query.data} to="/phieu-luong" />
}

export function WarehousePayslipRow() {
  const period = useThisMonth()
  const query = useOwnWarehousePayrollQuery(period)
  return <PayslipRow period={period} query={query} statement={query.data} to="/phieu-luong" />
}

/** Kỳ lương gần nhất của công ty: tháng này, chưa tính thì tháng trước. */
export function LastPayPeriodRow() {
  const t = useT()
  const format = useFormat()
  const payStatus = usePayStatus()
  const month = useThisMonth()
  const current = usePayrollPeriodQuery(month)
  const before = usePayrollPeriodQuery(previousMonth(month), current.data === null)
  const period = current.data ?? before.data
  return (
    <WorkRow
      icon={Receipt}
      label={t('profile.work.lastPayPeriod')}
      query={current.data === null ? allOf(current, before) : current}
      value={period ? format.monthYear(period.period) : undefined}
      note={payStatus(period?.status)}
      to="/bang-luong"
    />
  )
}
