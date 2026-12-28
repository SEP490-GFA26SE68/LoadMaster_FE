import { createColumnHelper } from '@tanstack/react-table'
import { Link } from 'react-router'
import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import type { TFunction } from '@/lib/i18n'
import { ActionCell, ActorCell, DetailsCell, TimeCell } from './audit-cells'
import type { AuditTableRow } from './audit-change'
import { auditActionLook, isRemovalAction } from './audit-look'
import type { AuditLogRow } from './audit-log'

const helper = createColumnHelper<BaseTableFeatures, AuditTableRow>()

/**
 * Cột bảng nhật ký (LM-091, V2): thời điểm (giờ trên, ngày dưới) · người làm (ô chữ tắt, tên, vai trò) · hành động (icon theo nhóm)
 * · đối tượng · chi tiết. Chữ đã dịch sẵn trong `AuditLogRow`; tiêu đề theo ngôn ngữ nên dựng trong component. Ô icon và chữ tắt là
 * `aria-hidden`: tên người làm và tên hành động đã nói đủ. `byTime`: bảng đang sắp theo thời điểm nên các dòng cùng ngày đứng liền
 * nhau và chỉ dòng đầu in ngày; sắp theo cột khác thì dòng nào cũng in.
 */
export function auditColumns(t: TFunction, byTime: boolean) {
  return helper.columns([
    helper.accessor('at', {
      header: t('audit.log.columns.at'),
      enableSorting: true,
      sortDescFirst: true,
      meta: { width: '120px' } satisfies ColumnMeta,
      cell: ({ row, table }) => {
        const rows = table.getRowModel().rows
        const previous = byTime ? rows[rows.findIndex(({ id }) => id === row.id) - 1] : undefined
        return <TimeCell at={row.original.at} previousAt={previous?.original.at} />
      },
    }),
    helper.accessor('actor', {
      header: t('audit.log.columns.actor'),
      meta: { width: '216px' } satisfies ColumnMeta,
      cell: ({ row: { original: row } }) => <ActorCell name={row.actor} initials={row.actorInitials} role={row.actorRoleCode} />,
    }),
    helper.accessor('action', {
      header: t('audit.log.columns.action'),
      meta: { width: '232px' } satisfies ColumnMeta,
      cell: ({ row: { original: row } }) => (
        <ActionCell icon={auditActionLook(row.actionCode).icon} action={row.action} removal={isRemovalAction(row.actionCode)} />
      ),
    }),
    helper.accessor('target', {
      header: t('audit.log.columns.target'),
      // Đủ một dòng cho tên tuyến dài nhất của seed ở 1.366 px (LM-095); chi tiết nhận phần còn lại, tối đa hai dòng
      meta: { width: '360px' } satisfies ColumnMeta,
      cell: (info) => <TargetCell target={info.getValue()} />,
    }),
    helper.accessor('details', {
      header: t('audit.log.columns.details'),
      cell: ({ row: { original: row } }) => <DetailsCell details={row.details} change={row.change} />,
    }),
  ])
}

/**
 * Tên đối tượng trên, mã dưới (hai dòng để tên dài không cắt mất mã — ô tìm tìm theo mã). Còn trang để mở thì tên là liên kết:
 * chuyến, xe, danh sách người dùng lọc đúng người. Khoảng trắng giữa hai dòng chỉ để chữ đọc liền mạch khi chép hoặc đọc máy.
 */
function TargetCell({ target }: { target: AuditLogRow['target'] }) {
  const name = target.label ?? target.id
  return (
    <span className="flex min-w-0 flex-col">
      {target.href ? (
        <Link
          to={target.href}
          className="truncate rounded-sm font-medium text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {name}
        </Link>
      ) : (
        <span className="truncate text-ink-1">{name}</span>
      )}
      {target.label ? <>{' '}<span className="truncate font-mono text-caption text-ink-3">{target.id}</span></> : null}
    </span>
  )
}
