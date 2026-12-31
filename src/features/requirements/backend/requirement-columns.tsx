import { createColumnHelper, type CellContext } from '@tanstack/react-table'
import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import { addressBesideName } from '@/lib/stop-address'
import { DeadlineCell } from '../DeadlineCell'
import type { RequirementRow } from './requirements-api'
import { REQUIREMENT_PRIORITY_ORDER, REQUIREMENT_STATUS_ORDER } from './requirement-list'
import { RequirementPriorityTag, RequirementStatusBadge } from '../requirement-look'
import { RequirementRowMenu } from './RequirementRowMenu'
import { useRequirementsTable } from './requirements-table-context'

const helper = createColumnHelper<BaseTableFeatures, RequirementRow>()
type Cell<TValue> = CellContext<BaseTableFeatures, RequirementRow, TValue>

const FOCUS = 'rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

/*
 * Hàm `cell` khai ở mức module: TanStack Table v9 dựng ô như component, hàm mới là gỡ và gắn lại ô — kể cả menu thao tác đang mở
 * (AGENTS mục 5). Phần thay đổi (quyền, thao tác) đọc qua `RequirementsTableContext`.
 */

/**
 * Tên khách là nút mở chi tiết, dưới là điểm đến (tên điểm trùng địa chỉ thì in một lần). Mã số của máy chủ chỉ nằm trong tên truy cập;
 * chưa có tên khách thì tên điểm đến đứng đầu.
 */
function RequirementCell({ row }: { row: RequirementRow }) {
  const t = useT()
  const { onAction } = useRequirementsTable()
  const { id, customerName, destinationName, address } = row.requirement
  const title = customerName ?? destinationName
  const rest = [destinationName, addressBesideName(destinationName, address)]
    .map((text) => addressBesideName(title, text)).filter((text) => text !== null).join(' · ')
  return (
    <span className="flex min-w-0 flex-col items-start whitespace-normal">
      <button
        type="button"
        aria-label={t('requirements.server.open', { id, name: title })}
        onClick={() => onAction('view', row)}
        className={`cursor-pointer text-left font-medium text-ink-strong hover:text-primary ${FOCUS}`}
      >
        <span className="line-clamp-1">{title}</span>
      </button>
      {rest === '' ? null : <span title={rest} className="line-clamp-1 text-small text-ink-3">{rest}</span>}
    </span>
  )
}

/**
 * Máy chủ không có trạng thái "đã giao" của yêu cầu: xe đã chạy thì yêu cầu ở mãi `IN_TRIP`, kể cả khi giao xong. Vì vậy chỉ nói còn /
 * quá hạn tới lúc xe xuất phát — nói tiếp sau đó là báo quá hạn cho hàng đã giao.
 */
function RowDeadline({ row }: { row: RequirementRow }) {
  const { nowMs } = useRequirementsTable()
  const { deadline, status } = row.requirement
  return <DeadlineCell deadline={deadline} delivered={status === 'IN_TRIP'} nowMs={nowMs} />
}

function PackagesCell({ row }: { row: RequirementRow }) {
  const format = useFormat()
  const t = useT()

  const received = row.requirement.receivedPackageCount
    ?? row.packages.length

  const expected = row.requirement.expectedPackageCount

  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-ink-1">
        {expected == null
          ? t('requirements.server.received', { received })
          : t('requirements.server.receivedOf', { received, expected })}
      </span>

      {row.packages.length > 0 ? (
        <span className="font-mono text-caption text-ink-3 tabular-nums">
          {format.weight(row.totalKg)}
        </span>
      ) : null}
    </span>
  )
}


/** Chip trạng thái; yêu cầu đã vào chuyến thì dòng dưới là mã chuyến, bấm mở chuyến. */
function StatusCell({ row }: { row: RequirementRow }) {
  const t = useT()
  const { onAction } = useRequirementsTable()
  const { tripCode } = row.requirement
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5">
      <RequirementStatusBadge status={row.status} />
      {tripCode ? (
        <button
          type="button"
          onClick={() => onAction('viewTrip', row)}
          className={`cursor-pointer font-mono text-caption font-medium text-primary hover:text-primary-hover ${FOCUS}`}
          title={t('requirements.server.viewTrip', { code: tripCode })}
        >
          {tripCode}
        </button>
      ) : null}
    </span>
  )
}

function ActionsHeader() {
  const t = useT()
  return <span className="sr-only">{t('requirements.columns.actions')}</span>
}

const requirementCell = (info: Cell<string>) => <RequirementCell row={info.row.original} />

const deadlineCell = (info: Cell<string>) => <RowDeadline row={info.row.original} />
const priorityCell = (info: Cell<number>) => <RequirementPriorityTag priority={info.row.original.requirement.priority} />
const packagesCell = (info: Cell<number>) => <PackagesCell row={info.row.original} />
const statusCell = (info: Cell<number>) => <StatusCell row={info.row.original} />
const actionsCell = (info: Cell<unknown>) => <RequirementRowMenu row={info.row.original} />

/**
 * Cột bảng yêu cầu giao của máy chủ: Khách hàng · điểm đến (máy chủ sắp theo điểm đến) · Hạn giao · Ưu tiên · Kiện (đã nhận / dự kiến,
 * khối lượng) · Trạng thái (kèm mã chuyến) · menu. Mọi cột sắp xếp được; hạn so theo thời điểm, ưu tiên từ thấp tới khẩn, trạng thái theo vòng đời. Dựng lại khi đổi ngôn ngữ; hàm ô giữ nguyên.
 */
export function requirementColumns(t: TFunction) {
  return helper.columns([
    helper.accessor((row) => row.requirement.destinationName, { id: 'destination', header: t('requirements.server.customerColumn'), enableSorting: true, cell: requirementCell }),
    helper.accessor((row) => row.requirement.deadline, { id: 'deadline', header: t('requirements.columns.deadline'), enableSorting: true, sortDescFirst: false, meta: { width: '152px' } satisfies ColumnMeta, cell: deadlineCell }),
    helper.accessor((row) => REQUIREMENT_PRIORITY_ORDER.indexOf(row.requirement.priority), { id: 'priority', header: t('requirements.columns.priority'), enableSorting: true, meta: { width: '120px' } satisfies ColumnMeta, cell: priorityCell }),
    helper.accessor(
      (row) => row.requirement.receivedPackageCount ?? row.packages.length,
      { id: 'packages', header: t('requirements.columns.packages'), enableSorting: true, meta: { width: '110px' } satisfies ColumnMeta, cell: packagesCell }),
    helper.accessor((row) => REQUIREMENT_STATUS_ORDER.indexOf(row.status), { id: 'status', header: t('requirements.columns.status'), enableSorting: true, sortDescFirst: false, meta: { width: '184px' } satisfies ColumnMeta, cell: statusCell }),
    helper.display({ id: 'actions', header: ActionsHeader, meta: { width: '56px', align: 'right' } satisfies ColumnMeta, cell: actionsCell }),
  ])
}
