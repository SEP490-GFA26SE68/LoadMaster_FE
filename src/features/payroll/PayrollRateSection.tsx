import type { ReactNode } from 'react'

import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/Dialog'
import { useFormat, useT } from '@/lib/i18n'

/** Mức lương đang áp dụng cho kỳ đang xem, gói trong một dòng; form sửa (children) nằm trong hộp thoại. Dùng chung ba tab của Bảng lương. */
export function PayrollRateSection({ title, from, terms, hasRates, loading, loadError, open, pending, onOpenChange, children }: {
  title: string
  /** Tháng bắt đầu của mức đang áp dụng ("YYYY-MM…"); `null` khi kỳ này chưa có mức nào. */
  from: string | null
  terms: readonly string[]
  hasRates: boolean
  loading: boolean
  loadError: string | null
  open: boolean
  /** Đang lưu: hộp thoại không đóng được, để lỗi máy chủ trả về muộn vẫn hiện và không gửi được lần hai. */
  pending: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  const t = useT()
  const format = useFormat()
  return (
    <div role="group" aria-label={title} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-bg px-4 py-3">
      {loadError ? (
        <p role="alert" className="text-small text-danger">{loadError}</p>
      ) : loading ? (
        <p className="text-small text-ink-3">{t('payroll.loading')}</p>
      ) : (
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-1 text-body text-ink-1">
          <span className="font-semibold">
            {from ? t('payroll.rate.inUseFrom', { period: format.monthYear(from.slice(0, 7)) }) : t(hasRates ? 'payroll.rate.noneForPeriod' : 'payroll.rate.none')}
          </span>
          {terms.map((term) => <span key={term} className="tabular-nums text-ink-2">{term}</span>)}
        </p>
      )}
      {loading || loadError ? null : (
        <Button variant="secondary" size="sm" onClick={() => onOpenChange(true)}>{t(hasRates ? 'payroll.rate.edit' : 'payroll.rate.setUp')}</Button>
      )}
      <Dialog open={open} onOpenChange={(next) => { if (next || !pending) onOpenChange(next) }}>
        <DialogContent>
          <DialogHeader title={title} />
          <div className="px-7 pt-5 pb-7">{children}</div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
