import { createColumnHelper } from '@tanstack/react-table'
import { useMemo } from 'react'
import { DataTable, type BaseTableFeatures, type ColumnMeta, type DataTablePagination } from '@/components/DataTable'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import type { Formatter } from '@/lib/format'
import type { CreditTransaction, CreditTransactionType } from '@/lib/mock-db'

const helper = createColumnHelper<BaseTableFeatures, CreditTransaction>()
const mono = 'font-mono text-caption text-ink-1 tabular-nums'

/** Chip cho credit vào: cấp và mua (cyan / xanh lá), hoàn là credit quay lại (thông tin). Dùng là việc thường ngày nên chỉ có chữ. */
const TYPE_TONE: Record<Exclude<CreditTransactionType, 'USAGE'>, BadgeTone> = { MONTHLY_GRANT: 'cyan', PURCHASE: 'success', REFUND: 'info' }

/** Số có dấu: cấp, mua, hoàn là "+N"; dùng là "−N" (dấu trừ thật, cùng bề rộng với dấu cộng; gói không giới hạn: 0). */
function signed(format: Formatter, amount: number): string {
  if (amount > 0) return `+${format.integer(amount)}`
  return amount < 0 ? `−${format.integer(-amount)}` : format.integer(0)
}

function columnsOf(t: TFunction, format: Formatter, withNote: boolean) {
  return helper.columns([
    helper.accessor('createdAt', {
      id: 'time',
      header: t('billing.ledger.columns.time'),
      meta: { width: '170px' } satisfies ColumnMeta,
      cell: (info) => <span className="text-ink-1 tabular-nums">{format.date(info.getValue())} {format.time(info.getValue())}</span>,
    }),
    helper.accessor('type', {
      id: 'type',
      header: t('billing.ledger.columns.type'),
      meta: { width: '160px' } satisfies ColumnMeta,
      cell: (info) => {
        const type = info.getValue()
        if (type === 'USAGE') return <span className="text-text-2">{t('billing.ledger.types.USAGE')}</span>
        return <Badge tone={TYPE_TONE[type]}>{t(`billing.ledger.types.${type}`)}</Badge>
      },
    }),
    helper.accessor('amount', {
      id: 'amount',
      header: t('billing.ledger.columns.amount'),
      meta: { align: 'right', width: '120px' } satisfies ColumnMeta,
      cell: (info) => <span className={mono}>{signed(format, info.getValue())}</span>,
    }),
    ...(withNote
      ? [helper.display({
          id: 'note',
          header: t('billing.ledger.columns.note'),
          cell: (info) => <span className="text-ink-2">{noteOf(t, info.row.original)}</span>,
        })]
      : []),
  ])
}

/** Lượt dùng đang giữ, đã trừ hay đã hoàn, kèm mã chuyến (chữ thường: quản trị công ty không mở được chuyến). */
const noteOf = (t: TFunction, { usageStatus, tripId }: CreditTransaction): string =>
  [usageStatus === undefined ? '' : t(`billing.ledger.usage.${usageStatus}`), tripId ?? ''].filter((part) => part !== '').join(' · ')

/**
 * Sổ cái credit của công ty (FE-8-03): mới nhất trước, phân trang theo `useListUrlState` của màn. Tham chiếu (mã giao dịch, mã lần chạy)
 * chỉ ở `title` của dòng; cột Ghi chú chỉ có khi có dòng mang ghi chú.
 */
export function CreditLedgerTable({ rows, pagination }: { rows: CreditTransaction[]; pagination: DataTablePagination }) {
  const t = useT()
  const format = useFormat()
  const withNote = rows.some((row) => noteOf(t, row) !== '')
  const columns = useMemo(() => columnsOf(t, format, withNote), [t, format, withNote])
  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      getRowTitle={(row) => (row.reference === '' ? undefined : t('billing.ledger.reference', { reference: row.reference }))}
      density="roomy"
      appearance="paper"
      pagination={pagination}
      emptyMessage={t('billing.ledger.empty')}
    />
  )
}
