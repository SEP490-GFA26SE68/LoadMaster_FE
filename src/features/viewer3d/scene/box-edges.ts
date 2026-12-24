import type { Vec3 } from './units'

/** Mười hai cạnh của hộp một đơn vị quanh gốc, mỗi cặp điểm liền nhau là một cạnh — cho `Line segments`. */
export const UNIT_BOX_EDGES: readonly Vec3[] = [
  ...[-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y): Vec3[] => [[x, y, -0.5], [x, y, 0.5]])),
  ...[-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((z): Vec3[] => [[x, -0.5, z], [x, 0.5, z]])),
  ...[-0.5, 0.5].flatMap((y) => [-0.5, 0.5].flatMap((z): Vec3[] => [[-0.5, y, z], [0.5, y, z]])),
]
