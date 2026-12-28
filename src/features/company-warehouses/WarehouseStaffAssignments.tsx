import { ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { NativeSelectField } from '@/components/NativeSelectField'
import { TOUCH_CONTROL } from '@/components/touch-control'
import type { CompanyWarehouse } from './company-warehouses-api'
import { useWarehouseStaffAssignments } from './useWarehouseStaffAssignments'
import { WarehouseStaffHistory } from './WarehouseStaffHistory'

export function WarehouseStaffAssignments({ warehouse }: { warehouse: CompanyWarehouse }) {
  const user = useAuthSafe()?.user
  if (user?.role !== 'companyManager' || !user.companyId) return null
  return <StaffPanel key={`${user.companyId}:${user.id}:${warehouse.id}`} scope={`${user.companyId}:${user.id}`} warehouse={warehouse} />
}
function StaffPanel({ scope, warehouse }: { scope: string; warehouse: CompanyWarehouse }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState('')
  const [revoking, setRevoking] = useState<number | null>(null)
  const [notice, setNotice] = useState('')
  const latch = useRef(false)
  const { staff, assignments, history, mutation, refresh } = useWarehouseStaffAssignments(scope, warehouse.id, open)
  const rows = assignments.data ?? []
  const loading = staff.isPending || assignments.isPending || history.isPending
  const error = staff.error ?? assignments.error ?? history.error
  const disabled = loading || Boolean(error) || mutation.isPending
  const available = (staff.data ?? []).filter(person =>
    warehouse.region && person.region === warehouse.region && person.status === 'ACTIVE'
    && !rows.some(row => row.userId === person.userId && row.active),
  )
  async function change(userId: number, active: boolean) {
    if (latch.current) return
    latch.current = true
    setNotice('')
    try {
      await mutation.mutateAsync({ userId, active })
      setSelected(''); setRevoking(null); setNotice(t('companyWarehouses.staffSaved'))
    } catch { /* Mutation error stays visible; onSettled re-reads server state. */ }
    finally { latch.current = false }
  }
  // Danh sách nhân viên có thể thiếu người đã nghỉ; người trùng tên mới cần kèm mã để phân biệt.
  const people = [...(staff.data ?? []), ...rows.filter(row => !staff.data?.some(person => person.userId === row.userId))]
  const nameOf = (userId: number) => {
    const name = people.find(person => person.userId === userId)?.fullName
    if (!name) return t('companyWarehouses.staffUnknown')
    return people.filter(person => person.fullName === name).length > 1 ? `${name} (#${userId})` : name
  }
  const stateLabel = (active: boolean | null) => t(active === null ? 'companyWarehouses.staffNotAssigned' : active ? 'companyWarehouses.staffAssigned' : 'companyWarehouses.staffRevoked')
  return <details className="group border-t border-line-soft pt-3" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="flex cursor-pointer list-none items-center gap-2 py-1.5 text-body font-semibold text-ink-1 pointer-coarse:py-4 [&::-webkit-details-marker]:hidden">
      <span>{t('companyWarehouses.staffTitle')}</span>
      {assignments.data && <span className="font-normal text-text-2">{t('companyWarehouses.staffCount', { count: rows.filter(row => row.active).length })}</span>}
      <ChevronDown aria-hidden className="ml-auto size-5 flex-none text-ink-3 group-open:rotate-180" strokeWidth={1.5} />
    </summary>
    {open && <div className="flex flex-col gap-4 pt-2 text-body">
      <p className="text-text-2">{t(warehouse.region ? 'companyWarehouses.staffHint' : 'companyWarehouses.staffNeedsRegion')}</p>
      {loading && <p role="status">{t('companyWarehouses.staffLoading')}</p>}
      {error && <div role="alert" className="flex flex-wrap items-center gap-3 text-danger"><p>{dataErrorMessage(error, t)}</p><Button size="sm" variant="secondary" onClick={() => void refresh()}>{t('companyWarehouses.retry')}</Button></div>}
      <div className="flex flex-wrap items-end gap-2">
        <NativeSelectField className="min-w-56 flex-1" label={t('companyWarehouses.staffChoose')} value={selected} disabled={disabled || !warehouse.isActive || !warehouse.region} onChange={event => setSelected(event.target.value)}>
          <option value="">{t('companyWarehouses.staffPlaceholder')}</option>
          {available.map(person => <option key={person.userId} value={person.userId}>{nameOf(person.userId)}</option>)}
        </NativeSelectField>
        <Button variant="secondary" className={TOUCH_CONTROL} disabled={disabled || !warehouse.isActive || !available.some(person => String(person.userId) === selected)} onClick={() => void change(Number(selected), true)}>{t('companyWarehouses.staffAssign')}</Button>
      </div>
      {!warehouse.isActive && <p className="text-text-2">{t('companyWarehouses.staffInactiveWarehouse')}</p>}
      {!loading && !error && rows.length === 0 && <p className="text-text-2">{t('companyWarehouses.staffEmpty')}</p>}
      {rows.length > 0 && <ul className="divide-y divide-line-soft">{rows.map(row => <li key={row.userId} className="flex flex-wrap items-center gap-2 py-2">
        <p className="min-w-0 flex-1 break-words">{nameOf(row.userId)} · {stateLabel(row.active)}{row.status !== 'ACTIVE' && ` · ${t('companyWarehouses.staffInactive')}`}</p>
        {row.active && (revoking === row.userId ? <div className="flex w-full flex-wrap gap-2">
          <p className="w-full">{t('companyWarehouses.staffConfirmRevoke')}</p>
          <Button className={TOUCH_CONTROL} variant="danger" disabled={disabled} onClick={() => void change(row.userId, false)}>{t('companyWarehouses.staffRevokeConfirm')}</Button>
          <Button className={TOUCH_CONTROL} variant="secondary" disabled={mutation.isPending} onClick={() => setRevoking(null)}>{t('companyWarehouses.cancel')}</Button>
        </div> : <Button size="sm" variant="secondary" disabled={disabled} onClick={() => setRevoking(row.userId)}>{t('companyWarehouses.staffRevoke')}</Button>)}
      </li>)}</ul>}
      {mutation.error && <p role="alert" className="text-danger">{dataErrorMessage(mutation.error, t)} {t('companyWarehouses.staffRefreshHint')}</p>}
      {notice && <p role="status" className="text-success">{notice}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{t('companyWarehouses.staffHistory')}</h3>
        <Button size="sm" variant="ghost" disabled={mutation.isPending} onClick={() => void refresh()}>{t('companyWarehouses.staffRefresh')}</Button>
      </div>
      {history.data && <WarehouseStaffHistory events={history.data.pages.flat()} nameOf={nameOf} stateLabel={stateLabel}
        hasMore={history.hasNextPage} loadingMore={history.isFetchingNextPage} onMore={() => void history.fetchNextPage()} />}
    </div>}
  </details>
}
