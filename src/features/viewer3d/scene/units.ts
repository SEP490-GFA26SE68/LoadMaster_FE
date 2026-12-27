import type { VehicleConfig, VehicleObstacle } from '@/domain/models'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import type { PositionCm } from '@/features/viewer3d/scene-types'

/**
 * Đổi hệ toạ độ nghiệp vụ Spec (cm; x dài, y ngang, z cao) sang Three.js
 * (m; Y hướng lên). Đây là chỗ duy nhất biết về phép đổi này (Spec mục 10, LM-031).
 *
 *   three.x = xCm × 0,01          chiều dài, vách trước tại 0, cửa sau tại L
 *   three.y = zCm × 0,01          chiều cao, sàn tại 0
 *   three.z = (W − yCm) × 0,01    chiều ngang, vách trái (y = 0) tại W, vách phải (y = W) tại 0
 *
 * W là bề rộng lòng thùng của xe **đang vẽ**, nên mọi hàm đổi y đều bắt buộc nhận nó. Gán thẳng three.z = y là một phép
 * soi gương: đứng ở cửa sau nhìn vào sẽ thấy vách trái nằm bên phải. Không tệp nào khác tự đổi trục, và hình nào có trái
 * phải thì kèm test chiếu (`tests/viewer-axis-handedness.test.ts`).
 */
export const SCENE_SCALE = 0.01

export type Vec3 = [number, number, number]

/** cm nghiệp vụ → đơn vị scene. */
export const toScene = (centimeters: number) => centimeters * SCENE_SCALE
/** Đơn vị scene → cm nghiệp vụ (chưa làm tròn; editor commit qua `roundCm`). */
export const fromScene = (sceneUnits: number) => sceneUnits / SCENE_SCALE

/** Hộp cm theo trục nghiệp vụ: góc sát vách trước – vách trái – sàn và ba kích thước đã áp hướng đặt. */
export type BoxCm = Pick<ScenePlacement, 'position' | 'lengthCm' | 'widthCm' | 'heightCm'>

/** Toạ độ ngang y (cm, đo từ vách trái) → trục z của scene. */
export const sceneZ = (yCm: number, innerWidthCm: number) => toScene(innerWidthCm - yCm)
/** Quãng kéo theo trục z của scene → quãng y nghiệp vụ (cm). */
export const widthDeltaCm = (sceneDz: number) => -fromScene(sceneDz)
/** Hướng tăng của ba trục nghiệp vụ trong scene. */
export const AXIS_DIRECTION: Readonly<Record<keyof PositionCm, Vec3>> = { x: [1, 0, 0], y: [0, 0, -1], z: [0, 1, 0] }

/** Một điểm cm nghiệp vụ → scene. */
export function scenePoint(p: PositionCm, innerWidthCm: number): Vec3 {
  return [toScene(p.x), toScene(p.z), sceneZ(p.y, innerWidthCm)]
}

export function boxCenter(p: BoxCm, innerWidthCm: number): Vec3 {
  return scenePoint({
    x: p.position.x + p.lengthCm / 2, y: p.position.y + p.widthCm / 2, z: p.position.z + p.heightCm / 2,
  }, innerWidthCm)
}

/** Hai góc đối của hộp trong scene: [min, max], min luôn nhỏ hơn max ở cả ba trục. */
export function boxCorners(p: BoxCm, innerWidthCm: number): [Vec3, Vec3] {
  const [x, y, z] = boxCenter(p, innerWidthCm)
  const [length, height, width] = boxSize(p)
  return [[x - length / 2, y - height / 2, z - width / 2], [x + length / 2, y + height / 2, z + width / 2]]
}

/** Kích thước theo trục Three.js: [dài, cao, ngang] */
export function boxSize(p: Pick<BoxCm, 'lengthCm' | 'widthCm' | 'heightCm'>): Vec3 {
  return [toScene(p.lengthCm), toScene(p.heightCm), toScene(p.widthCm)]
}

/** Hộp cm của vật cản: góc (x, y, z) sát vách trước – vách trái – sàn và ba kích thước theo trục nghiệp vụ. */
export type ObstacleBox = Pick<VehicleObstacle, 'xCm' | 'yCm' | 'zCm' | 'lengthCm' | 'widthCm' | 'heightCm'>

const obstacleBoxCm = (o: ObstacleBox): BoxCm => ({ ...o, position: { x: o.xCm, y: o.yCm, z: o.zCm } })

/** Tâm vật cản theo trục Three.js (LM-033). */
export const obstacleCenter = (o: ObstacleBox, innerWidthCm: number): Vec3 => boxCenter(obstacleBoxCm(o), innerWidthCm)
/** Kích thước vật cản theo trục Three.js: [dài, cao, ngang] */
export const obstacleSize = (o: ObstacleBox): Vec3 => boxSize(o)
/** Hai góc đối của hộp vật cản trong scene: [min, max]. */
export const obstacleCorners = (o: ObstacleBox, innerWidthCm: number): [Vec3, Vec3] => boxCorners(obstacleBoxCm(o), innerWidthCm)

export function containerSize(v: Pick<VehicleConfig, 'innerLengthCm' | 'innerWidthCm' | 'innerHeightCm'>) {
  return {
    length: toScene(v.innerLengthCm),
    height: toScene(v.innerHeightCm),
    width: toScene(v.innerWidthCm),
  }
}

export function containerCenter(v: Pick<VehicleConfig, 'innerLengthCm' | 'innerWidthCm' | 'innerHeightCm'>): Vec3 {
  const { length, height, width } = containerSize(v)
  return [length / 2, height / 2, width / 2]
}
