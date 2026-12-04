import { createColumnHelper, type CellContext } from '@tanstack/react-table'
import { History, TriangleAlert } from 'lucide-react'
import { createContext, use, useMemo } from 'react'
import { DataTable, type BaseTableFeatures, type ColumnMeta } from '@/components/DataTable'
import { TOUCH_ICON_BUTTON, TOUCH_WRAP_BUTTON } from '@/components/touch-control'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { VehicleStatusBadge } from '@/features/fleet/VehicleStatusBadge'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { confirmBlocked, PRESENCE_LOOK, verifiesLoadingTrip, type ConfirmGate } from './presence-view'
import type { PresenceVehicle } from './vehicle-presence-api'

/**
 * Bảng "Xe thuộc công ty" của màn Xe trong kho (`/kho/xe`): Xe · Hiện diện · Khai thác · Ghi nhận gần nhất · thao tác.
 *
 * Hàm ô khai một lần ở mức module (TanStack Table v9 dựng chúng như component — hàm mới là gỡ và gắn lại ô, kể cả nút đang được bấm);
 * phần thay đổi theo thời gian (kho đang chọn, lần xác nhận đang giữ, danh sách đang đọc lại) đi qua context, như bảng người dùng.
 */
type PresenceTableValue = {
  readonly gate: ConfirmGate
  /** Tên kho theo mã, từ danh sách kho được phân công — mã không có tên thì không in mã thô. */
  readonly warehouseNames: ReadonlyMap<number, string>
  readonly onHistory: (vehicle: PresenceVehicle) => void
  readonly onConfirm: (vehicle: PresenceVehicle) => void
}

const PresenceTableContext = createContext<PresenceTableValue | null>(null)

function usePresenceTable(): PresenceTableValue {
  const value = use(PresenceTableContext)
  if (!value) throw new Error('Ô bảng xe trong kho phải nằm trong <PresenceTableContext>')
  return value
}

const helper = createColumnHelper<BaseTableFeatures, PresenceVehicle>()
type Cell = CellContext<BaseTableFeatures, PresenceVehicle, unknown>

function PresenceCell({ vehicle: v }: { vehicle: PresenceVehicle }) {
  const t = useT()
  const { warehouseNames } = usePresenceTable()
  const look = PRESENCE_LOOK[v.presence_status]
  const where = v.current_warehouse_id === null ? null : (v.current_warehouse_name ?? warehouseNames.get(v.current_warehouse_id) ?? null)
  return (
    <span className="flex min-w-0 flex-col items-start gap-1 whitespace-normal">
      <Badge tone={look.tone} dot={look.dot}>{t(`warehouse.presence.status.${v.presence_status}`)}</Badge>
      {where ? <span className="text-caption text-ink-2 break-words">{where}</span> : null}
      {v.active_transfer_status ? (
        <span className="text-caption text-ink-3">
          {t('warehouse.presence.transferStatus', { status: t(v.active_transfer_status === 'REQUESTED' ? 'transfers.REQUESTED' : 'transfers.IN_TRANSIT') })}
        </span>
      ) : null}
      {verifiesLoadingTrip(v) ? (
        <span className="flex items-start gap-1 text-caption text-amber-700">
          <TriangleAlert aria-hidden className="mt-0.5 size-3.5 flex-none" strokeWidth={1.75} />
          {t('warehouse.presence.loadingVerificationHint')}
        </span>
      ) : null}
    </span>
  )
}

function LastSeenCell({ vehicle: v }: { vehicle: PresenceVehicle }) {
  const t = useT()
  const format = useFormat()
  const at = isoFromBackendOrNull(v.observed_at)
  if (!at) return <span className="text-caption text-ink-3">{t('warehouse.presence.notRecorded')}</span>
  return (
    <span className="flex min-w-0 flex-col gap-0.5 whitespace-normal">
      <span className="font-mono text-caption text-ink-1 tabular-nums">{`${format.time(at)} ${format.date(at)}`}</span>
      {v.actor_name ? <span className="text-caption text-ink-3 break-words">{v.actor_name}</span> : null}
    </span>
  )
}

function ActionsCell({ vehicle: v }: { vehicle: PresenceVehicle }) {
  const t = useT()
  const { gate, onHistory, onConfirm } = usePresenceTable()
  const history = t('warehouse.presence.history')
  return (
    <span className="flex items-center justify-end gap-2">
      <Button variant="ghost" size="icon" aria-label={history} title={history} className={TOUCH_ICON_BUTTON} onClick={() => onHistory(v)}>
        <History strokeWidth={1.5} />
      </Button>
      <Button variant="secondary" className={cn(TOUCH_WRAP_BUTTON, 'min-w-0 flex-1 text-left')} disabled={confirmBlocked(v, gate)} onClick={() => onConfirm(v)}>
        {verifiesLoadingTrip(v)
          ? t('warehouse.presence.confirmLoading', { trip: v.loading_trip_code ?? `#${v.loading_trip_id}` })
          : t('warehouse.presence.confirm')}
      </Button>
    </span>
  )
}

const vehicleCell = (info: Cell) => (
  <span className="block font-semibold whitespace-normal break-words text-ink-strong">{info.row.original.license_plate} · {info.row.original.name}</span>
)
const presenceCell = (info: Cell) => <PresenceCell vehicle={info.row.original} />
const operationCell = (info: Cell) => <VehicleStatusBadge status={info.row.original.status} />
const lastSeenCell = (info: Cell) => <LastSeenCell vehicle={info.row.original} />
const actionsCell = (info: Cell) => <ActionsCell vehicle={info.row.original} />

function presenceColumns(t: TFunction) {
  return helper.columns([
    helper.display({ id: 'vehicle', header: t('warehouse.presence.columns.vehicle'), cell: vehicleCell }),
    helper.display({ id: 'presence', header: t('warehouse.presence.columns.presence'), meta: { width: '19%' } satisfies ColumnMeta, cell: presenceCell }),
    helper.display({ id: 'operation', header: t('warehouse.presence.columns.operation'), meta: { width: '200px' } satisfies ColumnMeta, cell: operationCell }),
    helper.display({ id: 'lastSeen', header: t('warehouse.presence.columns.lastSeen'), meta: { width: '160px' } satisfies ColumnMeta, cell: lastSeenCell }),
    helper.display({ id: 'actions', header: t('warehouse.presence.columns.actions'), meta: { width: '330px', align: 'right' } satisfies ColumnMeta, cell: actionsCell }),
  ])
}

/** Bảng xe của một trang (20 xe, máy chủ phân trang và tìm). Bảng hẹp hơn 992 px thì cuộn ngang trong khung, không ép cột. */
export function PresenceTable({ vehicles, ...value }: PresenceTableValue & { vehicles: PresenceVehicle[] }) {
  const t = useT()
  const columns = useMemo(() => presenceColumns(t), [t])
  return (
    <PresenceTableContext value={value}>
      <div className="relative overflow-x-auto">
        <div className="min-w-248">
          <DataTable data={vehicles} columns={columns} getRowId={(row) => String(row.id)} density="spacious" appearance="paper" />
        </div>
      </div>
    </PresenceTableContext>
  )
}
