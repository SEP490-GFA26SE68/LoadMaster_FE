import type { SideViewSource } from '@/features/fleet/side-view/side-view'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'

/** Số của loại xe mà hình nhìn ngang đọc; cùng tên trường ở kho mẫu và ở máy chủ. */
export type TypeMeasures = {
  readonly cargoLengthCm: number
  readonly cargoWidthCm: number
  readonly cargoHeightCm: number
  readonly payloadKg: number
  readonly obstacles?: SideViewSource['obstacles'] | null
  readonly bodyStyle?: VehicleBodyStyle | null
}

/** Loại xe theo tên trường của `VehicleSideView`. Loại xe không khai trục nên số trục và cỡ bánh suy từ tải trọng, như khung 3D. */
export function typeSideView(type: TypeMeasures): SideViewSource {
  return {
    innerLengthCm: type.cargoLengthCm,
    innerWidthCm: type.cargoWidthCm,
    innerHeightCm: type.cargoHeightCm,
    maxPayloadKg: type.payloadKg,
    obstacles: type.obstacles ?? undefined,
    bodyStyle: type.bodyStyle,
  }
}
