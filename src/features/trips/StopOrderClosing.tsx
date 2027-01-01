import { dataErrorMessage, useT } from '@/lib/i18n'
import { StopOrderDoubt } from './StopOrderDoubt'
import type { StopOrder } from './useStopOrder'

/**
 * Lời báo về lệnh chốt vừa gửi khi thẻ sơ đồ tuyến không còn khối thứ tự: chuyến bị huỷ hay xe rời kho đúng lúc đó. Không có nó thì khối
 * thứ tự biến mất mà người vừa bấm không biết lệnh của mình ra sao. Chưa gửi lệnh nào thì không vẽ gì.
 */
export function StopOrderClosing({ order }: { order: StopOrder }) {
  const t = useT()
  // Lệnh đã đọc thấy là chốt xong từ trước khi xe rời kho: không còn gì phải báo
  const doubt = order.doubt?.state === 'saved' ? null : order.doubt
  if (!doubt && !order.refusedBy) return null
  return (
    <div className="border-b border-line-soft px-4.5 py-3">
      {doubt ? <StopOrderDoubt doubt={doubt} routed /> : null}
      {order.refusedBy ? (
        <p role="alert" className="text-small text-danger">
          {order.refusedBy === 'cancelled' ? t('stopOrder.refusedCancelled') : dataErrorMessage(order.error, t)}
        </p>
      ) : null}
    </div>
  )
}
