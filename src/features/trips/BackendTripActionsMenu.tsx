import { CircleX, Ellipsis, FileText, Pencil, Printer, Truck } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/DropdownMenu'
import { useCan } from '@/features/auth/useCan'
import { tripLabelsPath } from '@/features/package-pool/backend/packages-list'
import { useT } from '@/lib/i18n'
import { BackendCancelTripDialog } from './BackendCancelTripDialog'
import { isCancellableStatus, isEditableStatus } from './BackendTripWriteActions'
import { ChangeVehicleDialog } from './ChangeVehicleDialog'
import type { TripDetailApiResponse } from './trips-api'

/**
 * Việc ít dùng của Chi tiết chuyến bản máy chủ, gom sau nút "···" ở đầu màn: sửa, đổi xe (chuyến Đã lập kế hoạch; chuyến Nháp đổi xe ở form
 * sửa), in nhãn, báo cáo, huỷ. Không việc nào làm được thì không vẽ nút. Hộp thoại nằm ngoài menu để đóng xong con trỏ về nút "···".
 */
export function BackendTripActionsMenu({ trip, stopCount }: { trip: TripDetailApiResponse; stopCount: number }) {
  const t = useT()
  const can = useCan()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [changingVehicle, setChangingVehicle] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const canWrite = can('trips.edit')
  const path = `/chuyen/${encodeURIComponent(trip.tripCode)}`
  const edit = canWrite && isEditableStatus(trip.status)
  const changeVehicle = canWrite && trip.status === 'PLANNED'
  const cancel = canWrite && isCancellableStatus(trip.status)
  const labels = can('labels.print') && trip.status !== 'CANCELLED' && stopCount > 0
  // Báo cáo có số thật khi chuyến đã giao, hoặc bị huỷ lúc xe đang chạy
  const report = trip.status === 'DELIVERED' || (trip.status === 'CANCELLED' && trip.cancelledFromStatus === 'IN_TRANSIT')
  if (!edit && !changeVehicle && !cancel && !labels && !report) return null

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={triggerRef} variant="glass" className="size-10 px-0 [&_svg]:size-4.5" aria-label={t('trips.detail.actions')}>
            <Ellipsis strokeWidth={1.75} aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {edit ? (
            <DropdownMenuItem asChild>
              <Link to={`${path}/sua`}><Pencil strokeWidth={1.5} aria-hidden />{t('serverPlans.edit.open')}</Link>
            </DropdownMenuItem>
          ) : null}
          {changeVehicle ? (
            <DropdownMenuItem onSelect={() => setChangingVehicle(true)}>
              <Truck strokeWidth={1.5} aria-hidden />{t('trips.changeVehicle')}
            </DropdownMenuItem>
          ) : null}
          {labels ? (
            <DropdownMenuItem asChild>
              <Link to={tripLabelsPath(trip.tripCode)}><Printer strokeWidth={1.5} aria-hidden />{t('trips.packages.printLabels')}</Link>
            </DropdownMenuItem>
          ) : null}
          {report ? (
            <DropdownMenuItem asChild>
              <Link to={`${path}/bao-cao`}><FileText strokeWidth={1.5} aria-hidden />{t('tripReport.title')}</Link>
            </DropdownMenuItem>
          ) : null}
          {cancel ? (
            <DropdownMenuItem tone="danger" onSelect={() => setCancelling(true)}>
              <CircleX strokeWidth={1.5} aria-hidden />{t('serverPlans.cancel.open')}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {changeVehicle ? (
        <ChangeVehicleDialog tripId={String(trip.id)} open={changingVehicle} onOpenChange={setChangingVehicle} returnFocusTo={triggerRef} />
      ) : null}
      {cancel ? (
        <BackendCancelTripDialog tripId={String(trip.id)} tripCode={trip.tripCode} inTransit={trip.status === 'IN_TRANSIT'} open={cancelling} onOpenChange={setCancelling} returnFocusTo={triggerRef} />
      ) : null}
    </>
  )
}
