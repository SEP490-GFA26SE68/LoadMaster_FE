import type { Page } from '@playwright/test'

export type QualityTier = 'low' | 'balanced' | 'high'

/**
 * DPR của khung lúc nghỉ trên thiết bị 2×: bậc high 2, hai bậc kia 1,5, rồi kẹp để khung không quá trần điểm ảnh lúc nghỉ (4 triệu ở
 * high, 2,5 triệu ở hai bậc kia — AGENTS.md mục 7). Số viết lại ở đây, không lấy từ mã của app.
 */
const REST: Record<QualityTier, { dpr: number; maxPixels: number }> = {
  low: { dpr: 1.5, maxPixels: 2_500_000 },
  balanced: { dpr: 1.5, maxPixels: 2_500_000 },
  high: { dpr: 2, maxPixels: 4_000_000 },
}

export function restDpr(page: Page, tier: QualityTier): Promise<number> {
  return page.locator('canvas:not(.maplibregl-canvas)').evaluate((canvas, { dpr, maxPixels }) => {
    const { width, height } = canvas.getBoundingClientRect()
    return Math.min(dpr, Math.sqrt(maxPixels / (width * height)))
  }, REST[tier])
}
