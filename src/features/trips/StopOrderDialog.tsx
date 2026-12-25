import { ListOrdered } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { useT } from '@/lib/i18n'
import { StopOrderCompare } from './StopOrderCompare'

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
  return (
    <Dialog open={open} onOpenChange={(next) => (next || pending ? undefined : onCancel())}>
      <DialogContent>
        <DialogHeader icon={ListOrdered} tone="warning" title={title} description={description} className="pb-4" />
        <div className="px-7 pb-5">
          <StopOrderCompare before={before} after={after} names={names} />
        </div>
        <DialogFooter>
          <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>{t('stopOrder.dialog.cancel')}</Button>
          <Button type="button" variant="primary" loading={pending} onClick={onConfirm}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
