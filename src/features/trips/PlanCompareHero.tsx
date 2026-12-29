import { PageHero } from '@/components/PageHero'
import { StatusBadge, TripSubStatusTag } from '@/components/StatusBadge'
import { useT } from '@/lib/i18n'
import { TripMetaSkeleton } from './TripDetailSkeleton'
import type { TripDetail } from './trips-api'

/**
 * Dải trời của So sánh phương án (V2.3 `SoSanhPhuongAn.jpg`, LM-106): đường dẫn "Chuyến hàng / mã / So sánh phương án", tiêu đề và
 * chip trạng thái chuyến, dòng dữ liệu tên tuyến · số phương án đã lưu · xe (biển số mono). Card ma trận / trạng thái rỗng nằm dưới
 * dải. So sánh theo lần chạy (FE-5b-06): truyền `runPlans` thay `revisionCount` — dòng dữ liệu nói số phương án của lần chạy.
 */
export function PlanCompareHero({ tripId, detail, revisionCount, runPlans, loading }: {
  tripId: string
  detail: TripDetail | undefined
  revisionCount?: number
  /** Số phương án của lần chạy đang so (`?lan-chay=`). */
  runPlans?: number
  /** Đang đọc lần đầu: giữ chỗ dòng mô tả để dải trời không cao thêm khi dữ liệu về. */
  loading?: boolean
}) {
  const t = useT()
  const title = t('trips.compare.title')
  return (
    <PageHero
      crumbs={[
        { label: t('trips.list.title'), to: '/chuyen' },
        { label: tripId, to: `/chuyen/${tripId}`, mono: true },
        { label: title },
      ]}
      title={title}
      badge={detail ? (
        <span className="flex items-center gap-2">
          <StatusBadge status={detail.status} />
          <TripSubStatusTag sub={detail.sub} />
        </span>
      ) : undefined}
      description={detail && (runPlans !== undefined || revisionCount !== undefined) ? (
        <CompareMeta detail={detail} count={runPlans !== undefined ? t('trips.compare.candidates.subtitle', { count: runPlans }) : t('trips.compare.subtitle', { count: revisionCount ?? 0 })} />
      ) : loading ? <TripMetaSkeleton /> : undefined}
    />
  )
}

/** "Tuyến Q.7 – … · 3 phương án đã lưu · Hyundai HD210 60C-446.32" — tên xe trong kho là "tên · biển số", biển số mono. */
function CompareMeta({ detail, count }: { detail: TripDetail; count: string }) {
  const { trip, vehicle } = detail
  const cut = vehicle.name.lastIndexOf(' · ')
  return (
    <span className="inline-flex min-w-0 items-baseline gap-3">
      <span>{trip.name}</span>
      <span aria-hidden>·</span>
      <span>{count}</span>
      <span aria-hidden>·</span>
      <span>
        {cut === -1 ? vehicle.name : <>{vehicle.name.slice(0, cut)} <span className="font-mono text-caption text-cyan-200">{vehicle.name.slice(cut + 3)}</span></>}
      </span>
    </span>
  )
}
