import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { PAGE_SIZE, pageOfIndex, pageSlice, type PageSlice } from '@/lib/page-slice'

type Follow<T> = {
  readonly keyOf: (item: T) => string
  readonly stateOf: (item: T) => string
}

function statesOf<T>(list: readonly T[], { keyOf, stateOf }: Follow<T>): ReadonlyMap<string, string> {
  return new Map(list.map((item) => [keyOf(item), stateOf(item)]))
}

/**
 * Trang đang xem của một danh sách kiện (màn kho soạn / xếp, tài xế dỡ). Danh sách ngắn lại thì trang tự kẹp về trang cuối.
 * Có `follow` thì dòng vừa đổi trạng thái kéo danh sách về trang của nó.
 */
export function usePageSlice<T>(list: readonly T[], follow?: Follow<T>, size = PAGE_SIZE): PageSlice<T> & { readonly setPage: (page: number) => void } {
  const [page, setPage] = useState(1)
  const [seen, setSeen] = useState<ReadonlyMap<string, string> | null>(() => (follow === undefined ? null : statesOf(list, follow)))
  if (follow !== undefined) {
    const now = statesOf(list, follow)
    const changed = seen === null ? -1 : list.findIndex((item) => seen.has(follow.keyOf(item)) && seen.get(follow.keyOf(item)) !== follow.stateOf(item))
    if (changed >= 0 || seen === null || seen.size !== now.size) {
      setSeen(now)
      if (changed >= 0) setPage(pageOfIndex(changed, size))
    }
  }
  return { ...pageSlice(list, page, size), setPage }
}

/**
 * Thanh chuyển trang dưới danh sách kiện: "Trang 2 / 5 · kiện 11–20 / 46" và hai nút Trang trước / Trang sau (56 px).
 * `rows`: danh sách có dòng gộp nhiều kiện, nên đếm dòng chứ không đếm kiện. Chỉ một trang thì không vẽ gì.
 */
export function PackageListPager({ slice, onPage, rows = false }: { slice: PageSlice<unknown>; onPage: (page: number) => void; rows?: boolean }) {
  const t = useT()
  if (slice.pages <= 1) return null
  return (
    <div role="toolbar" aria-label={t('common.pager.label')} className="flex flex-col gap-2 pt-3">
      <p aria-live="polite" className="m-0 text-center text-ink-2">
        {t(rows ? 'common.pager.rowStatus' : 'common.pager.status', { page: slice.page, pages: slice.pages, from: slice.from, to: slice.to, total: slice.total })}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="touch" className="min-w-0 flex-1" disabled={slice.page <= 1} onClick={() => onPage(slice.page - 1)}>
          <ChevronLeft strokeWidth={2} aria-hidden />
          {t('common.pager.previous')}
        </Button>
        <Button variant="secondary" size="touch" className="min-w-0 flex-1" disabled={slice.page >= slice.pages} onClick={() => onPage(slice.page + 1)}>
          {t('common.pager.next')}
          <ChevronRight strokeWidth={2} aria-hidden />
        </Button>
      </div>
    </div>
  )
}
