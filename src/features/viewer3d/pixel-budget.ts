/**
 * Trần điểm ảnh của khung 3D (thuần). Hệ số nét (DPR) nhân cả hai chiều nên màn 4K hay cửa sổ rộng tốn gấp nhiều lần máy tính xách
 * tay ở cùng một bậc hình; trần giữ giá của một khung theo **số điểm phải tô**, không theo cỡ màn. Nhãn, đường chỉ dẫn và panel là
 * DOM nên luôn nét đủ.
 */

/** Dưới mức này hình nhoè tới mức không đọc được mép kiện: thà vẽ quá trần. */
export const MIN_DPR = 0.5

/** Trần của khung nét lúc cảnh nghỉ (`rest-dpr.ts`): đủ nét ở 1.366 × 768 và 1.600 × 900, màn 4K vẽ bằng bộ xử lý không đứng cả giây. */
export const REST_MAX_PIXELS = 2_500_000

/** Hệ số `wanted` sau khi hạ cho vừa trần; khung chưa có cỡ thì chưa hạ gì. */
export function cappedDpr({ wanted, cssWidth, cssHeight, maxPixels }: {
  wanted: number
  cssWidth: number
  cssHeight: number
  maxPixels: number
}): number {
  const area = cssWidth * cssHeight
  if (!(area > 0)) return wanted
  return Math.min(wanted, Math.max(MIN_DPR, Math.sqrt(maxPixels / area)))
}
