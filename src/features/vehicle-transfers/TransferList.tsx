import { ArrowLeftRight, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { useId, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Banner } from '@/components/Banner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { NativeSelectField } from '@/components/NativeSelectField'
import { TOUCH_CONTROL, TOUCH_ICON_BUTTON } from '@/components/touch-control'
import { Button } from '@/components/ui/Button'
import { Card, CardActions, CardHeader, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { useT, dataErrorMessage } from '@/lib/i18n'
import { listTransfers, type Transfer, type TransferStatus } from './vehicle-transfer-api'
import { TransferRow, type TransferRowAction } from './TransferRow'
import { useTransferAction } from './useTransferAction'

const statuses: TransferStatus[] = ['REQUESTED', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED']

/**
 * Thẻ "Điều chuyển xe": của một kho (`warehouse`, nhân viên kho — xác nhận xe rời / đến kho) hoặc của cả công ty (vắng `warehouse`,
 * điều phối viên — huỷ yêu cầu chưa xuất kho). Mỗi lần ghi hỏi lại bằng hộp xác nhận và mang khoá idempotency của `useTransferAction`.
 */
export function TransferList({ warehouse }: { warehouse?: string }) {
  const user = useAuthSafe()?.user
  const permitted = user?.companyId && (warehouse ? user.role === 'warehouse' : user.role === 'dispatcher')
  return permitted ? <List key={`${user.companyId}:${user.id}:${warehouse ?? ''}`} warehouse={warehouse} scope={[user.companyId!, user.id]} /> : null
}

/** Thao tác của dòng: kho xác nhận rời (kho nguồn, chờ xuất kho) hoặc đến (kho đích, đang điều chuyển); điều phối viên huỷ yêu cầu chờ. */
function actionOf(row: Transfer, warehouse?: string): TransferRowAction | null {
  if (!warehouse) return row.status === 'REQUESTED' ? 'cancel' : null
  if (row.status === 'REQUESTED' && row.source_warehouse_id === Number(warehouse)) return 'departure'
  return row.status === 'IN_TRANSIT' && row.destination_warehouse_id === Number(warehouse) ? 'arrival' : null
}

/** Ba nhóm của kho: xe chờ xuất kho · xe dự kiến đến · lịch sử (đã đến, đã huỷ, xe đã rời kho này). Nhóm rỗng không hiện. */
function groupsOf(rows: Transfer[], warehouse: string) {
  const id = Number(warehouse)
  return ([
    { key: 'outgoing', rows: rows.filter(r => r.status === 'REQUESTED' && r.source_warehouse_id === id) },
    { key: 'incoming', rows: rows.filter(r => ['REQUESTED', 'IN_TRANSIT'].includes(r.status) && r.destination_warehouse_id === id) },
    { key: 'history', rows: rows.filter(r => ['COMPLETED', 'CANCELLED'].includes(r.status) || (r.status === 'IN_TRANSIT' && r.source_warehouse_id === id)) },
  ] as const).filter(group => group.rows.length > 0)
}

function List({ warehouse, scope }: { warehouse?: string; scope: string[] }) {
  const t = useT()
  const titleId = useId()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [choice, setChoice] = useState<{ row: Transfer; kind: TransferRowAction } | null>(null)
  const action = useTransferAction()
  const query = useQuery({ queryKey: ['vehicle-transfers', ...scope, warehouse, status, page], queryFn: () => listTransfers(warehouse, status, page), refetchInterval: 30000 })
  const busy = Boolean(action.attempt)
  const rows = query.data?.data ?? []
  const groups = warehouse ? groupsOf(rows, warehouse) : []
  const empty = warehouse ? groups.length === 0 : rows.length === 0
  const totalPages = query.data?.totalPages || 1
  const renderRow = (row: Transfer) => (
    <TransferRow key={row.id} row={row} action={actionOf(row, warehouse)} disabled={busy || query.isFetching || query.isError} onAction={kind => setChoice({ row, kind })} />
  )
  const refreshLabel = t('transfers.refresh')

  return (
    <Card role="region" aria-labelledby={titleId} className="min-w-0">
      <CardHeader>
        <CardTitle as="h2" id={titleId}>{t(warehouse ? 'transfers.title' : 'transfers.listTitle')}</CardTitle>
        <CardActions>
          <Button variant="ghost" size="icon" aria-label={refreshLabel} title={refreshLabel} className={TOUCH_ICON_BUTTON} disabled={query.isFetching} onClick={() => void query.refetch()}>
            <RefreshCw strokeWidth={1.5} />
          </Button>
        </CardActions>
      </CardHeader>

      {/* Chưa có yêu cầu nào thì không có gì để lọc; đang lọc ra rỗng thì ô lọc phải ở lại để bỏ lọc */}
      {status === '' && query.isSuccess && empty ? null : <div className="border-b border-line-soft px-4.5 py-3">
        <NativeSelectField label={t('transfers.filter')} className="max-w-80" value={status} disabled={busy} onChange={e => { setStatus(e.target.value); setPage(0) }}>
          <option value="">{t('transfers.all')}</option>
          {statuses.map(s => <option key={s} value={s}>{t(`transfers.${s}`)}</option>)}
        </NativeSelectField>
      </div>}

      <div className="flex flex-col gap-3 px-4.5 empty:hidden [&:not(:empty)]:pt-3.5">
        {query.isError ? <Banner tone="danger" role="alert">{dataErrorMessage(query.error, t)}</Banner> : null}
        {action.error ? (
          <Banner tone="danger" role="alert" action={<Button size="sm" variant="secondary" className={`${TOUCH_CONTROL} pointer-coarse:px-5`} disabled={action.pending} onClick={action.retry}>{t('transfers.retry')}</Button>}>
            {dataErrorMessage(action.error, t)} {t('transfers.uncertain')}
          </Banner>
        ) : null}
        {action.success ? <Banner tone="info">{t('transfers.recorded')}</Banner> : null}
      </div>

      {query.isPending ? (
        <div className="flex justify-center py-12"><Spinner label={t('transfers.loading')} /></div>
      ) : query.isSuccess && empty ? (
        <div role="status"><EmptyState compact icon={ArrowLeftRight} title={t('transfers.empty')} /></div>
      ) : warehouse ? groups.map(group => (
        <section key={group.key} aria-labelledby={`${titleId}-${group.key}`} className="border-b border-line-soft last:border-b-0">
          <h3 id={`${titleId}-${group.key}`} className="flex items-center gap-2 px-4.5 pt-3.5 text-small font-semibold text-ink-2 pointer-coarse:text-body-lg">
            {t(`transfers.${group.key}`)}
            <span className="font-mono text-caption text-ink-3 tabular-nums">{group.rows.length}</span>
          </h3>
          <ul className="divide-y divide-line-soft">{group.rows.map(renderRow)}</ul>
        </section>
      )) : <ul className="divide-y divide-line-soft">{rows.map(renderRow)}</ul>}

      {totalPages > 1 || page > 0 ? (
        <nav aria-label={t('transfers.pagination')} className="flex items-center justify-end gap-2 border-t border-line-soft px-4.5 py-2.5">
          <span className="mr-auto font-mono text-caption text-ink-2 tabular-nums pointer-coarse:text-body">{page + 1} / {totalPages}</span>
          <Button variant="secondary" size="icon" aria-label={t('transfers.previous')} className={TOUCH_ICON_BUTTON} disabled={busy || page === 0 || query.isFetching} onClick={() => setPage(page - 1)}>
            <ChevronLeft strokeWidth={1.5} />
          </Button>
          <Button variant="secondary" size="icon" aria-label={t('transfers.next')} className={TOUCH_ICON_BUTTON} disabled={busy || !query.data || query.data.last || query.isFetching} onClick={() => setPage(page + 1)}>
            <ChevronRight strokeWidth={1.5} />
          </Button>
        </nav>
      ) : null}

      <ConfirmDialog open={choice !== null} onOpenChange={open => { if (!open) setChoice(null) }} title={choice ? t(`transfers.${choice.kind}`) : ''} description={choice ? `${choice.row.license_plate} · ${choice.row.source_name} → ${choice.row.destination_name}. ${t(choice.kind === 'cancel' ? 'transfers.cancelHint' : 'transfers.physical')}` : ''} cancelLabel={t('transfers.back')} confirmLabel={t('transfers.confirm')} onConfirm={() => { if (choice) action.submit({ kind: choice.kind, id: choice.row.id, warehouse, key: crypto.randomUUID() }); setChoice(null) }} />
    </Card>
  )
}
