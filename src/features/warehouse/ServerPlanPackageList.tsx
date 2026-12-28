import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { PackageListPager, usePageSlice } from '@/components/PackageListPager'
import { useT } from '@/lib/i18n'
import { pageOfIndex } from '@/lib/page-slice'
import type { ServerLoadingSession } from './warehouse-dto'

/** Số kiện mỗi trang: đủ ít để cột phải dài không quá hai màn hình của máy tính bảng. */
const PAGE = 6

/**
 * Danh sách kiện của phương án đang xem (chỉ để chọn kiện xem, không ghi gì): chia trang, mở ở trang của kiện chưa có kết quả đầu tiên, lọc
 * được "Chưa xếp". Kiện vừa có kết quả kéo danh sách về trang của nó.
 */
export function ServerPlanPackageList({ session, selectedId, onSelect }: {
  session: ServerLoadingSession
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const t = useT()
  const [pendingOnly, setPendingOnly] = useState(false)
  const [opened, setOpened] = useState(false)
  const stateOf = (id: string) => session.outcomes[id] ?? 'pending'
  const list = pendingOnly ? session.placements.filter((p) => stateOf(p.id) === 'pending') : session.placements
  const slice = usePageSlice(list, { keyOf: (p) => p.id, stateOf: (p) => stateOf(p.id) }, PAGE)
  if (!opened) {
    setOpened(true)
    const next = list.findIndex((p) => stateOf(p.id) === 'pending')
    if (next > 0) slice.setPage(pageOfIndex(next, PAGE))
  }
  return (
    <section aria-label={t('serverWarehouse.session.list')} className="rounded-lg border border-border bg-bg p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-h3 font-semibold">{t('serverWarehouse.session.list')}</h2>
        {session.placements.length === 0 ? null : (
          <Button
            variant="secondary"
            size="touch"
            aria-pressed={pendingOnly}
            className="aria-pressed:border-primary aria-pressed:bg-primary-bg aria-pressed:text-primary"
            onClick={() => {
              setPendingOnly(!pendingOnly)
              slice.setPage(1)
            }}
          >
            {t('serverWarehouse.session.outcomes.pending')}
          </Button>
        )}
      </div>
      {session.placements.length === 0 ? <p>{t('serverWarehouse.session.noPlacements')}</p> : null}
      {pendingOnly && list.length === 0 ? <p className="m-0 text-ink-2">{t('serverWarehouse.guide.nonePending')}</p> : null}
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {slice.items.map((p) => <li key={p.id}>
          <Button variant="secondary" size="touch" className="h-auto min-h-14 w-full justify-start py-1 text-left whitespace-normal aria-pressed:border-primary aria-pressed:bg-primary-bg" aria-pressed={selectedId === p.id} onClick={() => onSelect(p.id)}>
            <span>#{p.sequence} · {p.packageCode ?? p.name}<br />{' '}<span className="font-normal text-ink-2">{t(`serverWarehouse.session.outcomes.${stateOf(p.id)}`)}
              {session.staging[p.id]?.manual?.status === 'PENDING' ? ' · ' + t('serverWarehouse.session.manualPending') : ''}</span></span>
          </Button>
        </li>)}
      </ol>
      <PackageListPager slice={slice} onPage={slice.setPage} />
    </section>
  )
}
