type Vec3 = readonly [number, number, number]

/** Lùi xa hơn khung cuối chừng này rồi mới tiến vào. */
const PULL_BACK = 1.35
const RISE = 0.06

/** `smoothTime` của lượt vào khung đầu tiên — dài gấp đôi một lần đổi góc nhìn. */
export const OPENING_SMOOTH_TIME = 0.55

/** Chỗ đặt máy quay trước khi tiến vào khung `position` nhìn về `target`: cùng hướng nhìn, xa hơn và cao hơn một chút. */
export function openingEye(position: Vec3, target: Vec3): [number, number, number] {
  const [x, y, z] = [0, 1, 2].map((i) => target[i]! + (position[i]! - target[i]!) * PULL_BACK) as [number, number, number]
  const distance = Math.hypot(position[0] - target[0], position[1] - target[1], position[2] - target[2])
  return [x, y + distance * RISE, z]
}
