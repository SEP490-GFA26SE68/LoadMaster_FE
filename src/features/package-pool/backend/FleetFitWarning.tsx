import { useMemo } from 'react'
import { useWatch, type Control } from 'react-hook-form'

import { Banner } from '@/components/Banner'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { useVehicleTypeCatalogQuery } from '@/features/vehicle-types/backend/useVehicleTypesQuery'
import { useFormat, useT } from '@/lib/i18n'

import { fleetFitWarnings, type FleetBox } from './fleet-fit'
import type { PackageFormValues } from './package-form-schema'

/**
 * Cảnh báo theo đội xe dưới phần kích thước / khối lượng của form kiện (máy chủ), không chặn lưu: kiện nặng hơn tải trọng của mọi xe, hoặc
 * không hướng đặt nào lọt lòng thùng của xe nào — kèm xe lớn nhất để so. Đội xe là các loại xe đang có xe của công ty (danh mục loại xe,
 * cùng truy vấn màn Loại xe); chỉ đọc khi người xem có `fleet.view`. Đọc lỗi hay chưa có xe nào thì không nói gì.
 */
export function FleetFitWarning({ control }: { control: Control<PackageFormValues> }) {
  const canView = can(useAuthSafe()?.user?.role, 'fleet.view')
  return canView ? <FleetFitWarningBody control={control} /> : null
}

function FleetFitWarningBody({ control }: { control: Control<PackageFormValues> }) {
  const t = useT()
  const format = useFormat()
  const catalog = useVehicleTypeCatalogQuery()
  const [lengthCm, widthCm, heightCm, weightKg, orientation, uprightOnly] = useWatch({
    control,
    name: ['lengthCm', 'widthCm', 'heightCm', 'weightKg', 'orientation', 'uprightOnly'],
  })
  const fleet = useMemo<FleetBox[]>(() => (catalog.data ?? []).filter((type) => type.vehicleCount > 0).map((type) => ({
    name: type.name, lengthCm: type.cargoLengthCm, widthCm: type.cargoWidthCm, heightCm: type.cargoHeightCm, payloadKg: type.payloadKg,
  })), [catalog.data])
  if (catalog.isError) return null
  const warnings = fleetFitWarnings({ lengthCm, widthCm, heightCm, weightKg, orientation, uprightOnly: uprightOnly === true }, fleet)
  if (warnings.length === 0) return null
  return (
    <Banner tone="warning">
      <ul data-fleet-fit className="m-0 flex list-none flex-col gap-1 p-0 pointer-coarse:text-body-lg">
        {warnings.map((warning) => (
          <li key={warning.code}>
            {warning.code === 'TOO_HEAVY'
              ? t('packingSuggestion.fleet.tooHeavy', { weight: format.weight(warning.weightKg), vehicle: warning.vehicle.name, payload: format.weight(warning.vehicle.payloadKg) })
              : t('packingSuggestion.fleet.tooLarge', {
                size: format.dimensions(warning.lengthCm, warning.widthCm, warning.heightCm),
                vehicle: warning.vehicle.name,
                space: format.dimensions(warning.vehicle.lengthCm, warning.vehicle.widthCm, warning.vehicle.heightCm),
              })}
          </li>
        ))}
      </ul>
    </Banner>
  )
}
