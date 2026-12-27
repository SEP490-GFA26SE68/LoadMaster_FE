import { StopDot } from '@/components/StopChip'
import { useT } from '@/lib/i18n'

/** Các điểm giao theo thứ tự đi ở phần "Hàng và xe" (cả hai nguồn): thứ tự đó quyết định kiện nào nằm gần cửa. Điểm chưa có tên thì chỉ còn số. */
export function SetupStopList({ stops }: { stops: readonly { id: string | number; name: string; address: string }[] }) {
  const t = useT()
  if (stops.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <p id="setup-stops" className="text-small text-ink-3">{t('serverPlans.setup.cargo.stops')}</p>
      <ol aria-labelledby="setup-stops" className="m-0 grid list-none gap-x-8 gap-y-2.5 p-0 lg:grid-cols-2">
        {stops.map((stop, index) => (
          <li key={stop.id} className="flex min-w-0 items-start gap-2.5">
            <StopDot stop={index + 1} className="size-6 text-small" />
            <span className="flex min-w-0 flex-col">
              <span className="line-clamp-2 text-body font-medium text-ink-1">{stop.name || t('common.stop', { number: index + 1 })}</span>
              {stop.address ? <span className="line-clamp-2 text-small text-ink-3">{stop.address}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
