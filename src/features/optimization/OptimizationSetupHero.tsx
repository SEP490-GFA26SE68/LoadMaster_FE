import type { ReactNode } from 'react'
import { PageHero } from '@/components/PageHero'
import { StatusBadge, TripSubStatusTag } from '@/components/StatusBadge'
import { useRunDateText } from '@/features/trips/trip-form-dates'
import { useT } from '@/lib/i18n'
import type { OptimizationSetup } from './optimization-api'

/**
 * Dải trời của Thiết lập tối ưu: đường dẫn "Chuyến hàng / mã / Thiết lập tối ưu", tiêu đề và chip trạng thái chuyến (kèm dòng phụ lỗi
 * thời), dòng dữ liệu của chuyến (tên · ngày chạy · tài xế — xe ở phần 1). Nút chạy nằm cạnh giá credit ở cột tóm tắt (`SetupCreditPanel`).
 * `children`: banner khoá nằm trong dải, dưới dòng dữ liệu.
 */
export function OptimizationSetupHero({ tripId, setup, children }: {
  tripId: string
  setup: OptimizationSetup | undefined
  children?: ReactNode
}) {
  const t = useT()
  return (
    <PageHero
      crumbs={[
        { label: t('trips.list.title'), to: '/chuyen' },
        { label: tripId, to: `/chuyen/${tripId}`, mono: true },
        { label: t('optimization.title') },
      ]}
      title={t('optimization.title')}
      badge={setup ? (
        <span className="flex items-center gap-2">
          <StatusBadge status={setup.status} />
          <TripSubStatusTag sub={setup.sub} />
        </span>
      ) : undefined}
      description={setup ? <TripLine setup={setup} /> : undefined}
    >
      {children ? <div className="flex flex-col gap-3 px-5 pt-1 pb-5">{children}</div> : null}
    </PageHero>
  )
}

/** "Tuyến Tân An – Dĩ An · Thứ Bảy, 26/09/2026 · Chưa gán tài xế" — dữ liệu của chuyến, không phải câu mô tả. */
function TripLine({ setup }: { setup: OptimizationSetup }) {
  const t = useT()
  const runDate = useRunDateText()
  const { trip, driverName } = setup
  const parts = [trip.name, runDate.withDay(trip.scheduledDate) ?? trip.scheduledDate, driverName ?? t('trips.detail.noDriver')]
  return (
    <span className="inline-flex min-w-0 flex-wrap items-baseline gap-x-3">
      {parts.map((part, index) => (
        <span key={`${part}-${index}`} className="inline-flex items-baseline gap-3">
          {index > 0 ? <span aria-hidden>·</span> : null}
          <span>{part}</span>
        </span>
      ))}
    </span>
  )
}
