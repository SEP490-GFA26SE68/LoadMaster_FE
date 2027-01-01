/**
 * Giới hạn số của kiện — một chỗ cho form kiện (máy chủ), gợi ý quy tắc xếp hàng và nhập file. Khớp giới hạn máy chủ kiểm khi lưu kiện.
 * `min` / `max` tính cả hai đầu, trừ kích thước và khối lượng phải lớn hơn 0.
 */
export const PACKAGE_LIMITS = {
  /** Dài, rộng, cao (cm): > 0 và ≤ max. */
  dimensionCm: { max: 1500 },
  /** Khối lượng (kg): > 0 và ≤ max. */
  weightKg: { max: 20_000 },
  /** Tải trên tối đa (kg); để trống là không giới hạn, 0 là không đặt gì lên trên. */
  maxTopLoadKg: { min: 0, max: 50_000 },
} as const

/** Kiện là hàng dễ vỡ khi mức dễ vỡ máy chủ giữ từ mức này; form ghi đúng mức này khi bật "Hàng dễ vỡ", 0 khi tắt. */
export const FRAGILE_LEVEL_MIN = 3
