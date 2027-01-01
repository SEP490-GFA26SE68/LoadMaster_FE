import type { Page, Route } from '@playwright/test'
import { expect, PLANNER_ROUTE, test } from './fixtures'
import {
  closeInspector, instancePoint, openInspector, R3F_DEPS, waitCameraSettled, waitDemandIdle, waitSceneOpen, type R3FModule,
} from './viewer-helpers'

/**
 * Planner dịch mọi shader rồi mới vẽ khung đầu (`scene/ShaderWarmup`). Dịch một shader giữa lúc người dùng đang xoay hay đang xem
 * phát lại là một quãng đứng 20–120 ms, nên mở xong thì rê, chọn, đi bước và dỡ hàng không được thêm shader nào. Vật liệu chỉ hiện
 * về sau phải có mặt ẩn trong cảnh (`scene/WarmupMaterials`) hoặc dùng chung chương trình với vật đang có.
 */
test.use({ collectConsoleErrors: true })

/** Trần số shader của cảnh lúc đứng yên, theo bậc hình. */
const MAX_PROGRAMS = { high: 22, balanced: 18, low: 10 } as const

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

/** Tệp ảnh phản chiếu của xe; gói mã tham chiếu tới nó có thêm query nên không khớp. */
const STUDIO_MAP = /\/vehicle-studio[^/?]*\.bin$/
/** Số lần dữ liệu của ảnh phản chiếu được gửi lên card: 1 là còn ảnh giữ chỗ, 2 là ảnh của tệp đã vào. */
const reflectionUploads = (page: Page) => page.evaluate(async (url) => {
  const { _roots } = (await import(url)) as R3FModule
  const { scene } = _roots.get(document.querySelector('canvas:not(.maplibregl-canvas)')!)!.store.getState()
  const versions = new Set<number>()
  scene.traverse((object) => {
    const material = (object as unknown as { material?: { envMap?: { version: number } | null } }).material
    if (material?.envMap) versions.add(material.envMap.version)
  })
  return [...versions]
}, R3F_DEPS)

const LATE_MAPS = [
  { name: 'arrives late', uploads: 2, answer: (route: Route) => route.continue() },
  { name: 'cannot be loaded', uploads: 1, answer: (route: Route) => route.fulfill({ status: 404 }) },
]
for (const { name, uploads, answer } of LATE_MAPS) {
  test(`high: no shader is compiled again when the reflection map ${name}`, async ({ page, login, browserErrors }) => {
    // Giữ tệp lại tới khi cảnh đã mở và nghỉ: chậm bao nhiêu cũng vậy, không phụ thuộc máy nhanh hay chậm
    let release = () => {}
    const held = new Promise<void>((resolve) => { release = resolve })
    await page.route(STUDIO_MAP, async (route) => { await held; await answer(route) })
    await login(`${PLANNER_ROUTE}?debug&packages=132&quality=high`)
    await waitDemandIdle(page)
    const opened = await programs(page)
    expect(await reflectionUploads(page), 'the placeholder is in use').toEqual([1])
    const answered = page.waitForResponse(STUDIO_MAP)
    release()
    await answered
    await expect.poll(() => reflectionUploads(page), 'every vehicle material shares one reflection map').toEqual([uploads])
    expect(await addedSince(page, opened), 'after the answer').toEqual([])
    expect(browserErrors.filter((message) => !message.includes('404'))).toEqual([])
  })
}

test('a real plan with zone strips plays its loading pass, shows its centre of mass and unloads without a new shader', async ({ page, login, browserErrors }) => {
  await login(`${PLANNER_ROUTE}?debug&quality=balanced`)
  await waitSceneOpen(page)
  const opened = await programs(page)
  const slider = page.getByRole('slider', { name: 'Bước xếp', exact: true })
  await button(page, 'Phát').click()
  await expect(slider, 'the pass starts over').not.toHaveValue(await slider.getAttribute('max') ?? '')
  await expect.poll(async () => Number(await slider.inputValue()), 'the pass moves on').toBeGreaterThan(3)
  await button(page, 'Tạm dừng').click()
  await slider.press('End')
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
