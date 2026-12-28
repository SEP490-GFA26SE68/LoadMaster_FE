import { createColumnHelper } from '@tanstack/react-table'
import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import type { TFunction } from '@/lib/i18n'
import { ActionCell, ActorCell, DetailsCell, TimeCell } from './audit-cells'
import type { ServerAuditRow } from './server-audit-rows'

const helper = createColumnHelper<BaseTableFeatures, ServerAuditRow>()

/**
 * Cột của Nhật ký máy chủ: cùng ô với bảng kho mẫu (giờ · người làm · hành động · đối tượng · chi tiết), thêm cột Công ty cho quản
 * trị hệ thống. Máy chủ sắp sẵn mới nhất trước và phân trang nên không cột nào sắp xếp được, và các dòng cùng ngày luôn đứng liền
 * nhau: chỉ dòng đầu in ngày. Đối tượng không là liên kết.
 */
export function serverAuditColumns(t: TFunction, withCompany: boolean) {
  return helper.columns([
    helper.accessor('at', {
      header: t('audit.log.columns.at'),
      meta: { width: '120px' } satisfies ColumnMeta,
      cell: ({ row, table }) => {
        const rows = table.getRowModel().rows
        const previous = rows[rows.findIndex(({ id }) => id === row.id) - 1]
        return <TimeCell at={row.original.at} previousAt={previous?.original.at} />
      },
    }),
    helper.accessor('actor', {
      header: t('audit.log.columns.actor'),
      meta: { width: '216px' } satisfies ColumnMeta,
      cell: ({ row: { original: row } }) => <ActorCell name={row.actor} initials={row.actorInitials} role={row.actorRole} />,
    }),
    ...(withCompany ? [helper.accessor('company', {
      header: t('audit.log.company'),
      meta: { width: '180px' } satisfies ColumnMeta,
      cell: (info) => <span className="line-clamp-2 whitespace-normal text-ink-1">{info.getValue()}</span>,
    })] : []),
    helper.accessor('action', {
      header: t('audit.log.columns.action'),
      meta: { width: '232px' } satisfies ColumnMeta,
      cell: ({ row: { original: row } }) => <ActionCell icon={row.icon} action={row.action} removal={row.removal} />,
    }),
    helper.accessor('target', {
      header: t('audit.log.columns.target'),
      meta: { width: '200px' } satisfies ColumnMeta,
      cell: (info) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-ink-1">{info.getValue()}</span>
          {info.row.original.targetRef ? <>{' '}<span className="font-mono text-caption text-ink-3">{info.row.original.targetRef}</span></> : null}
        </span>
      ),
    }),
    helper.accessor('details', {
      header: t('audit.log.columns.details'),
      cell: ({ row: { original: row } }) => <DetailsCell details={row.details} change={row.change} />,
    }),
  ])
}
