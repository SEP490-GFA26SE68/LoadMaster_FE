import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Textarea'
import { useT } from '@/lib/i18n'

/** Mở khoá tài khoản dùng thử ngay trong yêu cầu loại đó: một câu nói việc sẽ xảy ra, hộp xác nhận kèm ghi chú xử lý tuỳ chọn. */
export function TrialUnlockBox({ onUnlock, pending }: { onUnlock?: (staffNote?: string) => Promise<void>; pending: boolean }) {
  const t = useT()
  const [openUnlockDialog, setOpenUnlockDialog] = useState(false)
  const [staffNote, setStaffNote] = useState('')
  const [unlocking, setUnlocking] = useState(false)

  async function handleConfirmUnlock() {
    if (!onUnlock) return
    setUnlocking(true)
    try {
      await onUnlock(staffNote.trim() ? staffNote : undefined)
      setOpenUnlockDialog(false)
      setStaffNote('')
    } finally {
      setUnlocking(false)
    }
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium text-ink-strong">
          <KeyRound className="size-4 text-amber-700" strokeWidth={1.5} />
          <span>{t('support.page.unlock.action')}</span>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={pending || unlocking}
          onClick={() => setOpenUnlockDialog(true)}
        >
          {t('support.page.unlock.action')}
        </Button>
      </div>
      <p className="m-0 text-caption text-ink-2">
        {t('support.page.unlock.dialogDescription')}
      </p>

      <ConfirmDialog
        open={openUnlockDialog}
        onOpenChange={setOpenUnlockDialog}
        title={t('support.page.unlock.dialogTitle')}
        description={t('support.page.unlock.dialogDescription')}
        confirmLabel={t('support.page.unlock.confirm')}
        cancelLabel={t('support.page.unlock.cancel')}
        pending={unlocking}
        onConfirm={handleConfirmUnlock}
      >
        <div className="my-3 flex flex-col gap-1.5 text-left">
          <label htmlFor="unlock-staff-note" className="text-caption font-medium text-ink-2">
            {t('support.page.unlock.staffNoteLabel')}
          </label>
          <Textarea
            id="unlock-staff-note"
            rows={3}
            value={staffNote}
            onChange={(e) => setStaffNote(e.target.value)}
            placeholder={t('support.page.unlock.staffNotePlaceholder')}
          />
        </div>
      </ConfirmDialog>
    </div>
  )
}
