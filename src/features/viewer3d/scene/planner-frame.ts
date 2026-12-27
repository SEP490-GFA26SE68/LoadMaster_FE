import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { truckLayout, type TruckLayoutInput } from './truck-layout'
import { containerSize, type Vec3 } from './units'
import { liftgateTip } from './van-shape'
import { DOOR_SWING_BACK, DOOR_SWING_SIDE } from './vehicle-spec-marks'

/**
 * Các điểm xe thật sự chạm tới mà Planner phải canh vào khung: hộp cabin, hộp thùng tới mặt đất, và cửa sau đang mở. Bám sát hình
 * vẽ (không phải hộp bao rộng rãi quanh tâm thùng), nên xe lấp phần khung còn trống giữa các bảng nổi. Toạ độ hệ góc thùng, thuần.
 */

/** Lề quanh các điểm: chỗ cho nhãn DOM neo ở mép xe. */
export const PLANNER_FRAME_MARGIN = 1.06

export function plannerFramePoints(vehicle: TruckLayoutInput, bodyStyle?: VehicleBodyStyle): Vec3[] {
  const { length, height, width } = containerSize(vehicle)
  const layout = truckLayout(vehicle, bodyStyle)
  const { groundY, van } = layout
  const [front] = layout.footprint.x
  const [left, right] = layout.footprint.z
  const roof = Math.max(height, layout.reefer?.y[1] ?? 0, van?.roofY ?? 0)
  const points = [...boxCorners([front, 0], [groundY, layout.cab.topY], [left, right]), ...boxCorners([0, length], [groundY, roof], [left, right])]
  if (van?.rearDoor === 'liftgate') {
    const [x, y] = liftgateTip(length, height)
    return [...points, [x, y, 0], [x, y, width]]
  }
  const back = length + width / 2 * DOOR_SWING_BACK, side = width / 2 * DOOR_SWING_SIDE
  for (const z of [-side, width + side]) points.push([back, 0, z], [back, height, z])
  return points
}

type Span = readonly [number, number]

function boxCorners(xs: Span, ys: Span, zs: Span): Vec3[] {
  return xs.flatMap((x) => ys.flatMap((y) => zs.map((z): Vec3 => [x, y, z])))
}
