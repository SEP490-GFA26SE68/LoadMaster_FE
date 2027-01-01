import { Hourglass, PackageX } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { PackageListPager, usePageSlice } from '@/components/PackageListPager'
import { StopDot } from '@/components/StopChip'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { ownPackageName } from '@/lib/package-name'

/** Một kiện chưa soạn, cùng dạng cho phiên của kho mẫu và của máy chủ. */
export type StagingItem = {
  readonly id: string
  /** Mã đọc trên nhãn. */
  readonly code: string
  readonly name: string
  readonly stop: number | null
  readonly stopName: string | null
  /** Việc đang chờ người khác (báo thiếu, xác nhận tay); có thì thay nút "Báo thiếu". */
  readonly waiting: string | null
  /** Dòng nhắc dưới tên kiện (bị từ chối, điều phối bảo tìm tiếp). */
  readonly note?: ReactNode
}

/** Xếp các kiện cùng điểm giao cạnh nhau, giữ thứ tự sẵn có giữa các điểm và trong từng điểm — soạn hàng không cần thứ tự. */
function groupedByStop(items: readonly StagingItem[]): readonly StagingItem[] {
  const groups = new Map<number | null, StagingItem[]>()
  for (const item of items) groups.set(item.stop, [...(groups.get(item.stop) ?? []), item])
  return [...groups.values()].flat()
}

/**
 * Danh sách kiện chưa soạn của bước Soạn hàng, dùng chung cho kho mẫu và máy chủ: một danh sách phẳng, mỗi điểm giao một dòng đầu mục
 * (đầu trang mới thì nhắc lại). Dòng cao 64 px để thấy nhiều kiện; "Báo thiếu" là nút 56 px có tên kèm mã kiện (điện thoại chỉ còn icon).
 * Không `overflow-hidden` trên danh sách — Chrome nuốt bánh xe trên phần tử đó nên trang không trượt.
 */
export function StagingList({ items, disabled, onReport }: { items: readonly StagingItem[]; disabled: boolean; onReport: (id: string) => void }) {
  const t = useT()
  const list = groupedByStop(items)
  const slice = usePageSlice(list, { keyOf: (item) => item.id, stateOf: (item) => `${item.waiting}` })
  return (
    <>
      <ul aria-label={t('warehouse.staging.listLabel')} className="m-0 flex list-none flex-col rounded-lg border border-border bg-bg p-0 shadow-card">
        {slice.items.map((item, index) => (
          <Fragment key={item.id}>
            {index === 0 || slice.items[index - 1]?.stop !== item.stop ? (
              <li role="presentation" className="flex items-center gap-2 border-b border-line-soft bg-surface px-4 py-2 first:rounded-t-lg">
                {item.stop === null ? null : <StopDot stop={item.stop} />}
                <h2 className="m-0 min-w-0 flex-1 text-body-lg font-semibold text-pretty text-ink-strong">
                  {item.stop === null ? t('warehouse.staging.noStop') : [t('common.stop', { number: item.stop }), item.stopName].filter(Boolean).join(' · ')}
                </h2>
                <span className="flex-none text-ink-2">{t('warehouse.staging.stopLeft', { count: list.filter((other) => other.stop === item.stop).length })}</span>
              </li>
            ) : null}
            <Row item={item} disabled={disabled} onReport={onReport} />
          </Fragment>
        ))}
      </ul>
      <PackageListPager slice={slice} onPage={slice.setPage} />
    </>
  )
}

function Row({ item, disabled, onReport }: { item: StagingItem; disabled: boolean; onReport: (id: string) => void }) {
  const t = useT()
  const report = t('warehouse.staging.reportShortageOf', { id: item.code })
  const name = ownPackageName(item.code, item.name)
  return (
    <li data-package-id={item.id} className="flex min-h-16 items-center gap-x-3 border-b border-line-soft py-1 pr-2 pl-4 last:border-b-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-mono text-[18px] leading-6 font-semibold break-all text-ink-strong">{item.code}</span>
        {name === null ? null : <span title={name} className="line-clamp-2 leading-5.5 text-ink-2">{name}</span>}
        {item.note}
      </div>
      {item.waiting === null ? (
        <Button variant="secondary" size="touch" className="w-14 flex-none px-0 sm:w-auto sm:px-4 [&_svg]:size-5" aria-label={report} title={report} disabled={disabled} onClick={() => onReport(item.id)}>
          <PackageX strokeWidth={1.75} aria-hidden />
          <span className="hidden sm:inline">{t('warehouse.missingDialog.confirm')}</span>
        </Button>
      ) : (
        <span className="inline-flex max-w-80 items-center gap-2 text-pretty font-medium text-badge-warning-fg">
          <Hourglass className="size-5 flex-none" strokeWidth={2} aria-hidden />
          {item.waiting}
        </span>
      )}
    </li>
  )
}
