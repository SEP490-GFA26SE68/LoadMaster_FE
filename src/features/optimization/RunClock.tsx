import { memo } from 'react'
import { useT } from '@/lib/i18n'
import { formatClock, timeShare } from './run-clock'
import { useRunClock } from './useRunClock'

type ClockProps = { running: boolean; serverElapsedMs: number | null }

/** Đầu hộp chạy (`DialogHeader`): dưới 768 px được xuống hàng cho câu "đang hoàn tất" của `RunClock`. */
export const RUN_HEADER = 'max-md:flex-wrap max-md:gap-y-2 max-md:px-5 max-md:pt-3'

/**
 * Đồng hồ `mm:ss` của lần chạy cạnh giới hạn tính, thanh thời gian dừng ở đầy; quá giới hạn thì một câu "đang hoàn tất". Tự giữ nhịp giây:
 * mỗi giây chỉ thành phần này vẽ lại, không kéo theo hình thùng xe; thanh nhích thẳng theo giây, không chuyển động — mỗi giây chỉ vài px, mà
 * chuyển động ở đầu hộp cùng lúc với vòng quay ở danh sách bước thì trình duyệt phải ghép lại cả vùng ở giữa. Chưa chạy thì không vẽ gì.
 * Đặt trong `DialogHeader` có `RUN_HEADER`: dưới 768 px câu "đang hoàn tất" xuống hàng riêng, không ép tiêu đề của hộp.
 */
export const RunClock = memo(function RunClock({ running, serverElapsedMs, limitSec }: ClockProps & { limitSec: number | null }) {
  const t = useT()
  const elapsedMs = useRunClock(running, serverElapsedMs)
  if (elapsedMs === null) return null
  const share = timeShare(elapsedMs, limitSec)
  return (
    <div data-run-clock className="contents md:flex md:flex-none md:flex-col md:items-end md:gap-1.5">
      <div className="flex flex-none flex-col items-end gap-1.5">
        <span className="flex items-baseline gap-2">
          <span className="sr-only">{t('serverRun.clock.label')}</span>
          <span data-run-elapsed className="font-mono text-h2 leading-6 font-medium tabular-nums text-ink-strong">{formatClock(elapsedMs)}</span>
          {limitSec === null ? null : (
            <span className="text-small text-ink-3 max-sm:sr-only">{t('serverRun.clock.limit', { limit: formatClock(limitSec * 1000) })}</span>
          )}
        </span>
        {share === null ? null : (
          <span aria-hidden className="block h-1.5 w-full min-w-20 overflow-hidden rounded-full bg-n-100">
            <span
              data-run-time-bar
              className="block h-full origin-left rounded-full bg-azure-500"
              style={{ transform: `scaleX(${share.fraction.toFixed(3)})` }}
            />
          </span>
        )}
      </div>
      {/* Từ 768 px nằm trong khoảng trống dưới đầu hộp: quá giờ mà hộp không cao thêm (1.366 × 768 vẫn không cuộn). */}
      {share?.over ? <span data-run-finishing className="basis-full text-small text-ink-2 md:-mb-6 md:basis-auto">{t('serverRun.clock.finishing')}</span> : null}
    </div>
  )
})

/** Chỉ con số `mm:ss`, cho dải "Đang chạy" của Thiết lập tối ưu khi hộp đã đóng. */
export const RunClockText = memo(function RunClockText({ running, serverElapsedMs }: ClockProps) {
  const elapsedMs = useRunClock(running, serverElapsedMs)
  return elapsedMs === null ? null : <span data-run-elapsed className="font-mono tabular-nums">{formatClock(elapsedMs)}</span>
})
