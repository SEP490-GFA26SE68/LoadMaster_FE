import { ListOrdered } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { orderChanges } from './stop-order-draft'

/**
 * Hỏi một lần trước khi thứ tự điểm giao của chuyến đổi: thứ tự đang có và thứ tự mới đặt cạnh nhau, điểm đổi chỗ có nhãn chữ (không
 * chỉ màu). Dùng khi chốt một thứ tự khác lúc đang có phương án xếp hàng, và khi duyệt một đề xuất tuyến làm đổi thứ tự.
 */
export function StopOrderDialog({ open, title, description, before, after, names, confirmLabel, pending, onCancel, onConfirm }: {
  open: boolean
  title: string
  description: string
  /** Mã điểm theo lượt giao đang lưu và theo thứ tự mới. */
  before: readonly string[]
  after: readonly string[]
  names: ReadonlyMap<string, string>
  confirmLabel: string
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const t = useT()
  const name = (id: string | null) => (id === null ? '—' : (names.get(id) ?? '—'))
  return (
    <Dialog open={open} onOpenChange={(next) => (next || pending ? undefined : onCancel())}>
      <DialogContent>
        <DialogHeader icon={ListOrdered} tone="warning" title={title} description={description} className="pb-4" />
        <div className="px-7 pb-5">
          <table aria-label={t('stopOrder.dialog.compare')} className="w-full table-fixed border-collapse text-body text-ink-1">
            <thead className="border-b border-border text-left text-caption font-semibold text-ink-2">
              <tr>
                <th scope="col" className="w-20 py-2 pr-2">{t('stopOrder.dialog.turn')}</th>
                <th scope="col" className="py-2 pr-4">{t('stopOrder.dialog.before')}</th>
                <th scope="col" className="py-2">{t('stopOrder.dialog.after')}</th>
              </tr>
            </thead>
            <tbody>
              {orderChanges(before, after).map((row) => (
                <tr key={row.number} className="border-b border-line-soft last:border-b-0">
                  <th scope="row" className="py-2.5 pr-2 text-left align-top font-mono font-medium tabular-nums">{row.number}</th>
                  <td className="py-2.5 pr-4 align-top wrap-break-word text-ink-2">{name(row.before)}</td>
                  <td className={cn('py-2.5 align-top wrap-break-word', row.moved && 'font-semibold text-ink-strong')}>
                    <span className="mr-2">{name(row.after)}</span>
                    {row.moved ? (
                      <Badge shape="tag" tone="warning">
                        {row.previous === null ? t('stopOrder.dialog.added') : t('stopOrder.dialog.moved', { was: t('stopOrder.was', { number: row.previous }) })}
                      </Badge>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DialogFooter>
          <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>{t('stopOrder.dialog.cancel')}</Button>
          <Button type="button" variant="primary" loading={pending} onClick={onConfirm}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
