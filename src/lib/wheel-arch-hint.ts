import { isVanBodyStyle, type VehicleBodyStyle } from '@/types/vehicle-body-style'

/**
 * Khoang xe van thật có hốc bánh lấn vào. Loại xe khai kiểu van mà chưa khai vật cản hốc bánh thì màn nhắc một câu: khung 3D không bao
 * giờ tự vẽ thêm hốc bánh, và bộ tối ưu không biết chỗ đó đã bị chiếm. Chưa khai kiểu thân (khung 3D tự chọn dáng) thì không nhắc.
 */
export function needsWheelArchHint(
  bodyStyle: VehicleBodyStyle | undefined,
  obstacles: readonly { readonly type?: string }[],
): boolean {
  return isVanBodyStyle(bodyStyle) && !obstacles.some(({ type }) => type === 'WHEEL_ARCH')
}
