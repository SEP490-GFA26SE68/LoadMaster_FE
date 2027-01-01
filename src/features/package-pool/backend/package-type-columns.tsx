
import { createColumnHelper, type CellContext } from '@tanstack/react-table'
import { Pencil, Trash2 } from 'lucide-react'
import { createContext, use } from 'react'

import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import { TOUCH_ICON_BUTTON } from '@/components/touch-control'
import { Button } from '@/components/ui/Button'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import { topLoadText } from '@/lib/top-load-text'

import { FragileTag } from '../package-type-columns'
import { PackageGlyph } from '../PackageGlyph'
import type { PackageType } from './package-types-api'

/**
 * Một dòng danh mục loại kiện.
 * Dữ liệu lấy trực tiếp từ BE.
 */
export type PackageTypeRow = PackageType

export const PackageTypeActionsContext = createContext<{
  onEdit: (row: PackageTypeRow) => void
  onDelete: (row: PackageTypeRow) => void
} | null>(null)

const helper = createColumnHelper<
  BaseTableFeatures,
  PackageTypeRow
>()

type Cell<TValue> = CellContext<
  BaseTableFeatures,
  PackageTypeRow,
  TValue
>

const mono = 'font-mono text-caption text-ink-1 tabular-nums'

function NameCell({ row }: { row: PackageTypeRow }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <PackageGlyph lengthCm={row.lengthCm} widthCm={row.widthCm} heightCm={row.heightCm} />
      <span className="flex min-w-0 flex-col whitespace-normal">
        <span className="line-clamp-2 font-medium text-ink-strong">
          {row.name}
        </span>

        <span className="flex items-center gap-2">
          {row.typeCode ? <span className="font-mono text-caption text-ink-3">{row.typeCode}</span> : null}
          {row.isFragile ? <FragileTag /> : null}
        </span>
      </span>
    </span>
  )
}

function MeasureCell({ row }: { row: PackageTypeRow }) {
  const format = useFormat()

  return (
    <span className={mono}>
      {format.dimensions(
        row.lengthCm,
        row.widthCm,
        row.heightCm,
      )}
    </span>
  )
}

function WeightCell({ value }: { value: number }) {
  const format = useFormat()

  return (
    <span className={mono}>
      {format.weight(value)}
    </span>
  )
}

/**
 * Hướng đặt được phép. Máy chủ lưu ba công tắc trục; chỉ còn trục đứng (Z) thì kiện chỉ quay được trên mặt sàn, tức luôn giữ mặt trên ở trên.
 */
function rotationOf(row: PackageTypeRow): 'any' | 'upright' | 'none' {
  if (!row.rotationAllowed || !(row.allowRotateX || row.allowRotateY || row.allowRotateZ)) return 'none'
  return row.allowRotateX || row.allowRotateY ? 'any' : 'upright'
}

function HandlingCell({ row }: { row: PackageTypeRow }) {
  const t = useT()
  return <span className="whitespace-normal text-ink-1">{t(`sourcing.packageTypes.rotation.${rotationOf(row)}`)}</span>
}

function StackCell({ row }: { row: PackageTypeRow }) {
  const t = useT()
  const format = useFormat()

  return (
    <span className="whitespace-normal text-ink-1">
      {topLoadText(row.isFragile ? 0 : row.maxStackWeightKg, t, format)}
    </span>
  )
}

function ActionsCell({ row }: { row: PackageTypeRow }) {
  const t = useT()
  const actions = use(PackageTypeActionsContext)

  if (!actions) return null

  return (
    <span className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        className={TOUCH_ICON_BUTTON}
        aria-label={t('sourcing.packageTypes.edit', { name: row.name })}
        onClick={() => actions.onEdit(row)}
      >
        <Pencil strokeWidth={1.5} />
      </Button>

      <Button
        variant="ghost"
        size="icon"
        className={TOUCH_ICON_BUTTON}
        aria-label={t('sourcing.packageTypes.delete', { name: row.name })}
        onClick={() => actions.onDelete(row)}
      >
        <Trash2 strokeWidth={1.5} />
      </Button>
    </span>
  )
}

function ActionsHeader() {
  const t = useT()

  return (
    <span className="sr-only">
      {t('sourcing.packageTypes.columns.actions')}
    </span>
  )
}

const nameCell = (info: Cell<string>) => (
  <NameCell row={info.row.original} />
)

const measureCell = (info: Cell<number>) => (
  <MeasureCell row={info.row.original} />
)

const weightCell = (info: Cell<number>) => (
  <WeightCell value={info.getValue()} />
)

const handlingCell = (info: Cell<unknown>) => (
  <HandlingCell row={info.row.original} />
)

const stackCell = (info: Cell<unknown>) => (
  <StackCell row={info.row.original} />
)

const actionsCell = (info: Cell<unknown>) => (
  <ActionsCell row={info.row.original} />
)

const actionsHeader = () => <ActionsHeader />

/**
 * Cột danh mục loại kiện.
 * canEdit = false sẽ ẩn cột thao tác.
 */
export function packageTypeColumns(
  t: TFunction,
  canEdit: boolean,
) {
  return helper.columns([
    helper.accessor('name', {
      header: t('sourcing.packageTypes.columns.name'),
      enableSorting: true,
      cell: nameCell,
    }),

    helper.accessor('lengthCm', {
      header: t('sourcing.packageTypes.columns.dimensions'),
      meta: { align: 'right', width: '190px' } satisfies ColumnMeta,
      cell: measureCell,
    }),

    helper.accessor('weightKg', {
      header: t('sourcing.packageTypes.columns.weight'),
      enableSorting: true,
      meta: { align: 'right', width: '130px' } satisfies ColumnMeta,
      cell: weightCell,
    }),

    helper.display({
      id: 'handling',
      header: t('sourcing.packageTypes.columns.handling'),
      meta: { width: '170px' } satisfies ColumnMeta,
      cell: handlingCell,
    }),

    helper.display({
      id: 'stack',
      header: t('sourcing.packageTypes.columns.stack'),
      meta: { width: '180px' } satisfies ColumnMeta,
      cell: stackCell,
    }),

    ...(canEdit
      ? [
          helper.display({
            id: 'actions',
            header: actionsHeader,
            meta: {
              width: '136px',
              align: 'right',
            } satisfies ColumnMeta,
            cell: actionsCell,
          }),
        ]
      : []),
  ])
}
