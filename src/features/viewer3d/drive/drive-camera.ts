import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { fitInsetFrame, type Insets } from '../scene/frame-fit'
import { plannerFramePoints } from '../scene/planner-frame'
import type { TruckLayoutInput } from '../scene/truck-layout'
import { containerCenter, containerSize, type Vec3 } from '../scene/units'
import type { DrivePhase } from './drive-types'

/** Ống kính của khung 3D (`SceneCanvas`), để canh xe đúng khung. */
export const DRIVE_CAMERA_FOV_DEG = 38
/** Lề quanh xe: chỗ cho thân nhún, kiện đang bay ra và nhãn. */
const MARGIN = 1.14
const MIN_DISTANCE = 3
/** Khoảng trống sau cửa cho kiện đang dỡ (mét). */
const UNLOAD_ROOM_M = 1.2

/** Mỗi góc máy giữ cho cả một đoạn: máy quay chỉ đổi góc khi câu chuyện sang ý khác. */
export type DriveShot = 'depart' | 'cruise' | 'corner' | 'brake' | 'dock' | 'settle'

const SHOTS: Record<DrivePhase, DriveShot> = {
  shut: 'depart', depart: 'depart', cruise: 'cruise', corner: 'corner', straight: 'corner', brake: 'brake',
  open: 'dock', clear: 'dock', unload: 'dock', restore: 'dock', settle: 'settle', finish: 'settle',
}

/**
 * Hướng từ xe về phía máy quay ở điểm chẵn; điểm lẻ soi gương sang bên phải xe. Cửa sau ở +x, đầu xe ở −x. Rời kho: góc sau xe, thấy
 * hai cánh khép và đèn hậu. Chạy: góc trước, thấp. Vào cua: góc trước, cao, thấy thân ngả và cả mặt đường cong. Phanh: ngang hông,
 * thấy đầu chúi. Dỡ hàng: gần góc nhìn cửa sau của Planner. Nhún lại: ngang hông hơi chếch, thấy đuôi nổi lên và dấu trọng tâm.
 */
const DIRECTIONS: Record<DriveShot, Vec3> = {
  depart: [1, 0.42, 0.85], cruise: [-1, 0.26, 0.8], corner: [-1, 0.55, 0.55],
  brake: [-0.15, 0.22, 1], dock: [1, 0.36, 0.38], settle: [0.35, 0.3, 1],
}

export function driveShot(phase: DrivePhase): DriveShot {
  return SHOTS[phase]
}

/** Chỗ đặt máy quay và tâm nhìn, gốc ở giữa thùng (toạ độ của camera). Khoảng cách do phép canh khung tính từ hình thật của xe. */
export function driveFraming(
  vehicle: TruckLayoutInput, bodyStyle: VehicleBodyStyle | undefined, phase: DrivePhase, stopIndex: number,
  view: { width: number; height: number; insets: Insets },
): { position: Vec3; target: Vec3 } {
  const shot = driveShot(phase)
  const [x, y, z] = DIRECTIONS[shot]
  const points = plannerFramePoints(vehicle, bodyStyle)
  if (shot === 'dock') {
    const { length, height, width } = containerSize(vehicle)
    points.push([length + UNLOAD_ROOM_M, 0, 0], [length + UNLOAD_ROOM_M, height, width])
  }
  const centre = containerCenter(vehicle)
  return fitInsetFrame(points.map((point): Vec3 => [point[0] - centre[0], point[1] - centre[1], point[2] - centre[2]]),
    [x, y, stopIndex % 2 === 0 ? z : -z], { ...view, fovDeg: DRIVE_CAMERA_FOV_DEG, margin: MARGIN, minDistance: MIN_DISTANCE })
}
