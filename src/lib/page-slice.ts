/**
 * Chia một danh sách đã có đủ trong máy thành trang (màn kho, tài xế: chuyến hàng trăm kiện, mỗi trang 10 kiện) — thuần, không React.
 * Trang xin vượt quá trang cuối (danh sách vừa ngắn lại vì kiện đã soạn / đã dỡ rời danh sách) thì về trang cuối; danh sách rỗng là trang 1.
 */
export const PAGE_SIZE = 10

export type PageSlice<T> = {
  readonly items: readonly T[]
  /** Trang đang xem, đếm từ 1, đã kẹp trong [1, pages] */
  readonly page: number
  readonly pages: number
  /** Vị trí (đếm từ 1) của kiện đầu và cuối trang; 0 khi danh sách rỗng */
  readonly from: number
  readonly to: number
  readonly total: number
}

export function pageSlice<T>(list: readonly T[], requested: number, size = PAGE_SIZE): PageSlice<T> {
  const total = list.length
  const pages = Math.max(1, Math.ceil(total / size))
  const page = Math.min(Math.max(1, Math.floor(requested) || 1), pages)
  const start = (page - 1) * size
  const items = list.slice(start, start + size)
  return { items, page, pages, from: total === 0 ? 0 : start + 1, to: start + items.length, total }
}

/** Trang chứa phần tử thứ `index` (đếm từ 0) — để mở đúng trang của kiện đang xếp / vừa dỡ. */
export function pageOfIndex(index: number, size = PAGE_SIZE): number {
  return index < 0 ? 1 : Math.floor(index / size) + 1
}
