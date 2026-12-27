import { CircleAlert, CircleCheck, Gauge } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { RunClockText } from './RunClock'
import { runSummary } from './run-summary'
import type { RunSnapshot } from './useBackendOptimizationAction'

/**
 * Dải một dòng của màn (Thiết lập tối ưu, So sánh khi chạy lại) lúc hộp chạy đang đóng. Lần chạy còn chạy: "Đang chạy · 00:19" kèm nút mở lại hộp. Lần chạy đã xong: một câu
 * (còn kiện chưa xếp được thì nói ra) kèm liên kết sang So sánh — mở lại màn thì không tự mở hộp hay tự chuyển trang nữa. Không có gì để nói
 * (`runSummary`) thì không vẽ gì, thẻ hành động phía trên đã nói. Chỉ câu là vùng `role="status"` (đọc lên khi lần chạy xong); đồng hồ đứng
 * ngoài vì đổi mỗi giây.
 */
export function RunBackgroundBar({ run, compareTo, onOpen }: { run: RunSnapshot; compareTo: string; onOpen: () => void }) {
  const t = useT()
  const { job } = run
  const summary = runSummary(run)
  if (job === null || summary === null) return null
  const { icon: Icon, tone, text } = SUMMARY[summary]
  return (
    <div data-run-bar className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border bg-bg px-4 py-3">
      <Icon className={cn('size-5 shrink-0', tone)} strokeWidth={1.5} aria-hidden />
      <p className="flex min-w-0 flex-1 items-baseline gap-2 text-body text-ink-1">
        <span role="status">{t(text)}</span>
        {summary === 'running' ? <RunClockText running={job.status === 'RUNNING'} serverElapsedMs={job.elapsedMs ?? null} /> : null}
      </p>
      {summary === 'running'
        ? <Button type="button" variant="secondary" size="sm" className={TOUCH} onClick={onOpen}>{t('serverRun.background.open')}</Button>
        : <Button variant="secondary" size="sm" className={TOUCH} asChild><Link to={compareTo}>{t('serverRun.viewPlans')}</Link></Button>}
    </div>
  )
}

const TOUCH = 'pointer-coarse:h-14'
const SUMMARY = {
  running: { icon: Gauge, tone: 'text-azure-700', text: 'serverRun.background.running' },
  done: { icon: CircleCheck, tone: 'text-success', text: 'serverRun.lastRunDone' },
  partial: { icon: CircleAlert, tone: 'text-warning', text: 'serverRun.lastRunPartial' },
} as const
