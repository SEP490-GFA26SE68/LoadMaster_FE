import { ChevronLeft, ChevronRight, RefreshCw, Search, Truck, Warehouse } from 'lucide-react'
import { useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Banner } from '@/components/Banner'
import { EmptyState } from '@/components/EmptyState'
import { NativeSelectField } from '@/components/NativeSelectField'
import { TOUCH_CONTROL } from '@/components/touch-control'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { Switch } from '@/components/ui/Switch'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { TransferList } from '@/features/vehicle-transfers/TransferList'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { PresenceHistoryDialog } from './PresenceHistoryDialog'
import { PresenceTable } from './presence-table'
import { loadingTripOf } from './presence-view'
import { checkInVehicle, confirmLoadingVehicle, presenceEvents, presenceWarehouses, listPresenceVehicles } from './vehicle-presence-api'

/**
 * Xe trong kho (`/kho/xe`, bản máy chủ): nhân viên kho chọn kho được phân công, xem xe của công ty và xác nhận xe đang có mặt — chỉ khi
 * tận mắt thấy xe. Từ 1.536 px hai cột: trái thẻ xe (thanh công cụ một hàng, bảng, phân trang), phải thẻ Điều chuyển xe của kho đó;
 * hẹp hơn một cột. `actionsHost`: chỗ trong dải tiêu đề của màn để đặt nút "Làm mới" (portal), vắng thì không có nút đó.
 *
 * Mỗi lần xác nhận mang một khoá idempotency; lần gửi lỗi giữ nguyên khoá và xe, "Thử lại lần xác nhận" gửi lại đúng lần đó.
 */
export function WarehouseVehicleCheckIn({ actionsHost = null }: { actionsHost?: HTMLElement | null }) {
  const user = useAuthSafe()?.user
  return user?.role === 'warehouse' && user.companyId ? <CheckIn key={`${user.companyId}:${user.id}`} scope={[user.companyId, user.id]} actionsHost={actionsHost} /> : null
}

function CheckIn({ scope, actionsHost }: { scope: readonly string[]; actionsHost: HTMLElement | null }) {
  const t = useT()
  const cache = useQueryClient()
  const titleId = useId()
  const switchId = useId()
  const [warehouse, setWarehouse] = useState('')
  const [preselected, setPreselected] = useState(false)
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [atWarehouse, setAtWarehouse] = useState(false)
  const [history, setHistory] = useState<number | null>(null)
  const [attempt, setAttempt] = useState<{ warehouse: string; vehicle: number; key: string; loadingTrip?: number } | null>(null)
  const actionRef = useRef<typeof attempt>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [changed, setChanged] = useState(false)
  const warehouses = useQuery({ queryKey: ['vehicle-presence', ...scope, 'warehouses'], queryFn: presenceWarehouses })
  // Chỉ được phân công một kho thì chọn sẵn, một lần: kho đó rời danh sách sau này vẫn báo "không còn được phân công"
  const [only] = warehouses.data?.length === 1 ? warehouses.data : []
  if (only && !preselected) {
    setPreselected(true)
    if (warehouse === '') setWarehouse(String(only.id))
  }
  const assigned = warehouses.data?.some(w => String(w.id) === warehouse) ?? false
  const vehicles = useQuery({ queryKey: ['vehicle-presence', ...scope, warehouse, 'vehicles', search, page, atWarehouse], queryFn: () => listPresenceVehicles(warehouse, search, page, atWarehouse), enabled: Boolean(warehouse && assigned) })
  const events = useQuery({ queryKey: ['vehicle-presence', ...scope, warehouse, 'events', history], queryFn: () => presenceEvents(warehouse, history!), enabled: Boolean(warehouse && assigned && history !== null) })
  const confirm = useMutation({
    mutationFn: (action: NonNullable<typeof attempt>) => action.loadingTrip ? confirmLoadingVehicle(action.warehouse, action.loadingTrip, action.vehicle, action.key) : checkInVehicle(action.warehouse, action.vehicle, action.key),
    onSuccess: async (result, action) => {
      const atWarehouse = result.status === 'AT_WAREHOUSE' && result.warehouseId === Number(action.warehouse)
      setConfirmed(atWarehouse); setChanged(!atWarehouse); setAttempt(null); actionRef.current = null
      await Promise.all([cache.invalidateQueries({ queryKey: ['vehicle-presence', ...scope] }), cache.invalidateQueries({ queryKey: ['trips', 'departure-options'] })])
    },
    onError: () => { void vehicles.refetch() },
  })
  const start = (vehicle: number, loadingTrip?: number) => {
    if (actionRef.current || confirm.isPending) return
    const action = { warehouse, vehicle, loadingTrip, key: crypto.randomUUID() }
    actionRef.current = action; setAttempt(action); setConfirmed(false); setChanged(false); confirm.mutate(action)
  }
  const clearOutcome = () => { setHistory(null); setConfirmed(false); setChanged(false) }
  const warehouseNames = useMemo(() => new Map((warehouses.data ?? []).map(w => [w.id, w.name])), [warehouses.data])
  const busy = Boolean(attempt)
  const touchSm = `${TOUCH_CONTROL} pointer-coarse:px-5`
  const refresh = (
    <Button variant="glass" className={TOUCH_CONTROL} disabled={vehicles.isFetching || busy} onClick={() => void Promise.all([
      cache.invalidateQueries({ queryKey: ['vehicle-presence', ...scope] }),
      cache.invalidateQueries({ queryKey: ['vehicle-transfers', ...scope] }),
    ])}>
      <RefreshCw strokeWidth={1.5} />{t('warehouse.presence.refresh')}
    </Button>
  )

  return <>
    {actionsHost && assigned ? createPortal(refresh, actionsHost) : null}
    <div className={cn('grid items-start gap-6', assigned && '2xl:grid-cols-[minmax(0,1fr)_24rem]')}>
      <Card role="region" aria-labelledby={titleId} className="min-w-0">
        <div className="flex flex-col gap-1 border-b border-line-soft px-4.5 py-3.5">
          <CardTitle as="h2" id={titleId}>{t('warehouse.presence.title')}</CardTitle>
          <p className="max-w-200 text-small text-ink-3 pointer-coarse:text-body">{t('warehouse.presence.description')}</p>
        </div>

        <div className="flex flex-wrap items-end gap-x-4 gap-y-3 border-b border-line-soft px-4.5 py-3.5">
          <NativeSelectField label={t('warehouse.presence.warehouse')} className="w-full sm:w-64" value={warehouse} disabled={busy || warehouses.isPending}
            onChange={e => { setWarehouse(e.target.value); setInput(''); setSearch(''); setPage(0); clearOutcome() }}>
            <option value="">{t('warehouse.presence.choose')}</option>
            {warehouses.data?.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
          </NativeSelectField>
          <form role="search" className="flex min-w-0 flex-1 basis-80 items-end gap-2" onSubmit={e => { e.preventDefault(); setSearch(input.trim()); setPage(0); clearOutcome() }}>
            <div className="min-w-0 flex-1">
              <Input className={TOUCH_CONTROL} label={t('warehouse.presence.search')} value={input} onChange={e => setInput(e.target.value)} disabled={!assigned || busy} maxLength={80} />
            </div>
            <Button type="submit" variant="secondary" className={touchSm} disabled={!assigned || (input.trim().length > 0 && input.trim().length < 2) || busy}>
              <Search strokeWidth={1.5} />{t('warehouse.presence.find')}
            </Button>
          </form>
          <div className="flex min-h-10 items-center gap-3 pointer-coarse:min-h-14">
            <Switch id={switchId} checked={atWarehouse} disabled={busy} onCheckedChange={checked => { setAtWarehouse(checked); setPage(0) }} />
            <label htmlFor={switchId} className="cursor-pointer text-body text-ink-1 pointer-coarse:text-body-lg">{t('transfers.presentOnly')}</label>
          </div>
        </div>

        <div className="flex flex-col gap-3 px-4.5 empty:hidden [&:not(:empty)]:pt-3.5">
          {warehouses.isError ? <Banner tone="danger" role="alert" action={<Button size="sm" variant="secondary" className={touchSm} onClick={() => void warehouses.refetch()}>{t('warehouse.retry')}</Button>}>{dataErrorMessage(warehouses.error, t)}</Banner> : null}
          {warehouse && !assigned && !warehouses.isPending ? <Banner tone="danger" role="alert">{t('warehouse.presence.scopeChanged')}</Banner> : null}
          {vehicles.isError ? <Banner tone="danger" role="alert">{dataErrorMessage(vehicles.error, t)}</Banner> : null}
          {confirmed ? <Banner tone="info">{t('warehouse.presence.saved')}</Banner> : null}
          {changed ? <Banner tone="warning" role="alert">{t('warehouse.presence.changed')}</Banner> : null}
          {confirm.isError ? (
            <Banner tone="danger" role="alert" action={attempt ? <Button size="sm" variant="secondary" className={touchSm} onClick={() => confirm.mutate(attempt)}>{t('warehouse.presence.retry')}</Button> : undefined}>
              {dataErrorMessage(confirm.error, t)} {t('warehouse.presence.uncertain')}
            </Banner>
          ) : null}
        </div>

        {!assigned ? (
          warehouses.isSuccess && warehouses.data.length === 0 ? (
            <div role="status"><EmptyState compact icon={Warehouse} tone="warning" title={t('warehouse.presence.noScopeTitle')} description={t('warehouse.presence.noScope')} /></div>
          ) : warehouses.isPending ? (
            <div className="flex justify-center py-16"><Spinner label={t('warehouse.presence.loading')} /></div>
          ) : !warehouse ? (
            <EmptyState compact icon={Warehouse} title={t('warehouse.presence.selectTitle')} description={t('warehouse.presence.selectHint')} />
          ) : null
        ) : vehicles.data ? (
          <>
            <div className="flex min-h-11 items-center justify-between gap-3 px-4.5 pt-3.5 pb-2">
              <h3 className="text-small font-semibold text-ink-2 pointer-coarse:text-body-lg">{t('warehouse.presence.companyVehicles', { count: vehicles.data.totalElements })}</h3>
              {vehicles.isFetching ? <span role="status" className="text-caption text-ink-3">{t('warehouse.presence.loading')}</span> : null}
            </div>
            {vehicles.data.data.length === 0 ? (
              <div role="status"><EmptyState compact icon={Truck} title={t('warehouse.presence.empty')} description={t('warehouse.presence.emptyHint')} /></div>
            ) : (
              <PresenceTable
                vehicles={vehicles.data.data}
                gate={{ warehouse, assigned, busy: busy || confirm.isPending, listUnsettled: vehicles.isError || vehicles.isFetching }}
                warehouseNames={warehouseNames}
                onHistory={v => setHistory(v.id)}
                onConfirm={v => start(v.id, loadingTripOf(v))}
              />
            )}
          </>
        ) : vehicles.isError ? null : (
          <div className="flex justify-center py-16"><Spinner label={t('warehouse.presence.loading')} /></div>
        )}

        {assigned && vehicles.data && vehicles.data.totalPages > 1 ? (
          <nav aria-label={t('warehouse.presence.pagination')} className="flex flex-wrap items-center justify-end gap-3 border-t border-line-soft px-4.5 py-3">
            <span className="mr-auto font-mono text-caption text-ink-2 tabular-nums pointer-coarse:text-body">{t('warehouse.presence.page', { page: page + 1, total: vehicles.data.totalPages })}</span>
            <Button variant="secondary" className={touchSm} disabled={page === 0 || vehicles.isFetching || busy} onClick={() => { setPage(page - 1); clearOutcome() }}>
              <ChevronLeft strokeWidth={1.5} />{t('warehouse.presence.previous')}
            </Button>
            <Button variant="secondary" className={touchSm} disabled={vehicles.data.last || vehicles.isFetching || busy} onClick={() => { setPage(page + 1); clearOutcome() }}>
              {t('warehouse.presence.next')}<ChevronRight strokeWidth={1.5} />
            </Button>
          </nav>
        ) : null}
      </Card>

      {assigned ? <TransferList warehouse={warehouse} /> : null}
    </div>

    <PresenceHistoryDialog
      open={assigned && history !== null}
      vehicle={vehicles.data?.data.find(v => v.id === history)}
      events={events}
      warehouseNames={warehouseNames}
      onClose={() => setHistory(null)}
    />
  </>
}
