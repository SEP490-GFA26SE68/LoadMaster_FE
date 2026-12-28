import type { TopViewSource } from '@/features/fleet/vehicle-top-view'
import type { VehicleType } from './vehicle-types-api'

/** Lòng thùng của loại xe theo tên trường của `TopViewFigure`; vật cản thiếu số hoặc không có kích thước thì bỏ. */
export function typeTopView(type: Pick<VehicleType, 'cargoLengthCm' | 'cargoWidthCm' | 'obstacles'>): TopViewSource {
  return {
    innerLengthCm: type.cargoLengthCm,
    innerWidthCm: type.cargoWidthCm,
    obstacles: (type.obstacles ?? [])
      .map((obstacle) => ({
        xCm: Number(obstacle.x),
        yCm: Number(obstacle.y),
        lengthCm: Number(obstacle.length),
        widthCm: Number(obstacle.width),
      }))
      .filter((rect) => Object.values(rect).every(Number.isFinite) && rect.lengthCm > 0 && rect.widthCm > 0),
  }
}
