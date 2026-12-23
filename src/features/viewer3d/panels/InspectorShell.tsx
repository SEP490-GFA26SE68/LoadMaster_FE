import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/Dialog'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useWideScreen } from '../useWideScreen'
import { DARK_SCOPE } from './scene-ui'

/**
 * Vỏ của hộp "Chi tiết / Hiển thị": panel nền đặc tối — bề mặt đọc lâu nên không dùng kính (mục 5). Từ 1.280 px là hộp KHÔNG modal đứng
 * ở mép phải vùng khung 3D: khung 3D, thanh trên, thanh bước và hàng nút góc dưới phải vẫn bấm được ngay; đóng bằng "Đóng", Esc hoặc bấm
 * lại nút đã mở. Hẹp hơn là tờ modal trượt từ đáy (không còn chỗ cạnh khung), bấm ra ngoài thì đóng.
 */
export function InspectorShell({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const t = useT()
  const wide = useWideScreen()
  const openerRef = useRef<Element | null>(null)

  function handleOpenFocus(event: Event) {
    openerRef.current = document.activeElement
    // Trợ lý mở hộp giúp (`openTab`): con trỏ ở lại khung chat
    if (wide && openerRef.current?.closest('[role="dialog"]')) event.preventDefault()
  }

  /** Con trỏ vừa ở trong hộp thì về nút đã mở nó; người dùng đã đưa con trỏ đi chỗ khác thì để yên. */
  function handleCloseFocus(event: Event) {
    event.preventDefault()
    if (document.activeElement !== null && document.activeElement !== document.body) return
    for (const target of [openerRef.current, document.querySelector('[data-inspector-toggle]')]) {
      if (!(target instanceof HTMLElement) || target === document.body) continue
      target.focus()
      if (document.activeElement === target) return
    }
  }

  const box = (
    <DialogPrimitive.Content data-inspector-box={wide || undefined} onOpenAutoFocus={handleOpenFocus} onCloseAutoFocus={handleCloseFocus}
      onInteractOutside={(event) => { if (wide) event.preventDefault() }}
      // Con trỏ đang ở trong hộp thì Esc luôn đóng hộp, kể cả khi khung chat mở sau nó (Radix chỉ báo Esc cho lớp trên cùng)
      onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}
      className={cn('flex flex-col overflow-hidden border border-glass-dark-border bg-panel-dark shadow-e3 outline-none',
        wide ? 'absolute top-3 right-3 bottom-3 z-30 w-105 rounded-xl' : 'fixed inset-x-0 bottom-0 z-300 max-h-[75dvh] rounded-t-xl',
        'data-[state=open]:animate-[lm-fade-in_220ms_var(--ease-standard)]', DARK_SCOPE)}>
      <div className="flex shrink-0 items-center justify-between gap-3 py-2.5 pr-2.5 pl-4">
        <DialogTitle className="font-display text-body-lg font-[650] text-sky-text xl:text-lede">{t('viewer.inspector.title')}</DialogTitle>
        <Button variant="glass" className="h-14 text-body-lg xl:h-8 xl:px-2.5 xl:text-small" onClick={onClose}><X strokeWidth={1.5} />{t('viewer.inspector.close')}</Button>
      </div>
      <DialogDescription className="sr-only">{t('viewer.inspector.description')}</DialogDescription>
      {children}
    </DialogPrimitive.Content>
  )
  return (
    <Dialog open={open} modal={!wide} onOpenChange={(next) => { if (!next) onClose() }}>
      {wide ? box : (
        <DialogPrimitive.Portal>
          {/* Lớp phủ trong suốt: bấm ra ngoài vẫn đóng như mọi hộp thoại, nhưng khung 3D không bị phủ tối */}
          <DialogPrimitive.Overlay className="fixed inset-0 z-300" />
          {box}
        </DialogPrimitive.Portal>
      )}
    </Dialog>
  )
}
