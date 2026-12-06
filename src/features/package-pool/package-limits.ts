/**
 * Giới hạn số của kiện — một chỗ cho form kiện (máy chủ), gợi ý quy tắc xếp hàng và nhập file. Khớp giới hạn máy chủ kiểm khi lưu kiện.
 * `min` / `max` tính cả hai đầu, trừ kích thước và khối lượng phải lớn hơn 0.
 */
export const PACKAGE_LIMITS = {
  /** Dài, rộng, cao (cm): > 0 và ≤ max. */
  dimensionCm: { max: 1500 },
  /** Khối lượng (kg): > 0 và ≤ max. */
  weightKg: { max: 20_000 },
  /** Số nguyên. */
  fragilityLevel: { min: 0, max: 5 },
  /** Số nguyên. */
  priority: { min: 1, max: 4 },
  /** Số nguyên. */
  maxLayers: { min: 1, max: 20 },
  /** Tải đặt phía trên tối đa (kg). */
  maxTopLoadKg: { min: 0, max: 50_000 },
  /** Sức chịu nén mặt trên σ (kg/m²). */
  topLoadCapacityKgM2: { min: 0, max: 50_000 },
  /** Tỷ lệ đỡ đáy tối thiểu. */
  minSupportRatio: { min: 0, max: 1 },
} as const

/** Mức dễ vỡ từ mức này trở lên là hàng dễ vỡ: bộ tối ưu không xếp hàng đè lên. */
export const FRAGILE_LEVEL_MIN = 3
