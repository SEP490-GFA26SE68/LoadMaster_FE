import {
  functionalUpdate,
  useTable,
  type RowData,
  type SortingState,
  type Updater,
} from '@tanstack/react-table'
import { useMemo } from 'react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { baseTableFeatures, type ColumnMeta, type DataTableColumns } from './data-table-features'
import { ALIGN, APPEARANCE, CELL_PADDING, ROW_HEIGHT, TOUCH_ROW_HEIGHT } from './data-table-styles'
import { NoMatchRow, SortHeader } from './DataTableParts'
import { clampPageIndex, needsPager, PaginationFooter, type DataTablePagination } from './DataTablePagination'
import { useRowsFade } from './useRowsFade'

/**
 * Bảng dữ liệu dùng chung (AGENTS.md mục 5).
 * Chiều cao dòng cố định, tiêu đề dính khi cuộn, không kẻ sọc xen kẽ,
 * phân tách bằng đường 1px. Cột số căn phải dùng mono — khai báo qua
 * `meta.align` trên từng cột.
 *
 * Sắp xếp và phân trang (LM-085, D-52) là tính năng TanStack Table v9 đăng ký sẵn nhưng chỉ chạy khi màn bật:
 * - Sắp xếp: cột khai `enableSorting: true` (cột khác không bấm được); thứ tự do màn giữ qua `sorting` + `onSortingChange`,
 *   không truyền thì bảng tự giữ. Một cột mỗi lần, bấm lại đảo chiều, không có trạng thái "bỏ sắp xếp".
 *   Chữ sắp theo tiếng Việt; cột ngày muốn bấm lần đầu là mới nhất trước thì khai `sortDescFirst: true`.
 * - Phân trang: truyền `pagination`; vắng thì hiện mọi dòng như cũ. Danh sách ngắn hơn cỡ trang nhỏ nhất không có chân bảng (`needsPager`).
 * - Lọc: màn tự lọc `data` (`@/lib/list-filter`) rồi truyền `isFiltering` để bảng rỗng nói "không có kết quả khớp".
 * - Đọc lại từ máy chủ (đổi trang, lọc, sắp xếp): truyền `isRefreshing` để dòng cũ ở lại, mờ và không bấm được, tới khi có dòng mới.
 */

export { baseTableFeatures, type BaseTableFeatures, type ColumnMeta, type DataTableColumns } from './data-table-features'
export type { DataTablePagination }

/** Không cột nào sắp xếp được trừ khi màn khai `enableSorting: true` (TanStack mặc định bật cho mọi cột). */
const SORTING_OFF_BY_DEFAULT = { enableSorting: false }

type SortingProps =
  | { sorting: SortingState; onSortingChange: (sorting: SortingState) => void }
  | { sorting?: undefined; onSortingChange?: undefined }

type DataTableProps<TData extends RowData> = SortingProps & {
  data: TData[]
  columns: DataTableColumns<TData>
  density?: keyof typeof ROW_HEIGHT
  appearance?: keyof typeof APPEARANCE
  cellPadding?: keyof typeof CELL_PADDING
  /** Hàng 56px cho tablet tại kho */
  touch?: boolean
  onRowClick?: (row: TData) => void
  /** Khoá dòng theo mã thay vì vị trí: lọc/sắp xếp không gỡ hay tráo trạng thái của dòng (menu thao tác đang mở). Chỉ truyền khi mã
   * chắc chắn duy nhất — kiện có thể trùng mã khi dữ liệu còn lỗi. */
  getRowId?: (row: TData) => string
  /** Đánh dấu hàng đang chọn — nền primary-bg */
  isRowSelected?: (row: TData) => boolean
  /** Thêm class tuỳ chỉnh cho từng dòng (ví dụ: làm nổi bật tài khoản chủ công ty). */
  getRowClassName?: (row: TData) => string | undefined | false
  /** Chữ hiện khi rê chuột lên dòng (mã nội bộ không đáng một cột). */
  getRowTitle?: (row: TData) => string | undefined
  /** Bảng rỗng vì chưa có dữ liệu. */
  emptyMessage?: string
  /** Phân trang ở chân bảng: 25/50/100 dòng, "x–y / n", trước/sau. Vắng thì hiện mọi dòng. */
  pagination?: DataTablePagination
  /** Bật khi dữ liệu đã được phân trang từ BE; `totalRows` là tổng số bản ghi BE trả về. */
  serverPagination?: boolean
  /** Explicit opt-in only when the caller sends sorting to the server. Never sorts the supplied page locally. */
  serverSorting?: boolean
  totalRows?: number
  /** Màn đang tìm/lọc (`list.isFiltering`): bảng rỗng thì nói không có kết quả khớp, kèm nút xoá lọc. */
  isFiltering?: boolean
  onClearFilters?: () => void
  /** Thay câu "Không có kết quả khớp bộ lọc". */
  noMatchMessage?: string
  /** Dòng trên màn là của lần đọc trước (`query.isPlaceholderData`), không phải mọi lần đọc ngầm. */
  isRefreshing?: boolean
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  density = 'compact',
  appearance = 'default',
  cellPadding = 'normal',
  touch = false,
  onRowClick,
  getRowId,
  isRowSelected,
  getRowClassName, getRowTitle,
  emptyMessage,
  sorting,
  onSortingChange,
  pagination,
  serverPagination = false,
  serverSorting = false,
  totalRows,
  isFiltering = false,
  onClearFilters,
  noMatchMessage,
  isRefreshing = false,
}: DataTableProps<TData>) {
  const t = useT()
  const serverSortEnabled = serverSorting && sorting !== undefined && onSortingChange !== undefined
  // Số dòng thực tế của trang hiện tại
  const visibleRowCount = data.length

  // Tổng số bản ghi để phân trang
  const rowCount = serverPagination ? (totalRows ?? data.length) : data.length
  const pageIndex = pagination ? clampPageIndex(pagination.pageIndex, rowCount, pagination.pageSize) : 0
  const pageSize = pagination?.pageSize
  const page = useMemo(
    () => (pageSize === undefined ? undefined : { pageIndex, pageSize }),
    [pageIndex, pageSize],
  )
  // Chỉ gắn khi màn giữ thứ tự: gắn `undefined` sẽ đè hàm ghi state mặc định và bảng tự giữ không sắp được nữa.
  const controlledSorting = sorting && onSortingChange
    ? { onSortingChange: (updater: Updater<SortingState>) => onSortingChange(functionalUpdate(updater, sorting)) }
    : {}

  const table = useTable({
    features: baseTableFeatures,
    columns,
    data,
    defaultColumn: SORTING_OFF_BY_DEFAULT,

    manualSorting: serverPagination,
    enableSorting: !serverPagination || serverSortEnabled,
    enableMultiSort: false,
    enableSortingRemoval: false,
    autoResetPageIndex: false,

    manualPagination:
      serverPagination || page === undefined,

    ...(serverPagination
      ? { rowCount }
      : {}),

    state: {
      ...(sorting ? { sorting } : {}),
      ...(page ? { pagination: page } : {}),
    },

    ...controlledSorting,
    ...(getRowId ? { getRowId } : {}),
  })
  const { rows } = table.getRowModel()
  const bodyRef = useRowsFade(rows, getRowId !== undefined)
  const rowHeight = touch ? TOUCH_ROW_HEIGHT : ROW_HEIGHT[density]
  const look = APPEARANCE[appearance]
  const padX = look.padX ?? CELL_PADDING[cellPadding]

  if (
    visibleRowCount === 0 &&
    !isFiltering &&
    (!serverPagination || rowCount === 0)
  ) {
    return (
      <div className="flex h-24 items-center justify-center text-body text-text-3">
        {emptyMessage ?? t('common.noData')}
      </div>
    )
  }

  return (
    <>
      <table aria-busy={isRefreshing || undefined} className="w-full table-fixed border-collapse">
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const meta = header.column.columnDef.meta as ColumnMeta | undefined
                const align = meta?.align ?? 'left'
                const sorted = header.column.getCanSort() ? header.column.getIsSorted() : false
                return (
                  <th
                    key={header.id}
                    aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    style={meta?.width ? { width: meta.width } : undefined}
                    className={cn(
                      'sticky top-0 z-10 border-b border-border',
                      look.head,
                      padX,
                      'text-caption',
                      ALIGN[align],
                    )}
                  >
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <SortHeader direction={sorted} align={align} onToggle={header.column.getToggleSortingHandler()}>
                        <table.FlexRender header={header} />
                      </SortHeader>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody
          ref={bodyRef}
          inert={isRefreshing}
          className={cn('transition-opacity duration-(--dur-fast) ease-standard', isRefreshing && 'opacity-50 delay-150')}
        >
          {visibleRowCount === 0 ? (
            <NoMatchRow columnCount={table.getAllLeafColumns().length} message={noMatchMessage} onClear={onClearFilters} />
          ) : rows.map((row) => {
            const selected = isRowSelected?.(row.original) ?? false
            return (
              <tr
                key={row.id} title={getRowTitle?.(row.original)}
                onClick={onRowClick && !isRefreshing ? () => onRowClick(row.original) : undefined}
                className={cn(
                  rowHeight,
                  selected ? 'bg-primary-bg' : 'hover:bg-surface',
                  onRowClick && 'cursor-pointer',
                  getRowClassName?.(row.original),
                )}
              >
                {row.getAllCells().map((cell) => {
                  const meta = cell.column.columnDef.meta as ColumnMeta | undefined
                  return (
                    <td
                      key={cell.id}
                      className={cn(
                        rowHeight,
                        'border-b border-border text-body whitespace-nowrap',
                        padX,
                        ALIGN[meta?.align ?? 'left'],
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      {pagination && needsPager(rowCount, pagination.pageSize, isFiltering) ? (
        <PaginationFooter
          {...pagination}
          pageIndex={pageIndex}
          rowCount={rowCount}
        />
      ) : null}
    </>
  )
}
