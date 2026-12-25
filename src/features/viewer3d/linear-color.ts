/**
 * Pha màu trong không gian tuyến tính, cùng công thức với `Color` của Three.js (`tests/viewer-linear-color.test.ts` so từng mã màu).
 * Viết riêng để chú giải và trang Planner tính được màu kiện mà không kéo lõi Three.js vào gói tải đầu của trang.
 */
export type LinearColor = readonly [red: number, green: number, blue: number]

/** `#rrggbb` hoặc `#rgb`; token màu của app chỉ có hai dạng này. */
export function linearOf(hex: string): LinearColor {
  const digits = hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1)
  const value = Number.parseInt(digits, 16)
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)]
}

export function hexOf(color: LinearColor): string {
  return `#${color.map((channel) => toByte(channel).toString(16).padStart(2, '0')).join('')}`
}

export function scaled([red, green, blue]: LinearColor, factor: number): LinearColor {
  return [red * factor, green * factor, blue * factor]
}

export function mixed(from: LinearColor, to: LinearColor, t: number): LinearColor {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t]
}

function toLinear(channel: number): number {
  return channel < 0.04045 ? channel * 0.0773993808 : (channel * 0.9478672986 + 0.0521327014) ** 2.4
}

function toByte(channel: number): number {
  const display = channel < 0.0031308 ? channel * 12.92 : 1.055 * channel ** 0.41666 - 0.055
  return Math.round(Math.min(1, Math.max(0, display)) * 255)
}
