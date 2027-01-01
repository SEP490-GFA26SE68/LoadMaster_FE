import { ClipboardCheck, Clock, Eye, Navigation, PackageCheck, TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import { DepartButton } from './DepartButton'
import { TripSubStatusTag } from '@/components/StatusBadge'
import { Button } from '@/components/ui/Button'
import { calendarDate } from '@/lib/calendar-date'
import { useFormat, useT } from '@/lib/i18n'
import { myTripGroup, type MyTripRow } from './my-trips'
import { MyTripStops, ServerMyTripStops } from './MyTripStops'
import { useDriverCapabilities } from './useDriverQueries'

/** Mở một chuyến ở màn điểm giao (hoặc tổng kết nếu đã hoàn thành). */
export function driverTripPath(tripId: string): string {
  return `/tai-xe/diem-giao?chuyen=${encodeURIComponent(tripId)}`
}

const SUB_TOUCH = 'h-8 px-3 text-body-lg'

/**
 * Một chuyến ở "Chuyến của tôi" (LM-087, FE-6-01; V2.3 đợt 6): mã chuyến kèm dòng phụ khi nhóm chưa nói đủ,
 * tuyến là tiêu đề, ngày chạy · số điểm · số kiện, xe, các điểm của chuyến kèm giờ đến (chỉ nhóm đang vận chuyển và xếp xong — `MyTripStops`)
 * và một nút 56px rộng hết thẻ theo nhóm — "Tiếp tục giao" (đang vận chuyển), "Mở chuyến" (xếp xong), "Xem tổng kết" (đã giao). Chuyến kho đang
 * soạn / xếp chỉ xem: nói lý do và có nút phụ "Xem trước" (màn điểm giao ở chế độ chỉ xem). Chuyến có xác nhận tay bị điều phối viên từ
 * chối nói rõ còn kiện phải kiểm lại (FE-6-04). Chữ 16px, chip 16px (mục 10).
 */
export function MyTripCard({ row, primary = false }: { row: MyTripRow; primary?: boolean }) {
  const t = useT()
  const format = useFormat()
  const caps = useDriverCapabilities()
  const preparing = myTripGroup(row) === 'preparing'
  const blockedId = useId()
  const OpenIcon = preparing ? Eye : row.status === 'IN_TRANSIT' ? Navigation : row.status === 'DELIVERED' ? ClipboardCheck : PackageCheck
  // Backend: chuyến Đang xếp hàng xuất phát ngay ở thẻ — máy chủ không mở màn điểm giao trước khi xe chạy; nút bật khi kho đã xếp xong
  const departs = caps.departFromList && row.status === 'LOADING'
  // Ngày chạy · số điểm · số kiện — phần nào backend chưa trả thì bỏ, không điền số thay
  const facts = [
    row.scheduledDate === undefined ? null : format.date(calendarDate(row.scheduledDate)),
    t('driver.list.stops', { count: row.stopCount }),
    row.packageCount === undefined ? null : t('common.packageCount', { count: row.packageCount }),
  ].filter((fact) => fact !== null)

  // Danh sách điểm đã cho thấy đang ở điểm nào; dòng này chỉ thay khi chưa có danh sách
  const atStop = row.status === 'IN_TRANSIT' && row.currentStop !== undefined
    ? <p className="m-0 font-semibold text-ink-strong">{t('driver.list.atStop', { number: row.currentStop, total: row.stopCount })}</p>
    : null

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-bg p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="font-mono text-body-lg leading-6 font-semibold text-ink-1">{row.code ?? row.id}</h3>
        {/* Tên nhóm đã nói trạng thái: thẻ chỉ thêm điều nhóm chưa nói (kho xếp tới đâu, xác nhận tay chờ duyệt) */}
        {row.sub?.kind === 'loaded' ? null : <TripSubStatusTag sub={row.sub} className={SUB_TOUCH} />}
        <TripSubStatusTag sub={row.manualSub} className={SUB_TOUCH} />
      </div>
      {row.name === undefined ? null : (
        <p className="m-0 font-display text-h2 leading-6 font-bold text-pretty text-ink-strong font-stretch-106%">{row.name}</p>
      )}
      <p className="m-0 font-medium text-ink-2">{facts.join(' · ')}</p>
      {/* Tên xe có biển số: dòng riêng để biển số không bị ngắt ở dấu gạch trên điện thoại */}
      <p className="m-0 text-ink-3">{row.vehicleName}</p>

      {caps.backend ? (
        row.status === 'IN_TRANSIT' || row.sub?.kind === 'loaded' ? (
          <ServerMyTripStops tripId={row.id} tripCode={row.code ?? row.id} fallback={atStop} />
        ) : null
      ) : row.stops.length > 0 ? (
        <MyTripStops row={row} />
      ) : atStop}
      {row.recheck > 0 ? (
        <p className="m-0 flex items-start gap-2 rounded-lg border border-badge-danger-border bg-badge-danger-bg px-3 py-2 font-medium text-badge-danger-fg">
          <TriangleAlert className="mt-0.5 size-5 flex-none" strokeWidth={2} aria-hidden />
          {t('driver.list.recheck', { count: row.recheck })}
        </p>
      ) : null}
      {preparing ? (
        <p id={departs ? blockedId : undefined} className="m-0 flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-ink-2">
          <Clock className="mt-0.5 size-5 flex-none" strokeWidth={1.5} aria-hidden />
          {t(departs ? 'driver.backend.departNote' : 'driver.list.waitingLoading')}
        </p>
      ) : null}
      {row.status === 'DELIVERED' && row.completedAt ? (
        <p className="m-0 text-ink-2">
          {t('driver.list.completed', { time: format.time(row.completedAt), date: format.date(row.completedAt) })}
          {row.issueCount > 0 ? <span className="font-semibold text-badge-warning-fg"> · {t('driver.list.issues', { count: row.issueCount })}</span> : null}
        </p>
      ) : null}

      {departs ? <DepartButton tripId={row.id} href={driverTripPath(row.id)} primary={primary} blockedBy={preparing ? blockedId : undefined} /> : (
        <Button asChild variant={primary ? 'primary' : 'secondary'} size="touch" block>
          <Link to={driverTripPath(row.id)}>
            <OpenIcon strokeWidth={1.75} />
            {preparing ? t('driver.list.preview')
              : row.status === 'IN_TRANSIT' ? t('driver.list.resume')
              : row.status === 'DELIVERED' ? t('driver.list.viewSummary') : t('driver.list.open')}
          </Link>
        </Button>
      )}
    </li>
  )
}
