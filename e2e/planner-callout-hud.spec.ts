import type { Page } from '@playwright/test'
import { expect, PLANNER_ROUTE, test } from './fixtures'
import { waitDemandIdle, waitSceneOpen } from './viewer-helpers'

/**
 * Nhãn neo trên kiện ("Hiện tại", "Tiếp theo", "Đã chọn") không đè lên khối nào của HUD. Kiện sát cabin nằm ngay cạnh bảng "Điểm giao ·
 * thứ tự dỡ" ở 1.366 × 768 nên nhãn của nó là ca khó nhất.
 */
const HUD = '[data-hud-stops], [data-hud-corner] > *, [data-scene-inspector] > *, [data-inspector-box]'

/** Các cặp nhãn neo — khối HUD đang chồng nhau, đọc cùng một lúc; `labels` để biết phép đo có gì để đo. */
const collisions = (page: Page) => page.evaluate((hud) => {
  const shown = (element: Element) => { const box = element.getBoundingClientRect(); return box.width > 0 && box.height > 0 }
  const labels = [...document.querySelectorAll('[data-scene-callout]')].filter(shown), blocks = [...document.querySelectorAll(hud)].filter(shown)
  const hits = labels.flatMap((label) => blocks.flatMap((block) => {
    const a = label.getBoundingClientRect(), b = block.getBoundingClientRect()
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
    return x > 1 && y > 1 ? [`${label.textContent} đè ${block.textContent?.slice(0, 30)} ${Math.round(x)}×${Math.round(y)}`] : []
  }))
  return { labels: labels.length, hits }
}, HUD)

for (const [width, height] of [[1_366, 768], [1_440, 900]] as const) {
  test(`cargo labels keep clear of the HUD while the pass steps on at ${width} × ${height}`, async ({ page, login, browserErrors }) => {
    await page.setViewportSize({ width, height })
    await login(`${PLANNER_ROUTE}?debug&quality=low`)
    await waitSceneOpen(page)
    await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click()
    await page.getByRole('slider', { name: 'Bước xếp', exact: true }).focus()
    await page.keyboard.press('Home')
    for (let step = 1; step <= 6; step += 1) {
      if (step > 1) await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('slider', { name: 'Bước xếp', exact: true })).toHaveValue(String(step))
      await waitDemandIdle(page)
      const { labels, hits } = await collisions(page)
      expect(labels, `bước ${step}`).toBeGreaterThanOrEqual(2)
      expect(hits, `bước ${step}`).toStrictEqual([])
    }
    // Hộp "Chi tiết / Hiển thị" mở ra thay cột thẻ kiện: nhãn phải nhường cả hộp đó
    await page.locator('[data-inspector-toggle]').click()
    await expect(page.locator('[data-inspector-box]')).toBeVisible()
    await waitDemandIdle(page)
    expect((await collisions(page)).hits).toStrictEqual([])
    expect(browserErrors).toStrictEqual([])
  })
}
