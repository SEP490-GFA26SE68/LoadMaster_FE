import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { cargoFacts } from '@/components/cargo-facts'
import { PackageListPager, usePageSlice } from '@/components/PackageListPager'
import { useFormat, useT } from '@/lib/i18n'
import { pageOfIndex } from '@/lib/page-slice'
import { cn } from '@/lib/utils'
import { groupDelivery } from './delivery-groups'
import { DeliveryItemRow } from './DeliveryItemRow'
import type { ItemProgress } from './delivery-progress'
import type { DeliveryItem } from './driver-plan'

type Traits = Pick<DeliveryItem, 'handlingClass' | 'packagingKind'>

/**
 * Danh sách kiện của điểm giao: kiện cần chú ý đứng đầu, từng dòng một; kiện chưa dỡ giống nhau gộp thành một dòng ("40 × Thùng nước 24
 * chai", bấm mới thấy mã từng kiện); kiện đã dỡ thu gọn thành một dòng ở cuối. Dùng chung cho kho mẫu và máy chủ. Chỉ **hiện** trạng
 * thái — dỡ là qua hộp đối chiếu của điểm (D-83).
 */
export function DeliveryItemList({ items, stopName, traitsOf }: {
  items: readonly ItemProgress[]
  stopName: string
  /** Loại hàng và bao bì của kiện khi chúng đến từ nguồn khác danh sách (máy chủ: phương án kho đã xếp). */
  traitsOf?: (packageId: string) => Traits
}) {
  const t = useT()
  const { attention, waiting, done } = groupDelivery(traitsOf ? items.map((row) => ({ ...row, item: { ...row.item, ...traitsOf(row.item.packageId) } })) : items)
  const slice = usePageSlice([...attention.map((row) => ({ key: row.item.id, rows: [row] })), ...waiting])
  // Kiện vừa thành "cần chú ý" (báo sự cố, chờ duyệt) nhảy lên đầu danh sách: màn theo về trang của nó.
  const attentionKey = attention.map((row) => row.item.id).join('|')
  const [seenAttention, setSeenAttention] = useState(attentionKey)
  if (attentionKey !== seenAttention) {
    setSeenAttention(attentionKey)
    const seen = new Set(seenAttention.split('|'))
    const added = attention.findIndex((row) => !seen.has(row.item.id))
    if (added >= 0) slice.setPage(pageOfIndex(added))
  }
  if (items.length === 0) return <p className="m-0 flex-none rounded-lg border border-border bg-bg p-4 text-ink-2 shadow-card">{t('driver.noItems')}</p>

  return (
    <div className="flex-none">
      <ul aria-label={stopName} className="m-0 flex list-none flex-col overflow-hidden rounded-lg border border-border bg-bg p-0 shadow-card">
        {slice.items.map(({ key, rows }) => rows.length > 1
          ? <SameItems key={key} rows={rows} />
          : rows.map((row) => <ItemRow key={row.item.id} row={row} />))}
        {done.length > 0 ? (
          <Foldable title={t('driver.group.done', { count: done.length })} rows={done} className="bg-badge-success-bg text-badge-success-fg" />
        ) : null}
      </ul>
      <PackageListPager slice={slice} onPage={slice.setPage} rows={waiting.some((group) => group.rows.length > 1)} />
    </div>
  )
}

function ItemRow({ row: { item, unloaded, issue, returned, verification }, grouped }: { row: ItemProgress; grouped?: boolean }) {
  const t = useT()
  return (
    <DeliveryItemRow
      item={item}
      done={unloaded}
      verification={verification}
      issueLabel={issue ? t(`common.deliveryIssueKinds.${issue.kind}`) : undefined}
      returned={returned}
      grouped={grouped}
    />
  )
}

/** Nhóm kiện giống nhau: tên và số kiện; dưới là khối lượng mỗi kiện, thứ tự dỡ và loại hàng khi khác Thường. */
function SameItems({ rows }: { rows: readonly ItemProgress[] }) {
  const t = useT()
  const format = useFormat()
  const first = rows[0]?.item
  if (first === undefined) return null
  const from = first.unloadingOrder
  const to = rows[rows.length - 1]?.item.unloadingOrder ?? from
  const special = first.handlingClass === undefined || first.handlingClass === 'STANDARD' ? undefined : t(`common.handlingClasses.${first.handlingClass}`)
  const detail = [
    special,
    first.weightKg === undefined ? undefined : t('driver.group.weightEach', { weight: format.weight(first.weightKg) }),
    // Nhóm chen với kiện khác thì không nói một dải liền
    to - from === rows.length - 1 ? t('driver.group.orderRange', { from, to }) : t('driver.group.orderFrom', { from }),
  ].filter((part) => part !== undefined)
  const facts = special === undefined && first.packagingKind === undefined ? [] : cargoFacts(first, t)
  return (
    <Foldable
      title={t('driver.group.same', { count: rows.length, name: first.name })}
      detail={detail.join(' · ')}
      note={facts.length > 0 ? facts.map((fact) => `${fact.label}: ${fact.value}`).join(' · ') : undefined}
      rows={rows}
      grouped
    />
  )
}

function Foldable({ title, detail, note, rows, grouped, className }: {
  title: string
  detail?: string
  note?: string | undefined
  rows: readonly ItemProgress[]
  grouped?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const slice = usePageSlice(rows)
  return (
    <li className="border-b border-line-soft last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen(!open)}
        className={cn('flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left text-body-lg -outline-offset-2', className ?? 'bg-bg text-text')}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="leading-5.5 font-semibold text-pretty">{title}</span>
          {detail === undefined ? null : <span className="leading-5.5 text-pretty text-text-2">{detail}</span>}
        </span>
        <ChevronDown aria-hidden strokeWidth={2} className={cn('size-6 flex-none', open && 'rotate-180')} />
      </button>
      {open ? (
        <div id={listId} className="border-t border-line-soft bg-surface">
          {note === undefined ? null : <p className="m-0 px-4 pt-3 text-body-lg leading-5.5 text-text-2">{note}</p>}
          <ul aria-label={title} className="m-0 flex list-none flex-col p-0">
            {slice.items.map((row) => <ItemRow key={row.item.id} row={row} grouped={grouped} />)}
          </ul>
          <div className="px-3 pb-3 empty:hidden"><PackageListPager slice={slice} onPage={slice.setPage} /></div>
        </div>
      ) : null}
    </li>
  )
}
