import { ScanLine, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { PackageVerify } from '@/components/PackageVerify'
import { PackageListPager, usePageSlice } from '@/components/PackageListPager'
import { Button } from '@/components/ui/Button'
import { useVehicleBodyStyle } from '@/features/vehicle-types/useVehicleTypesQuery'
import { adaptResult } from '@/features/viewer3d/scene-input'
import { useT } from '@/lib/i18n'
import { leftOutIds, type Revision, type Trip } from '@/lib/mock-db'
import type { PackagingKind } from '@/types/packaging-kind'
import { CargoPositionDialog } from './CargoPositionDialog'
import { DeliveryItemRow } from './DeliveryItemRow'
import { deliveryView } from './delivery-progress'
import { DriverGpsToggle } from './DriverGpsToggle'
import { DriverNavigation } from './DriverNavigation'
import { DriverNotice } from './DriverNotice'
import { stopDeliveries } from './driver-plan'
import { DriverStopHeader } from './DriverStopHeader'
import { ReportIssueDialog } from './ReportIssueDialog'
import { StopContactCard } from './StopContactCard'
import { StopEta } from './StopEta'
import { StopFooter } from './StopFooter'
import { StopMoreActions } from './StopMoreActions'
import { StopNotices } from './StopNotices'
import { StopProgress } from './StopProgress'
import { useDeliveryStop } from './useDeliveryStop'
import { useUnloadScan } from './useUnloadScan'

/**
 * Màn tài xế tại điểm giao (LM-061, LM-087, FE-6-06) — điện thoại, một tay, ngoài trời. Vùng chạm 56px, chữ 16px, một hành động chính
 * ở chân màn theo bước của luồng giao nhiều điểm (D-84): "Xuất phát" khi kho đã xếp xong; đang vận chuyển thì "Đã đến điểm n" — ghi giờ
 * đến thật — rồi mới tới "Hoàn tất điểm giao" (`StopFooter`, hỏi lại trước khi ghi). Kho chưa xếp xong thì chỉ xem trước điểm 1. Đang vận
 * chuyển có công tắc "Dùng GPS thật" đầu vùng cuộn (`DriverGpsToggle`, FE-6-13). Thẻ liên hệ có giờ đến dự kiến (hoặc giờ đến thật) và hạn
 * giao của điểm (`StopEta`).
 * Kiện, thứ tự dỡ lấy từ phương án kho đã xếp; kiện đã dỡ, sự cố và điểm đã hoàn tất đọc/ghi trong kho (D-47) — mở lại là đúng điểm.
 *
 * Lệch có chủ ý khỏi design: nút chỉ đường trong design màu primary — mỗi màn chỉ một nút primary (mục 5) nên đổi sang secondary;
 * nhãn nút chính viết hoa trong design — mục 5 cấm; bỏ thanh tab đáy vì các tab khác chưa có màn (LM-053, D-20).
 * *(V2.3 đợt 6)* Dải trời điều khiển đặc ở đầu, thông báo và công tắc GPS nằm trong vùng cuộn; "Sự cố trên đường" nằm sau nút
 * "Thêm" (`StopMoreActions`).
 *
 * Đã đến điểm thì nút phụ "Đối chiếu kiện dỡ" mở hộp đối chiếu ba mức (`PackageVerify`, FE-6-03) — cách duy nhất ghi một kiện "đã dỡ":
 * quét hoặc gõ mã từng kiện của điểm này; kiện của điểm khác được giải thích và không ghi; nhãn không đọc được thì xác nhận tay kèm lý
 * do, chờ điều phối viên duyệt. Còn xác nhận tay của điểm chờ duyệt thì chưa hoàn tất điểm được (FE-6-04) — lý do nằm ngay trên nút.
 * Mỗi dòng đã dỡ ghi cách đối chiếu; kiện khách từ chối ở lại xe và thành Hoàn trả. Dòng kiện không có nút đánh dấu tay.
 */
export function DeliveryStopView({ trip, plan, packaging }: {
  trip: Trip
  plan: Revision
  packaging: Readonly<Record<string, PackagingKind>>
}) {
  const t = useT()
  const { id, stops: tripStops, inputVersion } = trip
  // Dựng lại chỉ khi phương án, điểm giao hoặc bao bì của kiện đổi; mỗi lần đánh dấu dỡ chỉ đổi `trip.delivery`
  const model = useMemo(
    () => adaptResult({ trip: { id, stops: tripStops, inputVersion }, revision: plan, packaging }),
    [id, tripStops, inputVersion, plan, packaging],
  )
  const stops = useMemo(() => stopDeliveries(tripStops, model), [tripStops, model])
  const { bodyStyle: vehicleBodyStyle } = useVehicleBodyStyle(model.vehicle.id)
  const view = deliveryView(trip, stops)
  const actions = useDeliveryStop(trip.id, view)
  const scan = useUnloadScan(trip.id, view, stops)
  const [issueOpen, setIssueOpen] = useState(false)
  // Kiện không còn trên xe với khung 3D: đã dỡ ở mọi điểm, và kiện hỏng bị bỏ lại kho (chưa từng lên xe)
  const { delivery, loading } = trip
  const offVehicle = useMemo(
    () => new Set([...(delivery?.stops.flatMap((stop) => stop.unloadedIds) ?? []), ...leftOutIds({ loading })]),
    [delivery, loading],
  )
  const items = view?.items ?? []
  const slice = usePageSlice(items, {
    keyOf: (row) => row.item.id,
    stateOf: (row) => `${row.unloaded}:${row.returned}:${row.issue?.kind ?? ''}:${row.verification ?? ''}`,
  })
  // Chuyến không có điểm giao nào: vẫn giữ lối về danh sách (mục 10)
  if (!view) return <DriverNotice title={t('driver.noItems')} description="" />

  const arrived = view.arrivedAt !== undefined

  return (
    <div className="flex h-dvh flex-col bg-app text-body-lg">
      <DriverStopHeader stop={view.stop} stops={stops} completedStops={view.completedStops} />

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto px-4 pt-4 pb-4">
        <StopNotices view={view} />
        {view.mode === 'delivering' ? <DriverGpsToggle tripId={trip.id} /> : null}
        <DriverNavigation trip={trip} stopNumber={view.stop.number} stopName={view.stop.name} arrived={arrived} />
        <StopContactCard stop={view.stop}>
          <StopEta trip={trip} stopNumber={view.stop.number} arrivedAt={view.arrivedAt} delivering={view.mode === 'delivering'} />
        </StopContactCard>
        <StopProgress view={view} />

        <div className="flex flex-none flex-wrap gap-2 *:grow">
          {arrived && view.verifiable > 0 ? (
            <Button variant="secondary" size="touch" className="basis-full" onClick={() => scan.setOpen(true)}>
              <ScanLine strokeWidth={2} />
              {t('driver.scan.open')}
            </Button>
          ) : null}
          <CargoPositionDialog model={model} stopNumber={view.stop.number} doneIds={offVehicle} vehicleBodyStyle={vehicleBodyStyle} />
          {arrived && view.items.length > 0 ? (
            <Button variant="secondary" size="touch" onClick={() => setIssueOpen(true)}>
              <TriangleAlert strokeWidth={2} />
              {t('driver.issue.report')}
            </Button>
          ) : null}
          {view.mode === 'delivering' ? <StopMoreActions tripId={trip.id} /> : null}
        </div>

        {view.items.length > 0 ? (
          <div className="flex-none">
            <ul aria-label={view.stop.name} className="m-0 flex list-none flex-col overflow-hidden rounded-lg border border-border bg-bg p-0 shadow-card">
              {slice.items.map(({ item, unloaded, issue, returned, verification }) => (
                <DeliveryItemRow
                  key={item.id}
                  item={item}
                  done={unloaded}
                  verification={verification}
                  issueLabel={issue ? t(`common.deliveryIssueKinds.${issue.kind}`) : undefined}
                  returned={returned}
                />
              ))}
            </ul>
            <PackageListPager slice={slice} onPage={slice.setPage} />
          </div>
        ) : (
          <p className="m-0 flex-none rounded-lg border border-border bg-bg p-4 text-ink-2 shadow-card">{t('driver.noItems')}</p>
        )}

        {arrived ? (
          <span className="flex-none py-1 text-center text-ink-3">
            {view.remaining > 0 ? t('driver.remaining', { count: view.remaining }) : t('driver.allHandled')}
          </span>
        ) : null}
      </div>

      <StopFooter view={view} stops={stops} actions={actions} scanPending={scan.pending} />

      <ReportIssueDialog
        open={issueOpen}
        onOpenChange={setIssueOpen}
        stopNumber={view.stop.number}
        items={view.items}
        pending={actions.reporting}
        onSubmit={async (values) => {
          if (await actions.reportIssue(values)) setIssueOpen(false)
        }}
      />

      {arrived ? (
        <PackageVerify
          open={scan.open}
          onOpenChange={scan.setOpen}
          title={t('driver.scan.title', { number: view.stop.number })}
          description={t('driver.scan.description', { number: view.stop.number, done: view.unloadedCount, total: view.total })}
          onVerify={scan.handleVerify}
          candidates={scan.candidates}
          onManual={scan.handleManual}
          result={scan.result}
          pending={scan.pending}
        />
      ) : null}
    </div>
  )
}
