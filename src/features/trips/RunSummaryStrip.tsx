import { useId, useState, type ReactNode } from 'react'
import { FoldMotion } from '@/components/FoldMotion'
import { FoldToggle } from '@/components/FoldToggle'
import { Card } from '@/components/ui/Card'
import { useT } from '@/lib/i18n'

/**
 * Dải đầu của So sánh theo lần chạy, dùng chung cho hai nguồn: một câu trả lời (lần chạy xếp được bao nhiêu kiện), hành động của lần chạy ở
 * bên phải, và phần gập "Chi tiết lần chạy" cho những gì chỉ cần khi tra lại (thuật toán, thời gian tính, thiết lập).
 */
export function RunSummaryStrip({ title, note, action, details, ...props }: {
  title: string | null
  note?: ReactNode
  action?: ReactNode
  /** Nội dung phần gập; `null` thì không có nút mở. */
  details: ReactNode
  'data-run-card'?: string
  'aria-label'?: string
  role?: string
}) {
  const t = useT()
  const id = useId()
  const [open, setOpen] = useState(false)
  return (
    <Card {...props} className="px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-80 flex-col gap-1">
          {title ? <h2 className="font-display text-h2 font-[650] text-pretty text-ink-strong font-stretch-106%">{title}</h2> : null}
          {note}
          {details ? <FoldToggle open={open} onToggle={() => setOpen((shown) => !shown)} controls={id} className="-mb-1.5 self-start">{t('serverRun.compare.details')}</FoldToggle> : null}
        </div>
        {action}
      </div>
      {details ? (
        <FoldMotion open={open}>
          <div id={id} hidden={!open} data-run-details className="mt-3 border-t border-line-soft pt-3">{details}</div>
        </FoldMotion>
      ) : null}
    </Card>
  )
}

/** Một dòng tên – giá trị của phần chi tiết. */
export function RunDetail({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  return (
    <div data-run-row={name} className="grid gap-x-4 gap-y-0.5 text-small sm:grid-cols-[13rem_minmax(0,1fr)]">
      <dt className="text-ink-2">{label}</dt>
      <dd className="m-0 flex flex-wrap gap-x-3 text-ink-1">{children}</dd>
    </div>
  )
}
