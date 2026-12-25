import type { Page } from '@playwright/test'
import { attachJson, expect, PLANNER_ROUTE, test } from './fixtures'
import { frameCost, most, recordFrames, SCENE_BUDGET, takeFrames, type LoggedFrame } from './frame-cost'
import { drawnFrames, waitDemandIdle, waitSceneOpen } from './viewer-helpers'

/**
 * Ngân sách của Planner với 1.000 kiện, tám điểm giao, ở ba bậc hình: đứng yên, xoay, phát lại lượt xếp và dỡ hàng. Chỉ canh thứ đếm được
 * (lượt vẽ, tam giác, shader, hình học, số khung): CI vẽ bằng phần mềm nên mili giây ở đó không nói gì về máy người dùng. Lúc xe chạy giả
 * định có spec riêng (`drive-budget`).
 */
test.use({ collectConsoleErrors: true })

/** Đứng yên chừng này mili giây mà không vẽ thêm khung nào. */
const QUIET_MS = 3_000
/** Vài bước phát lại là đủ mọi loại khung: kiện bay vào thùng, kiện chờ, kiện vừa đặt. */
const PLAYED_STEPS = 6

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const stepOf = async (page: Page) => Number(await page.getByRole('slider', { name: /^(Bước xếp|Đã dỡ)$/ }).inputValue())

/** Kéo chuột ngang khung 3D bắt đầu ở góc trống trên trái, để camera xoay mà không chọn kiện nào. */
async function orbit(page: Page) {
  const box = (await page.locator('canvas:not(.maplibregl-canvas)').boundingBox())!
  const y = box.y + box.height * 0.6
  await page.mouse.move(box.x + box.width * 0.4, y)
  await page.mouse.down()
  for (let step = 1; step <= 8; step++) await page.mouse.move(box.x + box.width * (0.4 + step * 0.03), y)
  await page.mouse.up()
}

async function play(page: Page) {
  const from = await stepOf(page)
  await button(page, 'Phát').click()
  await expect.poll(() => stepOf(page), 'the replay moves on').toBeGreaterThanOrEqual(from + PLAYED_STEPS)
  await button(page, 'Tạm dừng').click()
}

for (const quality of ['high', 'balanced', 'low'] as const) {
  test(`1,000 packages stay inside the ${quality} budget at rest, while orbiting, replaying and unloading`, async ({ page, login, browserErrors }, testInfo) => {
    test.setTimeout(300_000)
    const cap = SCENE_BUDGET[quality]
    await login(`${PLANNER_ROUTE}?debug&packages=1000&stops=8&quality=${quality}`)
    await waitSceneOpen(page)
    await waitDemandIdle(page)
    await recordFrames(page)
    const rest = await frameCost(page)

    const drawn = await drawnFrames(page)
    await page.waitForTimeout(QUIET_MS)
    expect.soft(await drawnFrames(page) - drawn, 'frames drawn while nothing happens').toBe(0)

    const scenes: Record<string, readonly LoggedFrame[]> = {}
    const record = async (name: string, action: () => Promise<void>) => {
      await waitDemandIdle(page)
      await takeFrames(page)
      await action()
      await waitDemandIdle(page)
      scenes[name] = await takeFrames(page)
    }
    await record('orbit', () => orbit(page))
    await page.getByRole('slider', { name: 'Bước xếp', exact: true }).focus()
    await page.keyboard.press('Home')
    await record('replay', () => play(page))
    await button(page, 'Dỡ hàng').click()
    await record('unload', () => play(page))
    const after = await frameCost(page)

    await attachJson(testInfo, `viewer-budget-${quality}`, {
      rest, after,
      scenes: Object.fromEntries(Object.entries(scenes).map(([name, frames]) => [name, {
        frames: frames.length, drawCalls: most(frames, 'drawCalls'), triangles: most(frames, 'triangles'), programs: most(frames, 'programs'),
      }])),
    })

    for (const [name, frames] of [['rest', [rest]], ...Object.entries(scenes)] as const) {
      expect(frames.length, `${name} was drawn`).toBeGreaterThan(0)
      expect.soft(most(frames, 'drawCalls'), `draw calls: ${name}`).toBeLessThanOrEqual(cap.drawCalls)
      expect.soft(most(frames, 'triangles'), `triangles: ${name}`).toBeLessThanOrEqual(cap.triangles)
      expect.soft(most(frames, 'programs'), `shaders: ${name}`).toBeLessThanOrEqual(cap.programs)
      expect.soft(most(frames, 'programsMade'), `no shader is built after opening: ${name}`).toBe(rest.programsMade)
    }
    expect(browserErrors).toEqual([])
  })
}
