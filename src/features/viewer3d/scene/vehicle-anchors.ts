import type { Vec3 } from './body-pieces'
import { boardHeight } from './body-pieces'
import type { Range } from './cab-shape'
import { reeferFans } from './reefer-unit'
import { cabLamps, rearLamps, type LampPair, type LampSpot } from './truck-lamps'
import type { TruckLayout } from './truck-layout'
import { vanHeadSpots, vanTailSpots } from './van-lamps'
import { vanSurface } from './van-surface'

/**
 * Điểm neo của xe cho hoạt ảnh (AGENTS mục 7): tâm từng đèn, miệng ống xả, quạt dàn lạnh, bánh lái, mép bạt. Hệ trục nhóm xe, m. Đọc cùng số
 * với hình học nên thứ gắn vào đây luôn trùng mảnh đang vẽ; cảnh không tự đo lại từ lưới. Thuần, không React.
 */

/** `facing`: +1 nhìn ra sau (+x), −1 nhìn ra trước. */
export interface LampAnchor extends LampSpot { readonly facing: 1 | -1 }

export interface VehicleAnchors {
  readonly headlamps: readonly LampAnchor[]
  readonly tailLamps: readonly LampAnchor[]
  readonly brakeLamps: readonly LampAnchor[]
  /** Trước rồi sau; trong mỗi cặp bên z nhỏ đứng trước */
  readonly indicators: readonly LampAnchor[]
  readonly reverseLamps: readonly LampAnchor[]
  readonly exhaustTip: Vec3
  readonly fans: readonly { readonly center: Vec3; readonly radius: number }[]
  /** Chỉ số trong `layout.wheels` của các bánh cầu dẫn hướng */
  readonly steerWheels: readonly number[]
  /** Mép dưới của bạt hai hông — chỉ thân mui bạt */
  readonly tarpHem: { readonly y: number; readonly x: Range; readonly z: Range } | null
}

export function vehicleAnchors(layout: TruckLayout): VehicleAnchors {
  const { box, body } = layout
  const surface = layout.van && vanSurface(layout.van, box.width, box.height)
  const front = surface ? vanHeadSpots(surface) : cabLamps(layout)
  const rear = surface ? vanTailSpots(surface, box.length) : rearLamps(layout)
  const facing = (pair: LampPair, side: 1 | -1): LampAnchor[] => pair.map((spot) => ({ ...spot, facing: side }))
  const tail = facing(rear.tail, 1)
  const steerX = layout.axles[0]?.x
  return {
    headlamps: facing(front.head, -1),
    tailLamps: tail,
    brakeLamps: tail,
    indicators: [...facing(front.indicator, -1), ...facing(rear.indicator, 1)],
    reverseLamps: facing(rear.reverse, 1),
    exhaustTip: layout.exhaust,
    fans: layout.reefer ? reeferFans(layout.reefer) : [],
    steerWheels: layout.wheels.flatMap(({ x }, i) => (x === steerX ? [i] : [])),
    tarpHem: body === 'TRUCK_CANVAS' ? { y: boardHeight(box.height), x: [0, box.length], z: [0, box.width] } : null,
  }
}
