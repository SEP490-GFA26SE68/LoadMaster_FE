import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { proposedOrder } from '@/features/trips/route-proposals'
import { serverStopRows } from '@/features/trips/server-stop-rows'
import { sameOrder, sameStops } from '@/features/trips/stop-order-draft'
import { StopOrderCompare } from '@/features/trips/StopOrderCompare'
import { useBackendRoutePlansQuery } from '@/features/trips/useBackendTripQuery'
import { useBackendTripDetailQuery } from '@/features/trips/useTripsQuery'
import { CHAT_TOUCH } from '../AssistantChips'
import type { ActionCard } from './card-types'

/**
 * Thẻ duyệt tuyến làm gì với thứ tự điểm giao của chuyến. `unread`: không đọc được, hay đề xuất không còn trong danh sách — app không đoán
 * là giữ nguyên. `outdated`: đề xuất tính theo danh sách điểm cũ, máy chủ sẽ từ chối (400 `STOP_ORDER_INVALID`).
 */
export type RouteOrder =
  | { readonly state: 'reading' | 'unread' | 'outdated' | 'same' }
  | { readonly state: 'changed'; readonly before: readonly string[]; readonly after: readonly string[]; readonly names: ReadonlyMap<string, string> }

/** Thứ tự đang có và thứ tự của đề xuất trên thẻ duyệt tuyến; `null` khi không phải thẻ đó hay thẻ không còn chờ (`enabled`) — khi đó không gọi gì. */
export function useRouteOrder(card: ActionCard, enabled: boolean): RouteOrder | null {
  const t = useT()
  const asked = enabled && card.type === 'APPROVE_ROUTE'
  const tripId = asked ? String(card.tripId) : ''
  const detail = useBackendTripDetailQuery(tripId)
  const plans = useBackendRoutePlansQuery(tripId)
  if (!asked) return null

  const plan = plans.data?.find(({ id }) => String(id) === card.target?.routePlanId)
  // Danh sách đọc từ trước có thể chưa có đề xuất vừa tính: đang đọc lại thì chờ
  if (detail.isPending || plans.isPending || (plan === undefined && plans.isFetching)) return { state: 'reading' }
  if (!detail.data || plan === undefined) return { state: 'unread' }

  const rows = serverStopRows(detail.data.stops, t('trips.detail.unnamedStop'))
  const before = rows.map(({ id }) => id)
  const after = proposedOrder(plan)
  if (before.length === 0 || after.length === 0) return { state: 'unread' }
  if (!sameStops(before, after)) return { state: 'outdated' }
  if (sameOrder(before, after)) return { state: 'same' }
  return { state: 'changed', before, after, names: new Map(rows.map(({ id, name }) => [id, name])) }
}

/** Phần thứ tự điểm giao của thẻ duyệt tuyến. Thẻ là lần hỏi duy nhất trước khi thứ tự đổi, nên hai thứ tự nằm ngay trên thẻ. */
export function RouteOrderPreview({ order, id }: { order: RouteOrder; id: string }) {
  const t = useT()
  const text = {
    reading: 'assistant.card.order.reading',
    unread: 'assistant.card.order.unread',
    outdated: 'trips.routePlans.outdated',
    same: 'stopOrder.dialog.approveSameBody',
    changed: 'stopOrder.dialog.approveBody',
  } as const
  return (
    <div className="mt-2">
      <p id={id} className={cn('m-0 text-small text-ink-1', CHAT_TOUCH)}>{t(text[order.state])}</p>
      {order.state === 'changed' ? (
        <StopOrderCompare before={order.before} after={order.after} names={order.names} className={cn('mt-1 text-small', CHAT_TOUCH)} />
      ) : null}
    </div>
  )
}
