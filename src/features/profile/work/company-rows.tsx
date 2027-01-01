import { Coins, CreditCard, LifeBuoy, Users, Warehouse } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useUsersQuery } from '@/features/admin/useUsersQuery'
import { useCreditBalanceQuery, useSubscriptionQuery } from '@/features/billing/useBillingQuery'
import { useCompanyWarehousesQuery } from '@/features/company-warehouses/useCompanyWarehousesQuery'
import { useSupportTicketsQuery } from '@/features/support/useSupportQuery'
import { useFormat, useT } from '@/lib/i18n'
import { countWhere, isOpenTicket } from '../profile-work'
import { useCountText } from './useCountText'
import { WorkRow } from './WorkRow'

const SupportTicketDialog = lazy(() =>
  import('@/features/support/SupportTicketDialog').then((module) => ({ default: module.SupportTicketDialog })),
)

export function PlanRow() {
  const t = useT()
  const format = useFormat()
  const query = useSubscriptionQuery()
  const current = query.data?.current
  const lapsed = query.data?.lapsed
  const note = current
    ? t(lapsed ? 'profile.work.planExpired' : 'profile.work.planUntil', { date: format.date(current.subscription.expiresAt) })
    : t(lapsed ? 'profile.work.planLapsed' : 'profile.work.planNone')
  const missing = lapsed === true || !current
  return <WorkRow icon={CreditCard} label={t('profile.work.plan')} query={query} value={current?.plan.name} note={note} alert={missing} to="/goi-cuoc" />
}

export function CreditRow() {
  const t = useT()
  const text = useCountText()
  const query = useCreditBalanceQuery()
  const value = query.data?.unlimited ? t('profile.work.creditUnlimited') : text(query.data?.balance)
  return <WorkRow icon={Coins} label={t('profile.work.credit')} query={query} value={value} to="/goi-cuoc" />
}

export function CompanyUsersRow() {
  const t = useT()
  const text = useCountText()
  const query = useUsersQuery()
  return <WorkRow icon={Users} label={t('profile.work.companyUsers')} query={query} value={text(query.data?.length)} to="/nguoi-dung" />
}

export function CompanyWarehousesRow() {
  const t = useT()
  const text = useCountText()
  const query = useCompanyWarehousesQuery(true)
  const active = countWhere(query.data, ({ isActive }) => isActive)
  return <WorkRow icon={Warehouse} label={t('profile.work.companyWarehouses')} query={query} value={text(active)} to="/quan-ly-kho" />
}

/** Yêu cầu hỗ trợ do chính mình gửi và chưa xong; bấm mở hộp thoại Yêu cầu hỗ trợ của menu tài khoản. */
export function OwnTicketsRow() {
  const t = useT()
  const text = useCountText()
  const query = useSupportTicketsQuery()
  const [open, setOpen] = useState(false)
  return (
    <>
      <WorkRow
        icon={LifeBuoy}
        label={t('profile.work.ownTickets')}
        query={query}
        value={text(countWhere(query.data, isOpenTicket))}
        note={t('profile.work.ownTicketsNote')}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <Suspense fallback={null}>
          <SupportTicketDialog onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  )
}
