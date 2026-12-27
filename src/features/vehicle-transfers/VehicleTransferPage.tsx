import { ChevronLeft, ChevronRight, Server } from 'lucide-react'
import { useId, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ForbiddenPage } from '@/app/ForbiddenPage'
import { Banner } from '@/components/Banner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { NativeSelectField } from '@/components/NativeSelectField'
import { PageHero } from '@/components/PageHero'
import { TOUCH_CONTROL, TOUCH_ICON_BUTTON } from '@/components/touch-control'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Textarea } from '@/components/ui/Textarea'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { usesBackend } from '@/lib/backend-config'
import { useT, dataErrorMessage } from '@/lib/i18n'
import { transferWarehouses, transferCandidates } from './vehicle-transfer-api'
import { useTransferAction } from './useTransferAction'
import { TransferList } from './TransferList'

/**
 * Điều chuyển xe (`/doi-xe/dieu-chuyen`, điều phối viên, bản máy chủ): thẻ trái là form tạo yêu cầu (kho nguồn, xe đủ điều kiện ở kho
 * đó, kho đích, lý do — hỏi lại trước khi gửi), thẻ phải là danh sách yêu cầu của công ty. Từ 1.280 px hai cột, hẹp hơn một cột.
 */
export function VehicleTransferPage() {
  const user = useAuthSafe()?.user
  return user?.role === 'dispatcher' && user.companyId ? <Page key={`${user.companyId}:${user.id}`} scope={[user.companyId, user.id]} /> : <ForbiddenPage />
}

function Page({ scope }: { scope: string[] }) {
  const t = useT()
  const formTitleId = useId()
  const reasonId = useId()
  const [source, setSource] = useState('')
  const [destination, setDestination] = useState('')
  const [vehicle, setVehicle] = useState('')
  const [reason, setReason] = useState('')
  const [page, setPage] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const backend = usesBackend('fleet')
  const warehouses = useQuery({ queryKey: ['vehicle-transfers', ...scope, 'warehouses'], queryFn: transferWarehouses, enabled: backend })
  const vehicles = useQuery({ queryKey: ['vehicle-transfers', ...scope, 'candidates', source, page], queryFn: () => transferCandidates(source, page), enabled: backend && Boolean(source) })
  const action = useTransferAction()
  const busy = Boolean(action.attempt)
  const valid = !busy && source !== destination && Boolean(source && destination && vehicle && reason.trim()) && vehicles.isSuccess && !vehicles.isFetching && vehicles.data.data.some(v => String(v.id) === vehicle)
  const incomplete = !busy && !(source && destination && vehicle && reason.trim())
  const touch = `${TOUCH_CONTROL} pointer-coarse:px-5`

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero title={t('transfers.title')} description={t('pageHero.vehicleTransfers')} back={{ to: '/doi-xe', label: t('transfers.toFleet') }} />
      <main aria-label={t('transfers.title')} className="min-h-0 flex-1 overflow-auto px-shell py-6">
        {!backend ? (
          <EmptyState icon={Server} title={t('transfers.backendOnlyTitle')} description={t('transfers.backendOnly')} />
        ) : (
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
            <Card role="region" aria-labelledby={formTitleId} className="min-w-0">
              <CardHeader><CardTitle as="h2" id={formTitleId}>{t('transfers.formTitle')}</CardTitle></CardHeader>
              <form className="flex flex-col gap-4 p-4.5" onSubmit={e => { e.preventDefault(); if (valid) setConfirm(true) }}>
                <ol aria-label={t('transfers.steps')} className="m-0 flex list-decimal flex-col gap-1 pl-5 text-small text-ink-2 pointer-coarse:text-body-lg">
                  <li>{t('transfers.stepRequest')}</li>
                  <li>{t('transfers.stepDeparture')}</li>
                  <li>{t('transfers.stepArrival')}</li>
                </ol>
                <NativeSelectField label={t('transfers.source')} required value={source} disabled={busy} onChange={e => { setSource(e.target.value); setVehicle(''); setPage(0) }}>
                  <option value="">{t('transfers.choose')}</option>
                  {warehouses.data?.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </NativeSelectField>
                <div className="flex items-end gap-2">
                  <NativeSelectField className="flex-1" label={t('transfers.vehicle')} required value={vehicle} disabled={busy || vehicles.isFetching} onChange={e => setVehicle(e.target.value)}
                    hint={vehicles.isSuccess && !vehicles.data.data.length ? t('transfers.noCandidates') : undefined}>
                    <option value="">{t('transfers.choose')}</option>
                    {vehicles.data?.data.map(v => <option key={v.id} value={v.id}>{v.license_plate} · {v.name}</option>)}
                  </NativeSelectField>
                  {vehicles.data && (page > 0 || !vehicles.data.last) ? (
                    <div className="flex flex-none gap-2 self-end">
                      <Button type="button" variant="secondary" size="icon" aria-label={t('transfers.vehiclePrevious')} className={`size-10 ${TOUCH_ICON_BUTTON}`} disabled={busy || page === 0} onClick={() => { setPage(page - 1); setVehicle('') }}>
                        <ChevronLeft strokeWidth={1.5} />
                      </Button>
                      <Button type="button" variant="secondary" size="icon" aria-label={t('transfers.vehicleNext')} className={`size-10 ${TOUCH_ICON_BUTTON}`} disabled={busy || vehicles.data.last || vehicles.isFetching} onClick={() => { setPage(page + 1); setVehicle('') }}>
                        <ChevronRight strokeWidth={1.5} />
                      </Button>
                    </div>
                  ) : null}
                </div>
                <NativeSelectField label={t('transfers.destination')} required value={destination} disabled={busy} onChange={e => setDestination(e.target.value)}>
                  <option value="">{t('transfers.choose')}</option>
                  {warehouses.data?.filter(w => String(w.id) !== source).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </NativeSelectField>
                <Textarea label={t('transfers.reason')} className="pointer-coarse:text-body-lg" required maxLength={500} value={reason} disabled={busy} onChange={e => setReason(e.target.value)} />
                <div className="flex flex-col items-start gap-1.5">
                  <Button type="submit" className={touch} disabled={!valid} aria-describedby={incomplete ? reasonId : undefined}>{t('transfers.request')}</Button>
                  {incomplete ? <p id={reasonId} className="m-0 text-small text-ink-3 pointer-coarse:text-body-lg">{t('transfers.incomplete')}</p> : null}
                </div>
              </form>
              <div className="flex flex-col gap-3 px-4.5 pb-4.5 empty:hidden">
                {warehouses.isError || vehicles.isError ? (
                  <Banner tone="danger" role="alert" action={<Button size="sm" variant="secondary" className={touch} onClick={() => { void warehouses.refetch(); if (source) void vehicles.refetch() }}>{t('transfers.reloadChoices')}</Button>}>
                    {dataErrorMessage(warehouses.error ?? vehicles.error, t)}
                  </Banner>
                ) : null}
                {action.error ? (
                  <Banner tone="danger" role="alert" action={<Button size="sm" variant="secondary" className={touch} disabled={action.pending} onClick={action.retry}>{t('transfers.retry')}</Button>}>
                    {dataErrorMessage(action.error, t)} {t('transfers.uncertain')}
                  </Banner>
                ) : null}
                {action.success ? <Banner tone="info">{t('transfers.recorded')}</Banner> : null}
              </div>
            </Card>
            <TransferList />
          </div>
        )}
      </main>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={t('transfers.request')} description={t('transfers.requestHint')} cancelLabel={t('transfers.back')} confirmLabel={t('transfers.confirm')} onConfirm={() => { action.submit({ kind: 'request', payload: { vehicleId: Number(vehicle), sourceWarehouseId: Number(source), destinationWarehouseId: Number(destination), reason: reason.trim() }, key: crypto.randomUUID() }); setConfirm(false) }} />
    </div>
  )
}
