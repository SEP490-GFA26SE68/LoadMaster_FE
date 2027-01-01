import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { truckLayout, type TruckLayoutInput } from './truck-layout'
import { containerSize, type Vec3 } from './units'
import { liftgateTip } from './van-shape'

/**
 * Canh khung một tập điểm ở hướng nhìn cho trước: tìm tâm nhìn và khoảng cách camera để mọi điểm nằm trong khung với lề `margin`.
 * Khác cách canh theo hộp bao của `CameraRig` ở chỗ tâm nhìn được dời trong mặt phẳng ảnh — hình không đối xứng quanh tâm thùng
 * (cabin ở một đầu, bánh ở dưới, cửa mở ở sau) vẫn nằm giữa khung thay vì để trống một nửa. Thuần, không Three.js.
 */

export type FrameFit = {
  /** Khoảng cách từ tâm nhìn tới camera, dọc `direction` */
  readonly distance: number
  /** Tâm nhìn, cùng hệ toạ độ với `points` */
  readonly target: Vec3
}

export type FrameView = {
  /** tan của nửa góc nhìn ngang và dọc */
  readonly tanHalfH: number
  readonly tanHalfV: number
  /** ≥ 1: phần khung để trống quanh hình */
  readonly margin: number
  readonly minDistance: number
  /** tan của góc từ trục camera tới tâm phần khung dành cho hình (phải, lên là dương); mặc định 0 — giữa khung. */
  readonly centerH?: number
  readonly centerV?: number
}

/** Số lượt dời tâm nhìn trước lượt tính khoảng cách cuối: hai điểm xa nhất đổi sau mỗi lượt, ba lượt là đủ hội tụ. */
const PASSES = 3
/** Tâm phần khung lệch khỏi trục camera: lượt đầu còn đứng quá xa (hình lệch hẳn một phía), cần thêm lượt mới hội tụ. */
const OFF_CENTRE_PASSES = 8
const MIN_DEPTH = 1e-6

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(a[0], a[1], a[2])
  return [a[0] / length, a[1] / length, a[2] / length]
}

/**
 * Khoảng dời tâm nhìn để điểm xa nhất về hai phía của một trục màn hình cách tâm bằng nhau. `value` là toạ độ trên màn hình
 * (đã chia khoảng cách tới camera `w` của chính điểm đó); dời tâm δ đổi `value` của mỗi điểm đi δ / w. `center`: tâm của phần khung.
 */
function recentre(samples: readonly { value: number; w: number }[], center: number): number {
  let low = samples[0]!, high = low
  for (const sample of samples) {
    if (sample.value < low.value) low = sample
    if (sample.value > high.value) high = sample
  }
  return (low.value + high.value - 2 * center) / (1 / low.w + 1 / high.w)
}

/** Độ lùi (trừ `depth` của điểm) để điểm lệch `offset` nằm trong nửa góc `tanHalf` quanh `center`, đã chừa lề `margin`. */
function backOff(offset: number, tanHalf: number, center: number, margin: number): number {
  const sided = offset < 0 ? tanHalf - center * margin : tanHalf + center * margin
  return Math.abs(offset) * margin / sided
}

/** `direction`: từ tâm nhìn về phía camera, không cần chuẩn hoá, không thẳng đứng tuyệt đối. */
export function fitFrame(points: readonly Vec3[], direction: Vec3, view: FrameView): FrameFit {
  const forward = unit(direction)
  const right = unit(cross([0, 1, 0], forward))
  const up = cross(forward, right)
  const projected = points.map((point) => ({ r: dot(point, right), u: dot(point, up), depth: dot(point, forward) }))
  const centerH = view.centerH ?? 0, centerV = view.centerV ?? 0
  let offsetR = 0, offsetU = 0

  const distanceAt = () => {
    let distance = view.minDistance
    for (const { r, u, depth } of projected) {
      distance = Math.max(
        distance,
        depth + backOff(r - offsetR, view.tanHalfH, centerH, view.margin),
        depth + backOff(u - offsetU, view.tanHalfV, centerV, view.margin),
      )
    }
    return distance
  }

  const passes = centerH === 0 && centerV === 0 ? PASSES : OFF_CENTRE_PASSES
  for (let pass = 0; pass < passes && projected.length > 0; pass++) {
    const distance = distanceAt()
    const onScreen = projected.map(({ r, u, depth }) => {
      const w = Math.max(MIN_DEPTH, distance - depth)
      return { w, r: (r - offsetR) / w, u: (u - offsetU) / w }
    })
    offsetR += recentre(onScreen.map(({ r, w }) => ({ value: r, w })), centerH)
    offsetU += recentre(onScreen.map(({ u, w }) => ({ value: u, w })), centerV)
  }

  return {
    distance: distanceAt(),
    target: [
      right[0] * offsetR + up[0] * offsetU,
      right[1] * offsetR + up[1] * offsetU,
      right[2] * offsetR + up[2] * offsetU,
    ],
  }
}

/** Lề (px) của khung hình nơi thẻ và nút nằm đè lên canvas: hình được canh vào phần còn lại. */
export type Insets = { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number }

/** Canh camera theo một tập điểm của cảnh (m, hệ góc thùng: vách trước – sàn – vách xa) trong khung đã trừ lề. */
export type FramePoints = { readonly points: readonly Vec3[]; readonly insets?: Insets }

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

/**
 * Như `fitFrame` nhưng trong khung đã trừ lề `insets`: canh với nửa góc nhìn của phần khung còn lại, rồi dời camera và tâm nhìn
 * cùng nhau trong mặt phẳng ảnh cho hình nằm giữa phần đó. Khoảng dời tính ở độ sâu của tâm nhìn — điểm gần hay xa hơn lệch
 * vài px, nằm trong lề `margin`. `points` và kết quả cùng hệ toạ độ; `direction` từ tâm nhìn về phía camera.
 */
export function insetFrame(points: readonly Vec3[], direction: Vec3, view: {
  fovDeg: number; width: number; height: number; insets: Insets; margin?: number; minDistance?: number
}): { position: Vec3; target: Vec3 } {
  const { width, height, insets } = view
  const tanHalfV = Math.tan(view.fovDeg * Math.PI / 360)
  const innerW = Math.max(1, width - insets.left - insets.right), innerH = Math.max(1, height - insets.top - insets.bottom)
  const fit = fitFrame(points, direction, {
    tanHalfV: tanHalfV * innerH / height, tanHalfH: tanHalfV * innerW / height, margin: view.margin ?? 1.06, minDistance: view.minDistance ?? 3,
  })
  const forward = unit(direction)
  const right = unit(cross([0, 1, 0], forward))
  const up = cross(forward, right)
  const metresPerPx = 2 * fit.distance * tanHalfV / height
  const panRight = -(insets.left - insets.right) / 2 * metresPerPx, panUp = (insets.top - insets.bottom) / 2 * metresPerPx
  const shifted = (i: 0 | 1 | 2) => fit.target[i] + right[i] * panRight + up[i] * panUp
  const target: Vec3 = [shifted(0), shifted(1), shifted(2)]
  const position: Vec3 = [target[0] + forward[0] * fit.distance, target[1] + forward[1] * fit.distance, target[2] + forward[2] * fit.distance]
  return { position, target }
}

/** Phần lớn nhất của một chiều khung mà lề một phía được lấy: quá mức đó camera phải lùi rất xa cho hình nằm gọn phần còn lại. */
export const MAX_INSET_SHARE = 0.4

/**
 * Canh `points` vào phần khung còn lại sau khi trừ `insets` (thanh nút nổi đè ở mép khung xem trước xe). Khác `insetFrame` ở chỗ
 * ràng buộc của từng điểm tính đúng theo độ sâu của chính nó — không có sai số của lần dời ở độ sâu tâm nhìn, nên xe dài nhìn dọc
 * từ cửa sau vẫn nằm gọn dưới thanh và không bị cắt ở mép dưới. Không lề thì trùng `fitFrame`.
 */
export function fitInsetFrame(points: readonly Vec3[], direction: Vec3, view: {
  fovDeg: number; width: number; height: number; insets: Insets; margin: number; minDistance: number
}): { position: Vec3; target: Vec3 } {
  const width = Math.max(1, view.width), height = Math.max(1, view.height)
  const capped = (px: number, side: number) => Math.min(Math.max(0, px), side * MAX_INSET_SHARE)
  const top = capped(view.insets.top, height), bottom = capped(view.insets.bottom, height)
  const left = capped(view.insets.left, width), right = capped(view.insets.right, width)
  const tanHalfV = Math.tan(view.fovDeg * Math.PI / 360)
  const { distance, target } = fitFrame(points, direction, {
    tanHalfV: tanHalfV * (height - top - bottom) / height, centerV: tanHalfV * (bottom - top) / height,
    tanHalfH: tanHalfV * (width - left - right) / height, centerH: tanHalfV * (left - right) / height,
    margin: view.margin, minDistance: view.minDistance,
  })
  const forward = unit(direction)
  return { target, position: [target[0] + forward[0] * distance, target[1] + forward[1] * distance, target[2] + forward[2] * distance] }
}

/**
 * Khung vừa khít của `CameraRig` (không `framePoints`): các góc hộp quanh xe (hệ góc thùng). `decoration` thêm cabin, gầm, bánh theo
 * hạng của xe (`truckLayout`): mũi cabin, mặt đất, nóc cabin hay dàn lạnh — xe van thấp, ngắn không bị canh như xe tải nặng. Thân van
 * vẽ cả khi không có `decoration` (thân liền thùng): cửa hất đang mở cũng nằm trong khung.
 */
export const VEHICLE_FIT_MARGIN = 1.16
export function vehicleFitCorners(vehicle: TruckLayoutInput, decoration: boolean, bodyStyle?: VehicleBodyStyle): Vec3[] {
  const { length, width, height } = containerSize(vehicle)
  const shape = truckLayout(vehicle, bodyStyle)
  const layout = decoration ? shape : null
  const x0 = layout ? layout.footprint.x[0] : 0, y0 = layout ? layout.groundY : 0
  const tip = shape.van?.rearDoor === 'liftgate' ? liftgateTip(length, height) : null
  const top = Math.max(height, layout?.cab.topY ?? 0, layout?.reefer?.y[1] ?? 0, tip?.[1] ?? 0) + 0.2
  const x1 = Math.max(length + 1.2, (tip?.[0] ?? 0) + 0.1)
  return [x0, x1].flatMap((x) => [y0, top].flatMap((y) => [-0.45, width + 0.45].map((z): Vec3 => [x, y, z])))
}
