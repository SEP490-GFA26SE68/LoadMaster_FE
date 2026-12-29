import { FoldMotion } from '@/components/FoldMotion'
import { HistoryToggle } from '@/components/HistoryToggle'
import { useRecentHistory } from '@/components/useRecentHistory'
import { Button } from '@/components/ui/Button'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import { useFormat, useT } from '@/lib/i18n'
import type { AssignmentChange } from './warehouse-staff-api'

/** Lần đổi phân công gần nhất trước; mở hết trang đã đọc rồi mới đọc trang trước đó. */
export function WarehouseStaffHistory({ events, nameOf, stateLabel, hasMore, loadingMore, onMore }: {
  events: readonly AssignmentChange[]
  nameOf: (userId: number) => string
  stateLabel: (active: boolean | null) => string
  hasMore: boolean
  loadingMore: boolean
  onMore: () => void
}) {
  const t = useT()
  const format = useFormat()
  const { shown, hiddenCount, expanded, toggle } = useRecentHistory(events, () => false)
  if (events.length === 0) return <p className="text-body text-text-2">{t('companyWarehouses.staffNoHistory')}</p>
  return (
    <div className="flex flex-col gap-2">
      <FoldMotion open={expanded}>
        <ol className="divide-y divide-line-soft">
          {shown.map((event) => {
            const at = isoFromBackendOrNull(event.recordedAt)
            return (
              <li key={event.id} className="py-2 text-body break-words first:pt-0">
                <p className="text-ink-1">{nameOf(event.userId)}: {stateLabel(event.oldActive)} → {stateLabel(event.newActive)}</p>
                <p className="text-small text-ink-3">
                  {event.actorName ?? nameOf(event.actorId)}
                  {at && <> · <time dateTime={at} className="tabular-nums">{format.time(at)} · {format.date(at)}</time></>}
                </p>
              </li>
            )
          })}
        </ol>
      </FoldMotion>
      <HistoryToggle hiddenCount={hiddenCount} expanded={expanded} onToggle={toggle} />
      {expanded && hasMore && (
        <Button size="sm" variant="secondary" className="self-start" disabled={loadingMore} onClick={onMore}>
          {t('companyWarehouses.staffMoreHistory')}
        </Button>
      )}
    </div>
  )
}
