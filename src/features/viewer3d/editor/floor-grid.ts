import type { VehicleConfig } from '@/domain/models'
import { containerSize, sceneZ, toScene } from '../scene/units'
import { EDITOR_RULES } from './geometry'

/** Cao hơn mặt sàn chừng này (m) để vạch không nhấp nháy với sàn. */
const ABOVE_FLOOR = 0.003

/**
 * Vạch lớn của lưới sàn (mỗi mười ô hút), từng cặp đầu – cuối trong scene: đếm từ vách trước và từ
 * **vách trái**, cùng gốc đo với số cm của kiện.
 */
export function floorGridPoints(vehicle: Pick<VehicleConfig, 'innerLengthCm' | 'innerWidthCm' | 'innerHeightCm'>): Float32Array {
  const { length, width } = containerSize(vehicle)
  const spacingCm = EDITOR_RULES.gridCm * 10
  const vertices: number[] = []
  for (let x = 0; x <= vehicle.innerLengthCm; x += spacingCm) vertices.push(toScene(x), ABOVE_FLOOR, 0, toScene(x), ABOVE_FLOOR, width)
  for (let y = 0; y <= vehicle.innerWidthCm; y += spacingCm) {
    const z = sceneZ(y, vehicle.innerWidthCm)
    vertices.push(0, ABOVE_FLOOR, z, length, ABOVE_FLOOR, z)
  }
  return new Float32Array(vertices)
}
