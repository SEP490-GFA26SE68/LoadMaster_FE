import {
  constructSortFn,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  type RowData,
  type TableOptions,
} from '@tanstack/react-table'
import { compareText } from '@/lib/list-filter'

/** Tính năng và kiểu cột của `DataTable`; màn vẫn import từ `@/components/DataTable`. */

/** Chữ theo thứ tự tiếng Việt, số trong chuỗi theo giá trị — thay hai hàm so chữ mặc định vốn so mã Unicode (Đ sau Z). */
const sortFn_vietnamese = constructSortFn({
  resolveDataValue: (value) => (typeof value === 'string' ? value : value == null ? '' : String(value)),
  sort: (a: string, b: string) => compareText(a, b),
})

/** Tính năng mọi `DataTable` đăng ký. Cột của màn khai bằng `createColumnHelper<BaseTableFeatures, Row>()`. */
export const baseTableFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { text: sortFn_vietnamese, alphanumeric: sortFn_vietnamese },
})

export type BaseTableFeatures = typeof baseTableFeatures

/** Kiểu mảng cột lấy thẳng từ options của useTable, tránh tự dựng generic. */
export type DataTableColumns<TData extends RowData> = TableOptions<
  BaseTableFeatures,
  TData
>['columns']

export type ColumnMeta = {
  align?: 'left' | 'right' | 'center'
  /** Chiều rộng cố định, ví dụ '130px' */
  width?: string
}
