import type { VehicleConfig } from '@/domain/models'
import type { VanShape } from './van-shape'
import { HEAVY_MIN_AXLES, type VehicleClass, type VehicleProfile } from './vehicle-class'

/** Đoạn [nhỏ, lớn] và điểm trên mặt cắt cạnh (x, y) — m, hệ của nhóm xe. */
export type Range = readonly [number, number]
export type Point2 = readonly [number, number]

export type TruckCabShape = {
  readonly kind: VehicleProfile['cab']
  readonly frontX: number
  readonly backX: number
  readonly bottomY: number
  readonly topY: number
  /** Chân kính chắn gió trên mặt trước */
  readonly beltY: number
  /** Cabin canh giữa theo bề rộng, không rộng hơn thùng */
  readonly z: Range
  /** Mặt cắt cạnh (x, y), đóng kín: đùn theo z thành thân cabin */
  readonly profile: readonly Point2[]
  /** Hai đầu cạnh kính chắn gió trên mặt cắt: chân, đỉnh */
  readonly windshield: readonly [Point2, Point2]
}

/** Loại cabin của xe tải: chỉ đổi hình (mặt trước, mâm, màu sơn), không bao giờ hiện chữ trên giao diện. */
export type CabKind = 'light' | 'medium' | 'heavy' | 'heavy-tandem'

/** Hạng tải trung chở từ chừng này dùng cabin của xe nặng (xe hai trục 9 tấn trở lên cùng cỡ cabin). */
export const HEAVY_CAB_MIN_PAYLOAD_KG = 7500

/** Mũi cabin phủ cầu trước ít nhất chừng này trước mép lốp. */
const NOSE_CLEARANCE = 0.08

/** Loại cabin theo hạng, tải trọng và số trục **sẽ vẽ** (`axleCount`: trục khai, không khai thì số trục mặc định của hạng). */
export function cabKindOf(vehicle: Pick<VehicleConfig, 'maxPayloadKg'>, vehicleClass: VehicleClass, axleCount: number): CabKind | null {
  if (vehicleClass === 'van') return null
  if (vehicleClass === 'light') return 'light'
  if (vehicleClass === 'medium') return vehicle.maxPayloadKg >= HEAVY_CAB_MIN_PAYLOAD_KG ? 'heavy' : 'medium'
  return axleCount >= HEAVY_MIN_AXLES ? 'heavy-tandem' : 'heavy'
}

/** Cabin lật đầu bằng của xe tải (van dựng mũi từ `vanCab`). */
export function cabShape(p: VehicleProfile, steerX: number, width: number, bottomY: number, wheelRadius: number): TruckCabShape {
  const backX = -p.cabGap
  const frontX = Math.min(backX - p.cabLength, steerX - wheelRadius - NOSE_CLEARANCE)
  const length = backX - frontX
  const cabWidth = Math.min(width, p.cabMaxWidth)
  const z: Range = [(width - cabWidth) / 2, (width + cabWidth) / 2]
  const topY = p.cabTop
  const beltY = bottomY + (topY - bottomY) * 0.5
  const rake = Math.min(0.3, length * 0.16)
  return {
    kind: 'cabover', frontX, backX, bottomY, topY, beltY, z,
    profile: [[frontX, bottomY], [backX, bottomY], [backX, topY], [frontX + rake, topY], [frontX, beltY]],
    windshield: [[frontX, beltY], [frontX + rake, topY]],
  }
}

/** Mũi van: mặt cắt đúng mặt ngoài, hai mặt bên trùng mặt ngoài vách thân (z = −vách, W + vách) kể cả chiều dày vát 0,025. */
export function vanCab(van: VanShape, width: number): TruckCabShape {
  const z: Range = [-van.wall - 0.025, width + van.wall + 0.025]
  return {
    kind: 'van', frontX: van.front, backX: van.back, bottomY: 0, topY: van.roofY, beltY: van.cowl[1], z,
    profile: van.outline, windshield: [van.cowl, van.windshieldTop],
  }
}
