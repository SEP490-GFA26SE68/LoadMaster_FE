import type { CameraPreset } from '@/features/viewer3d/viewer-types'
import type { VehicleConfig } from '@/domain/models'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { vehicleFrameKey } from './truck-layout'
import type { Vec3 } from './units'

/** Chỗ đứng của camera ở từng góc nhìn, tính từ tâm lòng thùng (gốc thế giới); `CameraRig` nhân lên cho vừa khung. */
export const PRESET_POSITIONS: Record<CameraPreset, Vec3> = {
  'goc-cheo': [8.5, 5.2, 7],
  // Chếch ba phần tư từ trước mũi, bên trái xe: thấy mặt cabin (chỗ mỗi loại xe khác nhau nhất) và cả hông thùng có hàng.
  truoc: [-7.5, 3.4, 4.6],
  'cua-sau': [10.5, 2.5, 0.001],
  'ben-hong': [0.001, 3, 9.5],
  tren: [0.001, 11, 0.01],
  // Từ dưới đất nhìn chếch lên khung gầm, trục và bánh (camera nằm dưới mặt đất, mặt đất chỉ nhận bóng một phía).
  'gam-xe': [5.5, -4.2, 7],
}

/** Xem trước ở form xe: góc "Trên" nhìn thẳng xuống, trục dọc xe nằm ngang màn hình. */
export const SPEC_PRESET_POSITIONS: Partial<Record<CameraPreset, Vec3>> = { tren: [0, 11, 0.001] }

/** Tâm nhìn hạ dưới sàn thùng, theo phần khoảng sàn → mặt đất của hạng xe: góc gầm xe nhìn vào khung sườn, không vào giữa thùng. */
export const PRESET_TARGET_BELOW_FLOOR: Partial<Record<CameraPreset, number>> = { 'gam-xe': 0.45 }

/** Cho phép xoay xuống dưới gầm; chừa một chút để không lật qua cực dưới. */
export const MAX_POLAR_ANGLE = Math.PI - 0.12

/** Lề quanh các điểm của `specFramePoints`: chỗ cho nhãn DOM neo ở mép hình. */
export const SPEC_FRAME_MARGIN = 1.08

/**
 * Khoá canh khung của xe. Khung chỉ phụ thuộc kích thước lòng thùng và hạng xe (`vehicleFrameKey`: mũi cabin, mặt đất), nên nơi gọi
 * dựng lại object xe cùng kích thước (đọc lại phương án, đổi sang xe cùng cỡ) không làm camera bay về góc mặc định. Xem trước ở form xe canh theo cả cửa và trục
 * (`specFramePoints`): giữ so theo tham chiếu, nơi gọi đã giữ `frameVehicle` khi chỉ vật cản đổi.
 */
export function frameKeyOf(vehicle: VehicleConfig | undefined, specFrame: boolean, bodyStyle: VehicleBodyStyle | undefined): unknown {
  if (!vehicle || specFrame) return vehicle
  return vehicleFrameKey(vehicle, bodyStyle)
}
