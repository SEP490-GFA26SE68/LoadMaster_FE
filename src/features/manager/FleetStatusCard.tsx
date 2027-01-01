import { ArrowRight, CircleCheck, CircleOff, Truck, Wrench, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useCan } from '@/features/auth/useCan'
import { FLEET_STATUSES, type FleetStatus } from '@/features/fleet/vehicle-status'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { DashboardSummary } from './dashboard-summary'

/**
 * Icon và tint như ô trạng thái ở màn Đội xe (mục 4): sẵn sàng → xanh lá, vận hành → xanh dương, cần chú ý → hổ phách, ngừng sử dụng
 * (chỉ máy chủ có) → slate ngữ cảnh.
 */
const STATUS_GLYPH: Record<FleetStatus, { icon: LucideIcon; tint: string; bar: string }> = {
  available: { icon: CircleCheck, tint: 'bg-tint-green text-tint-green-fg', bar: 'bg-green-500' },
  in_use: { icon: Truck, tint: 'bg-tint-blue text-tint-blue-fg', bar: 'bg-cyan-500' },
  maintenance: { icon: Wrench, tint: 'bg-tint-amber text-tint-amber-fg', bar: 'bg-amber-500' },
  retired: { icon: CircleOff, tint: 'bg-tint-slate text-tint-slate-fg', bar: 'bg-n-400' },
}

/** Cả đội xe trên một thanh, mỗi trạng thái một đoạn theo số xe. Danh sách ngay dưới nói cùng con số nên thanh chỉ để nhìn. */
function FleetBar({ vehicles }: { vehicles: DashboardSummary['vehicles'] }) {
  if (vehicles.total <= 0) return null
  return (
    <div aria-hidden className="flex h-3 origin-left gap-0.5 overflow-hidden rounded-full motion-safe:animate-[lm-bar-grow_var(--dur-slow)_var(--ease-decelerate)]">
      {FLEET_STATUSES.filter((status) => vehicles.byStatus[status] > 0).map((status) => (
        <span key={status} className={STATUS_GLYPH[status].bar} style={{ flexGrow: vehicles.byStatus[status], flexBasis: 0 }} />
      ))}
    </div>
  )
}

/**
 * Thẻ đội xe (V2): tổng số xe rồi các trạng thái theo thứ tự và nhãn của màn Đội xe. Đếm trên cả đội lúc
 * đọc kho (`summary.vehicles`), không theo kỳ — thẻ nói rõ điều đó. Lối sang Đội xe chỉ hiện khi người dùng được xem đội xe.
 */
export function FleetStatusCard({ vehicles, className }: { vehicles: DashboardSummary['vehicles']; className?: string }) {
  const t = useT()
  const format = useFormat()
  const canViewFleet = useCan()('fleet.view')
  const titleId = useId()

  return (
    <section aria-labelledby={titleId} className={cn('flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-bg p-5 shadow-card', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id={titleId} className="text-h3 font-semibold text-ink-strong">{t('manager.fleet.title')}</h2>
        <span className="text-small text-ink-3 tabular-nums">{t('manager.fleet.total', { total: format.integer(vehicles.total) })}</span>
      </div>
      <FleetBar vehicles={vehicles} />
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {FLEET_STATUSES.map((status) => {
          const count = vehicles.byStatus[status]
          const { icon: Icon, tint } = STATUS_GLYPH[status]
          return (
            <li key={status} className="flex items-center gap-3 text-body text-ink-2">
              <span aria-hidden className={cn('grid size-7 flex-none place-items-center rounded-md', tint)}>
                <Icon className="size-4" strokeWidth={1.5} />
              </span>
              <span className="min-w-6 font-semibold text-ink-strong tabular-nums">{format.integer(count)}</span>
              <span>{t(`fleet.status.${status}`)}</span>
            </li>
          )
        })}
      </ul>
      {canViewFleet ? (
        <Button variant="secondary" asChild className="mt-auto self-start">
          <Link to="/doi-xe">
            {t('manager.fleet.open')}
            <ArrowRight strokeWidth={1.5} aria-hidden />
          </Link>
        </Button>
      ) : null}
    </section>
  )
}
