import { ClipboardList, Headset, MessageSquare } from 'lucide-react'
import { useGuestContactsQuery } from '@/features/contacts/useContactsQuery'
import { useTrialRequestsQuery } from '@/features/platform/useTrialRequestsQuery'
import { useSupportTicketsQuery } from '@/features/support/useSupportQuery'
import { useT } from '@/lib/i18n'
import { countWhere, isOpenTicket, trialStatusFor } from '../profile-work'
import { useCountText } from './useCountText'
import { WorkRow } from './WorkRow'

export function NewContactsRow() {
  const t = useT()
  const text = useCountText()
  const query = useGuestContactsQuery()
  const count = countWhere(query.data, ({ status }) => status === 'NEW')
  return <WorkRow icon={MessageSquare} label={t('profile.work.newContacts')} query={query} value={text(count)} todo={count} to="/lien-he-khach" />
}

export function TrialRequestsRow({ role }: { role: 'systemManager' | 'systemAdmin' }) {
  const t = useT()
  const text = useCountText()
  const query = useTrialRequestsQuery()
  const count = countWhere(query.data, ({ status }) => status === trialStatusFor(role))
  const label = t(role === 'systemManager' ? 'profile.work.trialToApprove' : 'profile.work.trialToCreate')
  return <WorkRow icon={ClipboardList} label={label} query={query} value={text(count)} todo={count} to="/nen-tang/yeu-cau-dung-thu" />
}

export function SupportDeskRow() {
  const t = useT()
  const text = useCountText()
  const query = useSupportTicketsQuery()
  const count = countWhere(query.data, isOpenTicket)
  return <WorkRow icon={Headset} label={t('profile.work.openTickets')} query={query} value={text(count)} todo={count} to="/ho-tro" />
}
