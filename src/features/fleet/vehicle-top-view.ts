import type { VehicleConfig, VehicleObstacle } from '@/domain/models'

/** Một mốc chung cho mọi dòng của danh sách: xe dài hơn thì hình dài hơn, so được bằng mắt (V2.3, DoiXe.jpg). */
export const TOP_VIEW_PX_PER_CM = 0.14
/** Bề dày vạch cửa sau và cạnh nhỏ nhất của vật cản, để vật cản mỏng vẫn thấy được trên hình nhỏ. */
export const TOP_VIEW_DOOR_PX = 2
export const TOP_VIEW_MIN_PX = 1.5

/** Phần của xe (hay loại xe) mà hình nhìn từ trên cần. */
export type TopViewSource = Pick<VehicleConfig, 'innerLengthCm' | 'innerWidthCm'> & {
  readonly obstacles: readonly Pick<VehicleObstacle, 'xCm' | 'yCm' | 'lengthCm' | 'widthCm'>[]
}

export type TopViewRect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

export type TopView = {
  readonly width: number
  readonly height: number
  readonly obstacles: readonly TopViewRect[]
  /** Cạnh cửa sau — mép bên phải của hình, vì vách đầu thùng ở x = 0 (cùng hệ toạ độ với vật cản). */
  readonly door: TopViewRect
}

const round = (value: number) => Math.round(value * 10) / 10

/**
 * Hình lòng thùng nhìn từ trên, pixel theo `scale`: cửa sau ở mép phải nên đầu xe quay sang trái, vách trái (y = 0) là mép
 * **dưới** của hình — cùng phía với góc "Trên" của khung 3D. Thuần hình học từ dữ liệu xe, không có số nào ngoài kích thước
 * thùng và vị trí vật cản đã khai.
 */
export function topViewOf(
  vehicle: TopViewSource,
  scale = TOP_VIEW_PX_PER_CM,
): TopView {
  const width = round(vehicle.innerLengthCm * scale)
  const height = round(vehicle.innerWidthCm * scale)
  return {
    width,
    height,
    obstacles: vehicle.obstacles.map((obstacle) => {
      const across = round(Math.max(obstacle.widthCm * scale, TOP_VIEW_MIN_PX))
      return {
        x: round(obstacle.xCm * scale),
        y: round(Math.max(0, height - obstacle.yCm * scale - across)),
        width: round(Math.max(obstacle.lengthCm * scale, TOP_VIEW_MIN_PX)),
        height: across,
      }
    }),
    door: { x: round(width - TOP_VIEW_DOOR_PX), y: 0, width: TOP_VIEW_DOOR_PX, height },
  }
}
