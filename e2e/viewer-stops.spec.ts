import type { Page } from '@playwright/test'
import { attachJson, attachScreenshot, expect, PLANNER_ROUTE, test } from './fixtures'
import { metrics, openInspector, settle, showWholePlan, waitCameraSettled, waitIdle } from './viewer-helpers'

/**
 * Hàng theo điểm giao trong Planner: khung 3D chỉ có kiện theo màu điểm giao, không chia thùng; chỉ số từng điểm, ổn định khi phanh và
 * mức hạn nằm ở hộp Chi tiết. Số draw call không tăng theo số điểm giao.
 */
test.use({ collectConsoleErrors: true })

const STOP_COUNTS = [1, 4, 8] as const

const fixtureRoute = (stops: number, tier: string) => `${PLANNER_ROUTE}?debug&packages=1000&quality=${tier}&stops=${stops}`

async function restingDrawCalls(page: Page) {
  await page.waitForFunction(() => Number(document.querySelector<HTMLElement>('[data-viewer-performance]')?.dataset.drawCalls) > 0)
  await waitCameraSettled(page)
  await waitIdle(page)
  return Number((await metrics(page)).drawCalls)
}

test('a plan costs the same draw calls with 1, 4 and 8 stops, in the balanced and the low tier', async ({ page, login, browserErrors }, testInfo) => {
  test.slow()
  const drawCalls: Record<string, number[]> = { balanced: [], low: [] }
  await login(PLANNER_ROUTE)
  for (const tier of ['balanced', 'low'] as const) {
    for (const stops of STOP_COUNTS) {
      await page.goto(fixtureRoute(stops, tier))
      drawCalls[tier]!.push(await restingDrawCalls(page))
    }
    expect(new Set(drawCalls[tier]).size, JSON.stringify(drawCalls)).toBe(1)
    expect(drawCalls[tier]![0], tier).toBeLessThan(100)
  }
  await attachJson(testInfo, 'stop-draw-calls', drawCalls)
  expect(browserErrors).toStrictEqual([])
})

test('the Details box gives the figures of every stop, the braking and cornering warning, and the deadline of every stop', async ({ page, login, browserErrors }, testInfo) => {
  await login(`${PLANNER_ROUTE}?debug&quality=balanced`)
  await showWholePlan(page)
  await settle(page, 300)
  const panel = await openInspector(page, 'operations')

  const stops = panel.getByRole('region', { name: 'Theo điểm giao', exact: true })
  await expect(stops.locator('[data-stop-metrics]')).toHaveCount(4)
  for (const stop of await stops.locator('[data-stop-metrics]').all()) await expect(stop).toContainText(/Điểm \d · .+\d+ kiện · /)
  // Bản đã duyệt của seed là phương án "Gom theo điểm giao": hàng các điểm không nằm chung chiều dài thùng
  await expect(stops).toContainText('Hàng của mỗi điểm giao nằm một đoạn thùng riêng.')

  const restraint = panel.getByRole('region', { name: 'Ổn định khi phanh và vào cua', exact: true })
  await expect(restraint.getByText('MOCK RESULT', { exact: true })).toBeVisible()
  await expect(restraint.locator('[data-slide-count]')).toHaveText(/^\d+ kiện dễ trượt$/)
  await expect(panel.getByRole('region', { name: 'Mức hạn', exact: true }).getByRole('listitem')).toHaveCount(4)
  await stops.scrollIntoViewIfNeeded()
  await attachScreenshot(page, testInfo, 'planner-stop-figures', { style: '[data-viewer-performance] { visibility: hidden !important; }' })
  expect(browserErrors).toStrictEqual([])
})
