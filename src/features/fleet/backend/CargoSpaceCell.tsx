import { typeTopView } from '@/features/vehicle-types/backend/type-top-view'
import { useFormat } from '@/lib/i18n'
import { TopViewFigure } from '../FleetCells'
import { useFleetType } from './FleetTypesContext'

/** Lòng thùng và tải trọng của xe, theo loại xe đang gắn (máy chủ chỉ khai số ở loại xe). Loại chưa đọc được thì "—", không bịa số. */
export function CargoSpaceCell({ typeId }: { typeId: string }) {
  const format = useFormat()
  const type = useFleetType(typeId)
  if (!type) return <span className="text-ink-3">—</span>
  return (
    <span className="flex items-center gap-4">
      <span className="flex w-32 flex-none items-center">
        <TopViewFigure vehicle={typeTopView(type)} />
      </span>
      <span className="flex flex-col font-mono text-caption whitespace-nowrap">
        <span className="text-ink-1">{format.dimensions(type.cargoLengthCm, type.cargoWidthCm, type.cargoHeightCm)}</span>
        <span className="font-semibold text-ink-strong">{format.weight(type.payloadKg)}</span>
      </span>
    </span>
  )
}
