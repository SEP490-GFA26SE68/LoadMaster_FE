import { createColumnHelper } from '@tanstack/react-table'
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { createContext, use } from 'react'
import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import { Button } from '@/components/ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/DropdownMenu'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import { VehicleTypeLimits } from './VehicleTypeLimits'
import type { VehicleTypeRow } from './vehicle-types-api'

/**
 * Bảng của màn Loại xe (LM-104). Ô có trạng thái (menu thao tác) khai **một lần ở cấp module**; phần thay đổi (quyền
 * ghi, hàm thao tác) đi qua context — dựng lại mảng cột sẽ gỡ ô và đóng menu đang mở (AGENTS mục 5, Bảng dữ liệu).
 */
export type VehicleTypesTableValue = {
  readonly canEdit: boolean
  readonly onEdit: (row: VehicleTypeRow) => void
  readonly onDelete: (row: VehicleTypeRow) => void
}

export const VehicleTypesTableContext = createContext<VehicleTypesTableValue | null>(null)

function useVehicleTypesTable(): VehicleTypesTableValue {
  const value = use(VehicleTypesTableContext)
  if (!value) throw new Error('Ô bảng loại xe phải nằm trong <VehicleTypesTableContext>')
  return value
}

const typeHelper = createColumnHelper<BaseTableFeatures, VehicleTypeRow>()
const mono = 'font-mono text-caption text-ink-1 tabular-nums'

function NameCell({ row }: { row: VehicleTypeRow }) {
  return <span className="line-clamp-2 min-w-0 whitespace-normal font-medium text-ink-strong">{row.type.name}</span>
}

function CargoCell({ row }: { row: VehicleTypeRow }) {
  const format = useFormat()
  const { cargoLengthCm, cargoWidthCm, cargoHeightCm } = row.type
  return <span className={mono}>{format.dimensions(cargoLengthCm, cargoWidthCm, cargoHeightCm)}</span>
}

function PayloadCell({ row }: { row: VehicleTypeRow }) {
  const format = useFormat()
  return <span className={mono}>{format.weight(row.type.payloadKg)}</span>
}

function VehiclesCell({ row }: { row: VehicleTypeRow }) {
  const t = useT()
  if (row.vehicles.length === 0) return <span className="text-caption text-ink-3">{t('vehicleTypes.noVehicles')}</span>
  return (
    <span className="line-clamp-2 whitespace-normal text-text-2" title={row.vehicles.map((vehicle) => vehicle.name).join(', ')}>
      {row.vehicles.map((vehicle) => vehicle.name).join(', ')}
    </span>
  )
}

function ActionsCell({ row }: { row: VehicleTypeRow }) {
  const t = useT()
  const { canEdit, onEdit, onDelete } = useVehicleTypesTable()
  if (!canEdit) return null
  const inUse = row.vehicleIds.length
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('vehicleTypes.actions', { name: row.type.name })}>
          <MoreHorizontal strokeWidth={1.5} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuItem onSelect={() => onEdit(row)}>
          <Pencil strokeWidth={1.5} aria-hidden />
          {t('vehicleTypes.edit')}
        </DropdownMenuItem>
        {/* Loại còn gắn xe: kho sẽ từ chối xoá, nên mục mờ đi kèm lý do ngay tại chỗ (LM-092) */}
        <DropdownMenuItem
          tone={inUse > 0 ? undefined : 'danger'}
          disabled={inUse > 0}
          onSelect={() => onDelete(row)}
          className={inUse > 0 ? 'h-auto items-start py-1.5' : undefined}
        >
          <Trash2 strokeWidth={1.5} aria-hidden />
          <span className="flex min-w-0 flex-col">
            <span>{t('vehicleTypes.delete')}</span>
            {inUse > 0 ? <span className="text-caption whitespace-normal text-text-3">{t('vehicleTypes.inUse', { count: inUse })}</span> : null}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function createTypeColumns(t: TFunction) {
  return typeHelper.columns([
    typeHelper.accessor((row) => row.type.name, { id: 'name', header: t('vehicleTypes.columns.name'), enableSorting: true, cell: (info) => <NameCell row={info.row.original} /> }),
    typeHelper.display({ id: 'cargo', header: t('vehicleTypes.columns.cargo'), meta: { align: 'right', width: '200px' } satisfies ColumnMeta, cell: (info) => <CargoCell row={info.row.original} /> }),
    typeHelper.accessor((row) => row.type.payloadKg, { id: 'payload', header: t('vehicleTypes.columns.payload'), enableSorting: true, meta: { align: 'right', width: '130px' } satisfies ColumnMeta, cell: (info) => <PayloadCell row={info.row.original} /> }),
    typeHelper.display({ id: 'limits', header: t('vehicleTypes.columns.limits'), meta: { width: '250px' } satisfies ColumnMeta, cell: (info) => <VehicleTypeLimits {...info.row.original.type} /> }),
    typeHelper.display({ id: 'vehicles', header: t('vehicleTypes.columns.vehicles'), meta: { width: '28%' } satisfies ColumnMeta, cell: (info) => <VehiclesCell row={info.row.original} /> }),
    typeHelper.display({ id: 'actions', header: () => <span className="sr-only">{t('vehicleTypes.columns.actions')}</span>, meta: { align: 'right', width: '64px' } satisfies ColumnMeta, cell: (info) => <ActionsCell row={info.row.original} /> }),
  ])
}
