import { TriangleAlert } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { needsWheelArchHint } from '@/lib/wheel-arch-hint'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'

/**
 * Câu nhắc khai hốc bánh của xe van, một chữ ở mọi nơi: bảng thông số xe của Planner (`tone="dark"`), form xe và form loại xe.
 * Không cần nhắc thì không vẽ gì.
 */
export function WheelArchHint({ bodyStyle, obstacles, tone = 'light', className }: {
  bodyStyle: VehicleBodyStyle | undefined
  obstacles: readonly { readonly type?: string }[]
  tone?: 'light' | 'dark'
  className?: string
}) {
  const t = useT()
  if (!needsWheelArchHint(bodyStyle, obstacles)) return null
  return (
    <p className={cn('m-0 flex items-start gap-2', tone === 'dark' ? 'text-glass-dark-text' : 'text-ink-2', className)}>
      <TriangleAlert aria-hidden strokeWidth={1.5} className={cn('mt-0.5 size-4 flex-none', tone === 'dark' ? 'text-amber-200' : 'text-warning')} />
      <span>{t('viewer.vehicle.wheelArchHint')}</span>
    </p>
  )
}
