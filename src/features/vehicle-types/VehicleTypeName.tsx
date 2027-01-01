import { VehicleSideViewSlot } from '@/features/fleet/side-view/VehicleSideView'
import { typeSideView, type TypeMeasures } from './type-side-view'

/** Ô tên của bảng Loại xe, kho mẫu và máy chủ: hình xe nhìn ngang dựng từ số của loại, rồi tên. */
export function VehicleTypeName({ type }: { type: TypeMeasures & { readonly name: string } }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <VehicleSideViewSlot vehicle={typeSideView(type)} />
      <span className="line-clamp-2 min-w-0 whitespace-normal font-medium text-ink-strong">{type.name}</span>
    </span>
  )
}
