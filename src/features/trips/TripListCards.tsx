import { Boxes, Gauge, MapPin, Truck, UserRound, X, type LucideIcon } from 'lucide-react'
import { Fragment, useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import { StatusBadge, TripSubStatusTag } from '@/components/StatusBadge'
import { Button } from '@/components/ui/Button'
import { TOUCH_CONTROL } from '@/components/touch-control'
import { useFormat, useT } from '@/lib/i18n'
import { stopColor, stopForeground } from '@/lib/stops'
import { splitVehicleName, type TripRow } from './trip-list'
import { TripDateLabel, TripRunDate } from './TripListDateGroup'

/** Chuyến liền nhau cùng ngày chạy; `date` rỗng khi danh sách không nhóm (sắp theo cột khác). */
export type TripCardSection = { readonly date: string; readonly trips: readonly TripRow[] }

const TOUCH_TAG = 'pointer-coarse:h-8 pointer-coarse:px-2.5 pointer-coarse:text-body-lg'

/**
 * Danh sách chuyến dưới 768 px: mỗi chuyến một thẻ, nhóm theo ngày chạy như bảng. Cả thẻ là một vùng chạm — liên kết mã chuyến phủ
 * kín thẻ — nên bàn phím và trình đọc màn hình chỉ gặp một liên kết mỗi chuyến. Thẻ hiện mờ dần một lượt khi danh sách vừa dựng.
 */
export function TripListCards({ sections, countsByDate, today, showVolume, onClearFilters }: {
  sections: readonly TripCardSection[]
  countsByDate: ReadonlyMap<string, number>
  today: string
  /** Nguồn dữ liệu có phương án xếp hàng (kho mẫu): thẻ nói lấp đầy, hoặc chưa tối ưu. */
  showVolume: boolean
  onClearFilters: () => void
}) {
  const t = useT()
  const id = useId()
  if (sections.every((section) => section.trips.length === 0)) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-lg border border-border bg-bg px-4 py-10 text-center shadow-card">
        <span className="text-body text-text-2 pointer-coarse:text-body-lg">{t('common.table.noMatch')}</span>
        <Button variant="secondary" className={TOUCH_CONTROL} onClick={onClearFilters}>
          <X strokeWidth={1.5} />
          {t('common.filters.clear')}
        </Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-5 motion-safe:animate-[lm-fade-in_200ms_var(--ease-standard)]">
      {sections.map(({ date, trips }) => {
        const cards = (
          <ul className="flex flex-col gap-2.5">
            {trips.map((trip) => <TripCard key={trip.id} trip={trip} today={today} showDate={date === ''} showVolume={showVolume} />)}
          </ul>
        )
        if (date === '') return <Fragment key="all">{cards}</Fragment>
        const headingId = `${id}-${date}`
        return (
          <section key={date} aria-labelledby={headingId} className="flex flex-col gap-2.5">
            <h2 id={headingId} className="text-body font-semibold text-ink-2 pointer-coarse:text-body-lg">
              <TripDateLabel
                date={date}
                today={today}
                count={countsByDate.get(date) ?? trips.length}
                tagClassName="pointer-coarse:h-7 pointer-coarse:text-body-lg"
              />
            </h2>
            {cards}
          </section>
        )
      })}
    </div>
  )
}

/** Trường không có giá trị thì bỏ hẳn, không để dấu gạch hay số 0: máy chủ không trả số kiện và số điểm giao ở danh sách. */
function TripCard({ trip, today, showDate, showVolume }: { trip: TripRow; today: string; showDate: boolean; showVolume: boolean }) {
  const t = useT()
  const format = useFormat()
  const { model, plate } = splitVehicleName(trip.vehicleName)
  const unrouted = trip.status === 'PLANNED' && !trip.hasActiveRoutePlan
  const stops = [
    trip.stopCount > 0 ? t('trips.list.stopsShort', { count: trip.stopCount }) : null,
    unrouted ? t('trips.list.routeNotOptimized') : null,
  ].filter((part) => part !== null)
  return (
    <li className="relative rounded-lg border border-border bg-bg p-3.5 shadow-card transition-colors duration-(--dur-fast) ease-standard hover:border-line-strong has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-primary">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <Link
          to={`/chuyen/${trip.id}`}
          className="font-mono text-caption text-ink-2 outline-none after:absolute after:inset-0 after:rounded-lg pointer-coarse:text-body-lg"
        >
          {trip.tripCode ?? trip.id}
        </Link>
        <StatusBadge status={trip.status} className={TOUCH_TAG} />
      </div>
      <h3 className="mt-1.5 text-body-lg font-semibold break-words text-ink-strong">{trip.name}</h3>
      {trip.sub || trip.extraSub ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <TripSubStatusTag sub={trip.sub} className={TOUCH_TAG} />
          <TripSubStatusTag sub={trip.extraSub} className={TOUCH_TAG} />
        </div>
      ) : null}
      {trip.stopCount > 0 ? <StopStrip count={trip.stopCount} /> : null}
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-body text-ink-2 pointer-coarse:text-body-lg">
        {showDate && trip.scheduledDate ? <p className="w-full"><TripRunDate date={trip.scheduledDate} today={today} /></p> : null}
        {stops.length > 0 ? <Fact icon={MapPin} title={trip.route || undefined}>{stops.join(' · ')}</Fact> : null}
        {trip.packageCount > 0 ? <Fact icon={Boxes}>{t('common.packageCount', { count: trip.packageCount })}</Fact> : null}
        {showVolume ? (
          <Fact icon={Gauge}>
            {trip.volumePercent === null ? t('trips.list.notOptimized') : `${t('trips.list.volume')} ${format.percent(trip.volumePercent)}`}
          </Fact>
        ) : null}
        {model ? <Fact icon={Truck}>{model} {plate ? <span className="font-mono whitespace-nowrap">{plate}</span> : null}</Fact> : null}
        <Fact icon={UserRound}>{trip.driverName ?? t('trips.list.unassignedDriver')}</Fact>
      </div>
    </li>
  )
}

function Fact({ icon: Icon, title, children }: { icon: LucideIcon; title?: string; children: ReactNode }) {
  return (
    <p title={title} className="flex min-w-0 items-start gap-1.5">
      <Icon aria-hidden className="mt-0.5 size-4 flex-none text-ink-3 pointer-coarse:mt-1" strokeWidth={1.5} />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  )
}

const MAX_STOPS = 8

/** Dải điểm giao theo thứ tự đi: ô số tô màu định danh nối bằng vạch. Trang trí — số điểm bằng chữ nằm ngay dưới. */
function StopStrip({ count }: { count: number }) {
  const format = useFormat()
  const shown = count > MAX_STOPS ? MAX_STOPS - 1 : count
  return (
    <div aria-hidden className="mt-2.5 flex items-center gap-1">
      {Array.from({ length: shown }, (_, index) => index + 1).map((stop) => (
        <Fragment key={stop}>
          {stop > 1 ? <span className="h-0.5 min-w-1 flex-1 bg-border" /> : null}
          <span
            className="grid size-5.5 flex-none place-items-center rounded-sm text-caption leading-none font-semibold tabular-nums pointer-coarse:size-7 pointer-coarse:text-body-lg"
            style={{ background: stopColor(stop), color: stopForeground(stop) }}
          >
            {stop}
          </span>
        </Fragment>
      ))}
      {count > shown ? <span className="ml-1 flex-none text-body font-semibold text-ink-2 pointer-coarse:text-body-lg">+{format.integer(count - shown)}</span> : null}
    </div>
  )
}
