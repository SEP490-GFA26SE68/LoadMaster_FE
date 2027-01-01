import type { VehicleConfig, VehicleObstacle } from '@/domain/models'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import type { TruckBodyStyle, VehicleBodyStyle } from '@/types/vehicle-body-style'

/** Phần của xe (hay loại xe) mà hình nhìn ngang cần: cùng số với khung 3D, không số nào khác. */
export type SideViewSource = Pick<VehicleConfig, 'innerLengthCm' | 'innerWidthCm' | 'innerHeightCm' | 'maxPayloadKg'> & {
  readonly axles?: VehicleConfig['axles']
  readonly obstacles?: readonly Pick<VehicleObstacle, 'type'>[]
  readonly bodyStyle?: VehicleBodyStyle | null
}

export type SideViewRect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

export type SideView = {
  readonly width: number
  readonly height: number
  /** Kiểu thân xe tải; `null` là xe van (thân liền khối) */
  readonly body: TruckBodyStyle | null
  /** Thân chở hàng, từ vách trước tới cửa sau */
  readonly box: SideViewRect
  /** Cabin (xe tải) hoặc mũi xe (van) và ô kính của nó, dạng `points` của `<polygon>` */
  readonly cab: string
  readonly glass: string
  /** Chân của thân van: dải gờ dưới sàn; xe tải là khung sườn */
  readonly frame: SideViewRect
  readonly reefer: SideViewRect | null
  readonly wheels: readonly { readonly x: number; readonly y: number; readonly r: number }[]
  readonly groundY: number
}

/** Bề ngang của hình: xe ngắn nhất (khoảng 3,3 m) tới xe dài nhất (khoảng 12 m). Dài hơn thì hình dài hơn, nhưng xe nhỏ vẫn đủ lớn để nhận ra. */
export const SIDE_VIEW_MIN_PX = 64
export const SIDE_VIEW_MAX_PX = 124
const SHORTEST_M = 3.3
const PX_PER_EXTRA_M = 6.8
const PAD = 1

const round = (value: number) => Math.round(value * 10) / 10

/**
 * Hình xe nhìn ngang, pixel. Mọi kích thước đọc từ `truckLayout` — chính bố cục mà khung 3D dựng — nên cabin, cỡ bánh, số trục, dàn
 * lạnh và kiểu thân trên danh sách khớp với xe ở trang chi tiết. Đầu xe ở bên trái, cửa sau bên phải, như hình lòng thùng nhìn từ trên.
 * Thuần hình học, không Three.js.
 */
export function sideViewOf(vehicle: SideViewSource): SideView {
  const layout = truckLayout(
    { ...vehicle, axles: vehicle.axles, obstacles: vehicle.obstacles as VehicleObstacle[] | undefined },
    vehicle.bodyStyle ?? undefined,
  )
  const { box, cab, van } = layout
  const roofY = van ? van.roofY : box.height + 0.06
  const topY = Math.max(roofY, cab.topY)
  const fromX = cab.frontX - 0.06
  const toX = box.length + 0.14
  const length = toX - fromX
  const width = Math.min(SIDE_VIEW_MAX_PX, Math.max(SIDE_VIEW_MIN_PX, SIDE_VIEW_MIN_PX + (length - SHORTEST_M) * PX_PER_EXTRA_M))
  const scale = (width - PAD * 2) / length
  const x = (value: number) => round((value - fromX) * scale + PAD)
  const y = (value: number) => round((topY - value) * scale + PAD)
  const rect = (x0: number, x1: number, y0: number, y1: number): SideViewRect =>
    ({ x: x(x0), y: y(y1), width: round((x1 - x0) * scale), height: round((y1 - y0) * scale) })
  const points = (list: readonly (readonly [number, number])[]) => list.map(([px, py]) => `${x(px)},${y(py)}`).join(' ')

  const sillY = van ? van.sillY : 0
  const [foot, head] = cab.windshield
  const cabLength = cab.backX - cab.frontX
  // Kính cửa lái: bám đường kính chắn gió, chừa cột trước, cột sau và mép nóc
  const glassBack = cab.backX - cabLength * (van ? 0.1 : 0.24)
  const glassTop = cab.topY - (cab.topY - cab.beltY) * 0.2
  const rake = (glassTop - foot[1]) / Math.max(0.01, head[1] - foot[1])
  const glassTopX = foot[0] + (head[0] - foot[0]) * rake
  const glass: [number, number][] = [
    [foot[0] + 0.07, foot[1] + 0.04],
    [glassBack, foot[1] + 0.04],
    [glassBack, glassTop],
    [Math.min(glassBack - 0.1, glassTopX + 0.09), glassTop],
  ]

  return {
    width: round(width),
    height: round((topY - layout.groundY) * scale + PAD * 2),
    body: layout.body,
    box: rect(0, box.length, sillY, roofY),
    cab: points(van ? cab.profile.map(([px, py]) => [px, py === 0 ? sillY : py] as const) : cab.profile),
    glass: points(glass),
    frame: van ? rect(cab.frontX, box.length, sillY, sillY + 0.14) : rect(cab.frontX + cabLength * 0.3, box.length, layout.frame.y[1], -0.02),
    reefer: layout.reefer ? rect(layout.reefer.x[0], layout.reefer.x[1], layout.reefer.y[0], layout.reefer.y[1]) : null,
    wheels: layout.axles.map((axle) => ({ x: x(axle.x), y: y(layout.wheelY), r: round(layout.wheelRadius * scale) })),
    groundY: y(layout.groundY),
  }
}
