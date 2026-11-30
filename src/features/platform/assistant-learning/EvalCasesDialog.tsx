import { ClipboardList } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { Textarea } from '@/components/ui/Textarea'
import { useT } from '@/lib/i18n'

/**
 * Chỗ dự phòng của "Chép ca eval": trình duyệt không cho ghi vào bộ nhớ tạm (không phải trang an toàn, hoặc không còn thao tác của người
 * dùng sau lúc chờ máy chủ) thì hiện JSON trong ô chỉ đọc, chọn sẵn toàn bộ để chép tay.
 */
export function EvalCasesDialog({ json, count, onClose }: { json: string; count: number; onClose: () => void }) {
  const t = useT()
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="w-160">
        <DialogHeader icon={ClipboardList} title={t('assistantLearning.evalDialog.title')} description={t('assistantLearning.evalDialog.description', { count })} />
        <div className="px-7 py-5">
          <Textarea
            label={t('assistantLearning.evalDialog.label')}
            readOnly
            rows={14}
            value={json}
            className="font-mono text-small"
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="primary" onClick={onClose}>{t('assistantLearning.evalDialog.close')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
