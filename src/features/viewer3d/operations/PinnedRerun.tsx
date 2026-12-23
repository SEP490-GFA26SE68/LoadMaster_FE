import { Pin, RotateCw } from 'lucide-react'
import { useId } from 'react'
import { Button } from '@/components/ui/Button'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { GLASS_PANEL, GlassChip, MUTED } from '../panels/scene-ui'

/**
 * Kiện đã ghim ở hàng dưới phải khung 3D của Planner (FE-BL-02), bên trái thẻ xe / "Chi tiết": nhãn "N kiện đã ghim" (biểu tượng ghim
 * kèm chữ) và nút phụ "Chạy lại giữ ghim" — tối ưu lại với các kiện đó giữ nguyên chỗ. Hàng này nằm dưới cột nổi bên phải của
 * Planner (đặt chồng lên trên thì cột che mất nút) và thanh trên không thêm gì (đã đo ở 1.366 px). Không có kiện ghim thì không vẽ gì.
 * Ghim chưa lưu (draft chưa Duyệt) thì nút mờ kèm lý do trong khung nhỏ ngay trên nhóm: lần chạy lại đọc ghim từ phương án đã lưu. Nơi
 * gọi chặn vì luật khác (Planner bản máy chủ: chuyến chưa Đã lập kế hoạch) truyền `blockedReason`: nút mờ, câu đó đứng cùng chỗ. Hàng góc
 * hẹp lại (hộp "Chi tiết / Hiển thị" đang mở) thì nhóm chỉ còn biểu tượng và số kiện.
 */
export function PinnedRerun({ count, unsaved, blockedReason, onRerun }: { count: number; unsaved: boolean; blockedReason?: string; onRerun: () => void }) {
  const t = useT()
  const format = useFormat()
  const reasonId = useId()
  if (count === 0) return null
  const reason = blockedReason ?? (unsaved ? t('viewer.pins.unsaved') : undefined)
  const countLabel = t('viewer.pins.count', { count })
  return (
    <div className="pointer-events-auto relative flex shrink-0 items-end gap-2">
      <p id={reasonId} className={cn('text-caption', reason !== undefined ? ['absolute bottom-full left-0 mb-2 w-72 p-2 max-md:hidden', GLASS_PANEL] : 'sr-only', MUTED)}>
        {reason ?? t('viewer.pins.rerunHint')}
      </p>
      <GlassChip tone="cyan" size="pill" className="self-center" title={countLabel}><Pin strokeWidth={1.5} aria-hidden />
        <span className="@max-[51rem]/corner:sr-only">{countLabel}</span>
        <span aria-hidden className="hidden @max-[51rem]/corner:inline">{format.integer(count)}</span>
      </GlassChip>
      <Button variant="glass" className="hidden size-14 shrink-0 p-0 glass-dark md:flex xl:size-10 @min-[51rem]/corner:w-auto @min-[51rem]/corner:px-3.5" disabled={reason !== undefined}
        aria-label={t('viewer.pins.rerun')} title={t('viewer.pins.rerun')} aria-describedby={reasonId} onClick={onRerun}>
        <RotateCw strokeWidth={1.5} /><span className="hidden @min-[51rem]/corner:inline">{t('viewer.pins.rerun')}</span>
      </Button>
    </div>
  )
}
