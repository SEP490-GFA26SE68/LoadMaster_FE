import { TopViewFigure } from '@/features/fleet/FleetCells'
import { useFormat, useT } from '@/lib/i18n'
import { typeTopView } from './type-top-view'
import type { VehicleType } from './vehicle-types-api'

/** Lòng thùng của loại xe nhìn từ trên: cùng hình, cùng tỉ lệ và cùng phía cửa sau với cột Lòng thùng của Đội xe. */
export function VehicleTypeMiniPreview({ vehicleType }: { vehicleType: VehicleType }) {
  const t = useT()
  const format = useFormat()
  const { cargoLengthCm: length, cargoWidthCm: width, cargoHeightCm: height } = vehicleType
  if (!(length > 0 && width > 0)) return <span className="text-small text-ink-3">—</span>
  return (
    <span
      role="img"
      aria-label={t('vehicleTypes.server.miniPreview', { length: format.integer(length), width: format.integer(width) })}
      title={format.dimensions(length, width, height)}
      className="flex w-fit items-center"
    >
      <TopViewFigure vehicle={typeTopView(vehicleType)} />
    </span>
  )
}
