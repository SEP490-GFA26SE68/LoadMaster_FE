import type { Page } from '@playwright/test'
import { expect, PLANNER_ROUTE, test } from './fixtures'
import {
  closeInspector, instancePoint, openInspector, R3F_DEPS, showWholePlan, waitCameraSettled, waitDemandIdle, waitSceneOpen, type R3FModule,
} from './viewer-helpers'

/**
 * Planner dịch mọi shader rồi mới vẽ khung đầu (`scene/ShaderWarmup`). Dịch một shader giữa lúc người dùng đang xoay hay đang xem
 * phát lại là một quãng đứng 20–120 ms, nên mở xong thì rê, chọn, đi bước và dỡ hàng không được thêm shader nào. Vật liệu chỉ hiện
 * về sau phải có mặt ẩn trong cảnh (`scene/WarmupMaterials`) hoặc dùng chung chương trình với vật đang có.
 */
test.use({ collectConsoleErrors: true })

/** Trần số shader của cảnh lúc đứng yên, theo bậc hình. */
const MAX_PROGRAMS = { high: 22, balanced: 18, low: 12 } as const

type DrawLog = { links: number; linksBeforeFirstDraw: number }
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** Đếm `linkProgram` và ghi lại con số đó ở lượt vẽ đầu tiên lên canvas (khung đệm mặc định, không kể ảnh phản chiếu hay bóng). */
async function recordFirstDraw(page: Page) {
  await page.addInitScript(() => {
    const log: DrawLog = { links: 0, linksBeforeFirstDraw: -1 }
    Object.assign(window, { __drawLog: log })
    const proto = WebGL2RenderingContext.prototype
    const targets = new WeakMap<WebGL2RenderingContext, WebGLFramebuffer | null>()
    const { bindFramebuffer, linkProgram } = proto
    proto.bindFramebuffer = function (target, framebuffer) {
      if (target !== this.READ_FRAMEBUFFER) targets.set(this, framebuffer)
      bindFramebuffer.call(this, target, framebuffer)
    }
    proto.linkProgram = function (program) {
      log.links++
      linkProgram.call(this, program)
    }
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const) {
      const draw = proto[name] as (...args: number[]) => void
      Object.assign(proto, { [name](this: WebGL2RenderingContext, ...args: number[]) {
        if (log.linksBeforeFirstDraw < 0 && !targets.get(this)) log.linksBeforeFirstDraw = log.links
        draw.apply(this, args)
      } })
    }
  })
}

const drawLog = (page: Page) => page.evaluate(() => (window as unknown as { __drawLog: DrawLog }).__drawLog)

/** Các shader đang sống, dạng "loại vật liệu#số thứ tự": bị huỷ rồi dịch lại thì mang số mới. */
const programs = (page: Page) => page.evaluate(async (url) => {
  const { _roots } = (await import(url)) as R3FModule
  const { gl } = _roots.get(document.querySelector('canvas:not(.maplibregl-canvas)')!)!.store.getState()
  return gl.info.programs!.map((program) => { const p = program as unknown as { id: number; type: string }; return `${p.type}#${p.id}` })
}, R3F_DEPS)

/** Shader dịch thêm kể từ lúc mở, đọc khi cảnh đã nghỉ. */
async function addedSince(page: Page, opened: string[]) {
  await waitDemandIdle(page, 400)
  return (await programs(page)).filter((program) => !opened.includes(program))
}

for (const tier of ['high', 'balanced', 'low'] as const) {
  test(`${tier}: every shader is ready before the first frame, and browsing the plan adds none`, async ({ page, login, browserErrors }) => {
    await recordFirstDraw(page)
    await login(`${PLANNER_ROUTE}?debug&packages=132&quality=${tier}`)
    await waitDemandIdle(page)
    const opened = await programs(page), log = await drawLog(page)
    expect(opened.length, 'shader budget of the tier').toBeLessThanOrEqual(MAX_PROGRAMS[tier])
    // Chiều sâu của bóng không nằm trong lượt dịch trước: ba shader rất nhẹ, dịch ở khung có bóng đầu tiên (khung thứ hai)
    const shadowOnly = opened.filter((program) => program.startsWith('MeshDepthMaterial'))
    expect(log.links - log.linksBeforeFirstDraw, 'shaders linked after the first frame was drawn').toBe(shadowOnly.length)

    await waitCameraSettled(page)
    const point = await instancePoint(page, 131)
    await page.mouse.move(point.x, point.y)
    expect(await addedSince(page, opened), 'hover').toEqual([])
    await page.mouse.click(point.x, point.y)
    expect(await addedSince(page, opened), 'select').toEqual([])
    await page.keyboard.press('Escape')
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      await page.keyboard.press(key)
      expect(await addedSince(page, opened), key).toEqual([])
    }
    await button(page, 'Dỡ hàng').click()
    expect(await addedSince(page, opened), 'unloading').toEqual([])
    for (let step = 1; step <= 3; step++) {
      await button(page, 'Tiến một bước').click()
      expect(await addedSince(page, opened), `unloading step ${step}`).toEqual([])
    }
    expect(browserErrors).toEqual([])
  })
}

test('a real plan with zone strips plays itself, shows its centre of mass and unloads without a new shader', async ({ page, login, browserErrors }) => {
  await login(`${PLANNER_ROUTE}?debug&quality=balanced`)
  await waitSceneOpen(page)
  const opened = await programs(page)
  const slider = page.getByRole('slider', { name: 'Bước xếp', exact: true })
  await expect.poll(async () => Number(await slider.inputValue()), 'the plan plays itself').toBeGreaterThan(3)
  await showWholePlan(page)
  expect(await addedSince(page, opened), 'after playing').toEqual([])
  await openInspector(page, 'display')
  await button(page, 'Hiện trọng tâm hàng (G)').click()
  await closeInspector(page)
  expect(await addedSince(page, opened), 'centre of mass').toEqual([])
  await button(page, 'Dỡ hàng').click()
  await button(page, 'Tiến một bước').click()
  expect(await addedSince(page, opened), 'unloading').toEqual([])
  expect(browserErrors).toEqual([])
})
