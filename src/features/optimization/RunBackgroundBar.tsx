import { CircleCheck, Gauge } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { RunClockText } from './RunClock'
import type { RunSnapshot } from './useBackendOptimizationAction'

/**
 * Dải một dòng ở màn Thiết lập khi hộp chạy đang đóng. Lần chạy còn chạy: "Đang chạy · 00:19" kèm nút mở lại hộp. Lần chạy đã xong: một câu
 * kèm liên kết sang So sánh — mở lại màn thì không tự mở hộp hay tự chuyển trang nữa. Chưa đọc được trạng thái, hoặc lỗi hẳn: không vẽ gì,
 * thẻ hành động phía trên đã nói. Không phải vùng `role="status"`: đồng hồ đổi mỗi giây.
 */
export function RunBackgroundBar({ run, compareTo, onOpen }: { run: RunSnapshot; compareTo: string; onOpen: () => void }) {
  const t = useT()
  const { job } = run
  if (job === null || run.error) return null
  if (job.finished) {
    return (run.plans?.length ?? 0) === 0 ? null : (
      <div className={BAR}>
        <CircleCheck className="size-5 shrink-0 text-success" strokeWidth={1.5} aria-hidden />
        <p className="min-w-0 flex-1 text-body text-ink-1">{t('serverRun.lastRunDone')}</p>
        <Button variant="secondary" size="sm" className="pointer-coarse:h-14" asChild><Link to={compareTo}>{t('serverRun.viewPlans')}</Link></Button>
      </div>
    )
  }
  return (
    <div className={BAR}>
      <Gauge className="size-5 shrink-0 text-azure-700" strokeWidth={1.5} aria-hidden />
      <p className="flex min-w-0 flex-1 items-baseline gap-2 text-body text-ink-1">
        <span>{t('serverRun.background.running')}</span>
        <RunClockText running={job.status === 'RUNNING'} serverElapsedMs={job.elapsedMs ?? null} />
      </p>
      <Button type="button" variant="secondary" size="sm" className="pointer-coarse:h-14" onClick={onOpen}>{t('serverRun.background.open')}</Button>
    </div>
  )
}

const BAR = 'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border bg-bg px-4 py-3'
