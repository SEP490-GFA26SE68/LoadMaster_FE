import { RefreshCw, Route, Undo2 } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { StopOrderDialog } from './StopOrderDialog'
import { StopOrderDoubt } from './StopOrderDoubt'
import type { StopOrder } from './useStopOrder'

const WAYS = ['keep', 'arrange', 'optimize'] as const

/** Nút "Tối ưu tuyến" của từng nguồn: kho mẫu áp thứ tự ngay, máy chủ chỉ gửi việc rồi trả đề xuất ở thẻ dưới. */
export type RouteOptimizer = { label: string; pending: boolean; error: unknown; onRun: () => void }

/**
 * Khối "Thứ tự điểm giao" ở đầu thẻ sơ đồ tuyến của Chi tiết chuyến, chung cho kho mẫu và máy chủ. Ba cách ở một chỗ — giữ thứ tự đã
 * nhập, tự sắp lại, tối ưu tuyến (tuỳ chọn) — rồi "Chốt thứ tự": chốt xong là chuyến Đã lập kế hoạch, có tuyến hay không. Nút chốt là
 * nút chính khi chuyến chưa chốt; chốt rồi thì chỉ hiện lại (nút phụ) khi có thứ tự mới chưa lưu. Người chỉ xem thấy thứ tự và trạng
 * thái. Câu lỗi nằm ngoài phần sửa: kho vừa bắt đầu soạn hàng thì chuyến hết sửa được mà lý do vẫn phải thấy.
 */
export function StopOrderPanel({ order, stops, confirmed, canEdit, route, routeNote, notice, optimize }: {
  order: StopOrder
  /** Các điểm theo thứ tự đang lưu. */
  stops: readonly { id: string; name: string }[]
  /** Thứ tự đang lưu đã chốt: chuyến không còn Nháp. */
  confirmed: boolean
  /** Người xem chốt được và chuyến chưa sang kho. */
  canEdit: boolean
  /** Quãng đường, thời gian của đúng thứ tự đang lưu; không có tuyến thì `null`. */
  route: ReactNode
  /** Số trên đến từ đâu, một câu; máy chủ không cần. */
  routeNote?: string
  /** Vì sao đã chốt mà chưa có tuyến; `null` khi có tuyến hoặc còn đang đọc. */
  notice: ReactNode
  optimize: RouteOptimizer
}) {
  const t = useT()
  const titleId = useId()
  const { changed, moved, pending } = order
  const names = new Map(stops.map((stop) => [stop.id, stop.name]))
  const editing = canEdit && stops.length > 0
  const status = changed ? 'unsaved' : confirmed ? 'confirmed' : 'open'
  const idle = confirmed && !changed

  const optimizeButton = (
    <Button variant="secondary" size="sm" loading={optimize.pending} disabled={pending} onClick={optimize.onRun}>
      <Route strokeWidth={1.75} />
      {optimize.label}
    </Button>
  )

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 border-b border-line-soft px-4.5 py-3">
      <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id={titleId} className="font-display text-h3 leading-5.5 font-[650] text-ink-strong font-stretch-106%">{t('stopOrder.title')}</h2>
        <Badge shape="tag" tone={status === 'confirmed' ? 'cyan' : 'warning'} outlined={status === 'unsaved'}>{t(`stopOrder.status.${status}`)}</Badge>
        {idle ? route : null}
        {editing ? (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {changed ? (
              <Button variant="secondary" disabled={pending} onClick={order.reset}>
                <Undo2 strokeWidth={1.75} />
                {t('stopOrder.reset')}
              </Button>
            ) : null}
            {idle ? null : (
              <Button variant={confirmed ? 'secondary' : 'primary'} loading={pending} onClick={order.submit}>{t('stopOrder.confirm')}</Button>
            )}
            {idle && notice ? (
              <Button variant="secondary" size="sm" loading={pending} onClick={order.recalculate}>
                <RefreshCw strokeWidth={1.75} />
                {t('stopOrder.recalculate')}
              </Button>
            ) : null}
            {idle ? optimizeButton : null}
          </div>
        ) : null}
      </div>

      {canEdit && stops.length === 0 ? <p className="text-small text-ink-3">{t('stopOrder.noStops')}</p> : null}
      {!canEdit && !confirmed ? <p className="text-small text-ink-3">{t('stopOrder.viewOpen')}</p> : null}
      {editing && changed ? <p className="text-small font-medium text-badge-warning-fg">{t('stopOrder.unsaved')}</p> : null}
      {editing && !confirmed && !changed ? <p className="text-small text-ink-2">{t('stopOrder.intro')}</p> : null}
      {editing && !confirmed ? (
        <ul aria-label={t('stopOrder.waysLabel')} className="m-0 grid list-none gap-x-6 gap-y-3 p-0 md:grid-cols-3">
          {WAYS.map((way) => {
            const current = way === (changed ? 'arrange' : 'keep')
            return (
              <li key={way} aria-current={current || undefined} className={cn('flex flex-col items-start gap-1 border-l-2 pl-3', current ? 'border-primary' : 'border-border')}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="text-body font-semibold text-ink-strong">{t(`stopOrder.ways.${way}.title`)}</h3>
                  {current ? <Badge shape="tag" tone="cyan">{t('stopOrder.current')}</Badge> : null}
                </div>
                <p className="text-small text-ink-3">{t(`stopOrder.ways.${way}.body`)}</p>
                {way === 'optimize' ? <div className="mt-1">{optimizeButton}</div> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      {idle ? notice : null}
      {idle && (routeNote || editing) ? <p className="text-note text-ink-3">{[routeNote, editing ? t('stopOrder.edit') : null].filter(Boolean).join(' ')}</p> : null}

      <p role="status" className="sr-only">
        {moved ? t('stopOrder.moved', { name: names.get(moved.id) ?? '', number: moved.number, total: stops.length }) : null}
      </p>
      {order.doubt ? <StopOrderDoubt doubt={order.doubt} routed={notice === null} /> : null}
      {order.error ? <p role="alert" className="text-small text-danger">{order.outdated ? t('stopOrder.invalid') : dataErrorMessage(order.error, t)}</p> : null}
      {optimize.error ? <p role="alert" className="text-small text-danger">{dataErrorMessage(optimize.error, t)}</p> : null}

      <StopOrderDialog
        open={order.asking}
        title={t('stopOrder.dialog.changeTitle')}
        description={t(order.plansUnknown ? 'stopOrder.dialog.changeUnknownBody' : 'stopOrder.dialog.changeBody')}
        before={order.savedIds}
        after={order.ids}
        names={names}
        confirmLabel={t('stopOrder.dialog.confirm')}
        pending={pending}
        onCancel={order.cancel}
        onConfirm={order.accept}
      />
    </section>
  )
}
