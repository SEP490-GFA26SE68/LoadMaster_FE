import { useT } from '@/lib/i18n'
import { CapacityMeasure } from './CapacityMeasure'
import type { OptimizationSetup } from './optimization-api'

/**
 * Phần "Sức chở" của thẻ tóm tắt ở Thiết lập tối ưu (kho mẫu): thể tích hàng so với lòng thùng và khối lượng hàng so với tải xe, tính từ
 * chuyến và xe đang chọn. Con số là số thật, không cắt về 100. Vượt tải chỉ là cảnh báo.
 */
export function SetupLimitsPanel({ setup }: { setup: OptimizationSetup }) {
  const t = useT()
  const { trip, vehicle } = setup
  const weightKg = trip.packages.reduce((sum, pkg) => sum + pkg.weightKg * pkg.quantity, 0)
  const volumeCm3 = trip.packages.reduce((sum, pkg) => sum + pkg.lengthCm * pkg.widthCm * pkg.heightCm * pkg.quantity, 0)
  const capacityCm3 = vehicle.innerLengthCm * vehicle.innerWidthCm * vehicle.innerHeightCm
  return (
    <section aria-labelledby="setup-limits" className="flex flex-col gap-4 p-5">
      <h2 id="setup-limits" className="font-display text-h3 leading-5.5 font-[650] text-ink-strong font-stretch-106%">{t('capacityCheck.title')}</h2>
      <CapacityMeasure kind="volume" cargo={volumeCm3 / 1e6} vehicle={capacityCm3 / 1e6} unit="m3" />
      <CapacityMeasure kind="weight" cargo={weightKg} vehicle={vehicle.maxPayloadKg} unit="kg" />
    </section>
  )
}
