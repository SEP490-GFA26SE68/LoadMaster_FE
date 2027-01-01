import type { ReactNode } from 'react'
import { useT } from '@/lib/i18n'
import type { Role } from '@/types/user'
import { ProfileCard } from './ProfileCard'
import { PROFILE_WORK_SOURCES } from './profile-work-sources'
import { CompanyUsersRow, CompanyWarehousesRow, CreditRow, OwnTicketsRow, PlanRow } from './work/company-rows'
import { DriverTripsRows, PlanningTripsRow, RunningTripsRow, WarehouseTripsRow } from './work/operation-rows'
import { DispatcherPayslipRow, DriverPayslipRow, LastPayPeriodRow, WarehousePayslipRow } from './work/payslip-rows'
import { NewContactsRow, SupportDeskRow, TrialRequestsRow } from './work/platform-rows'

/** Việc của chính vai trò này, mỗi dòng một truy vấn riêng; vai trò không có dòng nào thì không có thẻ. */
export function ProfileWorkCard({ role }: { role: Role }) {
  const t = useT()
  const rows = rowsOf(role)
  if (rows === null) return null
  return (
    <ProfileCard title={t('profile.work.title')} className="overflow-hidden rounded-b-lg p-0">
      <ul className="m-0 list-none p-0">{rows}</ul>
    </ProfileCard>
  )
}

function rowsOf(role: Role): ReactNode {
  const { payroll, companyWarehouses, trialRequests } = PROFILE_WORK_SOURCES
  switch (role) {
    case 'companyAdmin':
      return (
        <>
          <PlanRow />
          <CreditRow />
          <CompanyUsersRow />
          <OwnTicketsRow />
        </>
      )
    case 'companyManager':
      return (
        <>
          <RunningTripsRow />
          {companyWarehouses ? <CompanyWarehousesRow /> : null}
          {payroll ? <LastPayPeriodRow /> : null}
          <OwnTicketsRow />
        </>
      )
    case 'dispatcher':
      return (
        <>
          <PlanningTripsRow />
          {payroll ? <DispatcherPayslipRow /> : null}
          <OwnTicketsRow />
        </>
      )
    case 'warehouse':
      return (
        <>
          <WarehouseTripsRow />
          {payroll ? <WarehousePayslipRow /> : null}
          <OwnTicketsRow />
        </>
      )
    case 'driver':
      return (
        <>
          <DriverTripsRows />
          {payroll ? <DriverPayslipRow /> : null}
          <OwnTicketsRow />
        </>
      )
    case 'systemAdmin':
      return (
        <>
          <NewContactsRow />
          {trialRequests ? <TrialRequestsRow role={role} /> : null}
        </>
      )
    case 'systemManager':
      return trialRequests ? <TrialRequestsRow role={role} /> : null
    case 'systemSupporter':
      return (
        <>
          <SupportDeskRow />
          <NewContactsRow />
        </>
      )
  }
}
