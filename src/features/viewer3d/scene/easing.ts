/**
 * Đường chuyển động dùng chung của cảnh 3D: tăng tốc đều trong phần `accel` đầu rồi hãm đều tới lúc đứng lại — vận tốc 0 ở cả
 * hai đầu nên vật không giật khi rời chỗ hay khi tới nơi.
 */
export function glide(u: number, accel: number): number {
  if (u <= 0) return 0
  if (u >= 1) return 1
  return u <= accel ? (u * u) / accel : 1 - (1 - u) ** 2 / (1 - accel)
}

export const clamp01 = (u: number) => Math.min(1, Math.max(0, u))

export const smoothstep = (u: number) => u * u * (3 - 2 * u)
