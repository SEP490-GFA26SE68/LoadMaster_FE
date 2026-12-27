import { Package, Truck } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { disabledClass, fieldBoxClass, fieldLabelClass, focusClass } from '@/components/ui/field-styles'
import { VehicleStatusBadge } from '@/features/fleet/VehicleStatusBadge'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { OptimizationSetup } from './optimization-api'
import { SetupFact } from './SetupFact'
import { SetupStopList } from './SetupStopList'
import { useChangeVehicleMutation } from './useOptimizationSetup'

export const SETUP_LINK = 'inline-flex items-center gap-1.5 self-start rounded-sm text-small font-medium text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-14'

/** `id` của ô chọn xe: nút "Đổi xe" ở danh sách kiểm tra đưa con trỏ về đây. */
export const VEHICLE_SELECT_ID = 'toi-uu-xe'

/**
 * Phần 1 "Hàng và xe" của Thiết lập tối ưu (kho mẫu): lần chạy sẽ xếp gì — số kiện, xe đổi được tại chỗ kèm cỡ lòng thùng và cửa, các
 * điểm giao theo thứ tự đi. Khối lượng và tải xe nằm ở phần "Sức chở", không nhắc lại. Xe bảo dưỡng hiện kèm lý do nhưng không chọn được
 * (D-53); trạng thái xe chỉ hiện khi khác "Sẵn sàng". Chuyến đã khoá (`locked`, D-45) thì không đổi xe.
 */
export function SetupContextPanels({ tripId, setup, locked = false }: { tripId: string; setup: OptimizationSetup; locked?: boolean }) {
  const t = useT()
  const format = useFormat()
  const changeVehicle = useChangeVehicleMutation(tripId)
  const { vehicle, trip } = setup
  const instances = trip.packages.reduce((sum, pkg) => sum + pkg.quantity, 0)
  const status = setup.vehicleStatus[vehicle.id]

  function handleVehicleChange(vehicleId: string) {
    changeVehicle.mutate(vehicleId, { onError: (error) => toast.error(dataErrorMessage(error, t)) })
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
        <div className="flex flex-col gap-1.5">
          <dl className="m-0">
            <SetupFact label={t('optimization.cargo.packages')}>{t('optimization.cargo.value', { count: instances, lines: format.integer(trip.packages.length) })}</SetupFact>
          </dl>
          <Link to={`/chuyen/${tripId}`} className={SETUP_LINK}><Package aria-hidden className="size-4" strokeWidth={1.75} />{t('optimization.editPackages')}</Link>
        </div>
        <div className="flex min-w-0 flex-1 basis-80 flex-col gap-1.5">
          <label className={cn('flex flex-col gap-1.5', fieldLabelClass)}>
            {t('optimization.vehicle')}
            <select
              id={VEHICLE_SELECT_ID}
              value={vehicle.id}
              disabled={locked || changeVehicle.isPending}
              onChange={(event) => handleVehicleChange(event.target.value)}
              className={cn('h-10 px-3 font-normal', fieldBoxClass(false), focusClass, disabledClass)}
            >
              {setup.vehicles.map((item) => {
                const maintenance = setup.vehicleStatus[item.id] === 'maintenance'
                return (
                  <option key={item.id} value={item.id} disabled={maintenance && item.id !== vehicle.id}>
                    {maintenance ? t('trips.create.vehicleMaintenance', { name: item.name }) : item.name}
                  </option>
                )
              })}
            </select>
          </label>
          <p className="text-small text-ink-3 tabular-nums">
            {t('optimization.cargo.vehicleSize', {
              space: format.dimensions(vehicle.innerLengthCm, vehicle.innerWidthCm, vehicle.innerHeightCm),
              door: format.widthByHeight(vehicle.doorWidthCm, vehicle.doorHeightCm),
            })}
            {vehicle.obstacles.length > 0 ? ` · ${t('optimization.cargo.obstacles', { count: vehicle.obstacles.length })}` : null}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link to={`/doi-xe/${vehicle.id}`} className={SETUP_LINK}><Truck aria-hidden className="size-4" strokeWidth={1.75} />{t('optimization.editVehicle')}</Link>
            {status && status !== 'available' ? <VehicleStatusBadge status={status} /> : null}
          </div>
        </div>
      </div>
      <SetupStopList stops={trip.stops.map((stop) => ({ id: stop.id, name: stop.name.trim(), address: stop.address.trim() }))} />
    </div>
  )
}
