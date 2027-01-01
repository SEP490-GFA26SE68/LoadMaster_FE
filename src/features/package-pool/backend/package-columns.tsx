import { createColumnHelper, type CellContext } from '@tanstack/react-table'
import { createContext, use } from 'react'

import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import { Badge, type BadgeDot, type BadgeTone } from '@/components/ui/Badge'
import { useFormat, useT, type TFunction } from '@/lib/i18n'

import { HandlingClassLabel } from '../HandlingClassLabel'
import { None } from '../package-look'
import { PackageGlyph } from '../PackageGlyph'
import { packageStatusLabel } from './package-status'
import type { CargoPackageRow } from './packages-list'

export type PackageTableState = {
  readonly openId: string | null
  readonly onOpen: (id: string) => void
  readonly panelId: string
}

export const PackageTableContext = createContext<PackageTableState | null>(null)

function useTableState(): PackageTableState {
  const value = use(PackageTableContext)
  if (!value) throw new Error('PackageTableContext is missing')
  return value
}

export function packageOpenButtonId(id: string) {
  return `package-open-${id}`
}

const helper = createColumnHelper<BaseTableFeatures, CargoPackageRow>()
type Cell<TValue> = CellContext<BaseTableFeatures, CargoPackageRow, TValue>

/** Mã kiện là nút mở panel chi tiết; mã của khách chỉ in khi khác mã kiện. */
function CodeCell({ row }: { row: CargoPackageRow }) {
  const { openId, onOpen, panelId } = useTableState()
  const open = row.id === openId
  const code = row.packageCode || `PKG-${row.id}`

  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <PackageGlyph lengthCm={row.lengthCm} widthCm={row.widthCm} heightCm={row.heightCm} handlingClass={row.handlingClass} />
      <span className="flex min-w-0 flex-col items-start whitespace-normal">
        <button
          type="button"
          id={packageOpenButtonId(row.id)}
          title={code}
          aria-pressed={open}
          aria-controls={open ? panelId : undefined}
          onClick={(event) => {
            event.stopPropagation()
            onOpen(row.id)
          }}
          className="max-w-full cursor-pointer truncate rounded-sm text-left font-mono text-body font-medium text-ink-strong hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {code}
        </button>
        {row.customerPackageCode && row.customerPackageCode !== code ? (
          <span title={row.customerPackageCode} className="max-w-full truncate font-mono text-caption text-ink-3">{row.customerPackageCode}</span>
        ) : null}
      </span>
    </span>
  )
}

/** "Đã nhập" là trạng thái thường của kiện trong kho nên chỉ là chữ; kiện đã đi tiếp mới mang chip theo màu của giai đoạn. */
const STATUS: Record<Exclude<CargoPackageRow['status'], 'PENDING'>, { tone: BadgeTone; dot: BadgeDot }> = {
  PLANNED: { tone: 'cyan', dot: 'solid' },
  LOADED: { tone: 'azure', dot: 'ring' },
  DELIVERED: { tone: 'success', dot: 'solid' },
  RETURNED: { tone: 'warning', dot: 'solid' },
  CANCELLED: { tone: 'danger', dot: 'solid' },
}

export function PackageStatusCell({ status }: { status: CargoPackageRow['status'] }) {
  const t = useT()
  const label = packageStatusLabel(status, t)
  if (status === 'PENDING') return <span className="text-text-2">{label}</span>
  return <Badge tone={STATUS[status].tone} dot={STATUS[status].dot}>{label}</Badge>
}

/** Khách của yêu cầu giao đang giữ kiện, kèm số kiện kho đã nhận trên số kiện khách khai. */
function CustomerCell({ row }: { row: CargoPackageRow }) {
  const t = useT()
  if (!row.deliveryRequirementId) return <None />

  const received = row.receivedPackageCount
  const expected = row.expectedPackageCount
  const over = received != null && expected != null && received > expected

  return (
    <span className="flex min-w-0 flex-col whitespace-normal">
      <span className="line-clamp-1 font-medium text-ink-strong">{row.customerName || t('sourcing.server.noCustomerName')}</span>
      {received != null && expected != null ? (
        <span className={over ? 'text-caption font-semibold text-warning' : 'text-caption text-ink-3'}>
          {t('sourcing.server.receivedOf', { received, expected })}
          {over ? t('sourcing.server.overExpected') : ''}
        </span>
      ) : null}
    </span>
  )
}

function TypeCell({ row }: { row: CargoPackageRow }) {
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
      {row.type ? <span title={row.type.name} className="line-clamp-1 text-ink-1">{row.type.name}</span> : null}
      <HandlingClassLabel handlingClass={row.handlingClass} />
    </span>
  )
}

function DimensionsCell({ row }: { row: CargoPackageRow }) {
  const format = useFormat()
  return <span className="font-mono text-caption text-ink-1 tabular-nums">{format.dimensions(row.lengthCm, row.widthCm, row.heightCm)}</span>
}

function WeightCell({ value }: { value: number }) {
  const format = useFormat()
  return <span className="font-mono text-caption text-ink-1 tabular-nums">{format.weight(value)}</span>
}

const codeCell = (info: Cell<string>) => <CodeCell row={info.row.original} />
const statusCell = (info: Cell<CargoPackageRow['status']>) => <PackageStatusCell status={info.getValue()} />
const customerCell = (info: Cell<unknown>) => <CustomerCell row={info.row.original} />
const typeCell = (info: Cell<unknown>) => <TypeCell row={info.row.original} />
const dimensionsCell = (info: Cell<unknown>) => <DimensionsCell row={info.row.original} />
const weightCell = (info: Cell<number>) => <WeightCell value={info.getValue()} />
const destinationCell = (info: Cell<string>) => <span className="line-clamp-2 whitespace-normal text-ink-1">{info.getValue()}</span>

/**
 * Cột bảng kiện của máy chủ. Tổng các cột cố định (kể cả ô chọn) dưới 970 px để cột Điểm đến còn chỗ ở màn 1.180 px mà bảng không cuộn
 * ngang; panel chi tiết đang mở thì bỏ kích thước và khối lượng vì panel đã có.
 */
export function packageColumns(t: TFunction, { panelOpen }: { panelOpen: boolean }) {
  return helper.columns([
    helper.accessor('packageCode', { id: 'code', header: t('sourcing.packages.columns.code'), enableSorting: true, meta: { width: '190px' } satisfies ColumnMeta, cell: codeCell }),
    helper.accessor('status', { header: t('sourcing.packages.columns.status'), meta: { width: '146px' } satisfies ColumnMeta, cell: statusCell }),
    helper.display({ id: 'deliveryRequirement', header: t('sourcing.server.customerColumn'), meta: { width: '156px' } satisfies ColumnMeta, cell: customerCell }),
    helper.display({ id: 'packageType', header: t('sourcing.server.typeColumn'), meta: { width: '140px' } satisfies ColumnMeta, cell: typeCell }),
    ...(panelOpen ? [] : [
      helper.display({ id: 'dimensions', header: t('sourcing.packages.columns.dimensions'), meta: { width: '162px' } satisfies ColumnMeta, cell: dimensionsCell }),
      helper.accessor('weightKg', { id: 'weight', header: t('sourcing.packages.columns.weight'), enableSorting: true, meta: { width: '128px', align: 'right' } satisfies ColumnMeta, cell: weightCell }),
    ]),
    helper.accessor('destination', { header: t('sourcing.packages.columns.destination'), enableSorting: true, cell: destinationCell }),
  ])
}
