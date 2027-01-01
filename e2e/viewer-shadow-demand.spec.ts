import type { Page } from '@playwright/test'
import type { InstancedMesh } from 'three'
import { attachJson, expect, PLANNER_ROUTE, test } from './fixtures'
import { drawnFrames, metrics, R3F_DEPS, waitCameraSettled, waitDemandIdle, waitIdle, type R3FModule } from './viewer-helpers'

/**
 * Bóng đổ theo yêu cầu (`ShadowOnDemand`, chỉ tier high có bóng): xoay camera hay rê chuột vẽ nhiều khung mà shadow map không vẽ lại
 * lần nào; dời kiện (về đầu, tiến một bước) thì vẽ lại. Số draw call của overlay giữ chi phí khung có lượt bóng nên không đổi khi xoay.
 */
const ROUTE = `${PLANNER_ROUTE}?debug&packages=1000&quality=high`
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/**
 * Chờ scene nghỉ hẳn rồi thêm một nhịp lấy mẫu của overlay (500 ms) để số lần vẽ bóng là của khung cuối. `waitIdle` đầu tiên chờ
 * khung 3D (tải lười) có mặt: `waitCameraSettled` đọc thẳng canvas.
 */
async function restingMetrics(page: Page) {
  await waitIdle(page)
  await waitCameraSettled(page)
  await waitDemandIdle(page, 600)
  await page.waitForTimeout(700)
  await waitIdle(page)
  return metrics(page)
}

const passesOf = async (page: Page) => Number((await metrics(page)).shadowPasses)

test('orbit and hover reuse the shadow map; moving cargo redraws it', async ({ page, login, browserErrors }, testInfo) => {
  await login(ROUTE, 'dispatcher')
  const opened = await restingMetrics(page)
  expect(opened.qualityTier).toBe('high')
  expect(Number(opened.shadowPasses), 'the first frame draws the shadow map').toBeGreaterThan(0)

  const canvas = (await page.locator('canvas:not(.maplibregl-canvas)').boundingBox())!
  const framesBefore = await drawnFrames(page)
  await page.mouse.move(canvas.x + canvas.width * 0.2, canvas.y + canvas.height * 0.5)
  await page.mouse.down()
  for (let i = 1; i <= 24; i++) {
    await page.mouse.move(canvas.x + canvas.width * 0.2 + i * 6, canvas.y + canvas.height * 0.5 + Math.sin(i / 3) * 14)
    await page.waitForTimeout(40)
  }
  await page.mouse.up()
  for (let i = 0; i <= 20; i++) {
    await page.mouse.move(canvas.x + canvas.width * (0.3 + i * 0.02), canvas.y + canvas.height * 0.55)
    await page.waitForTimeout(30)
  }
  const orbited = await restingMetrics(page)
  const frames = (await drawnFrames(page)) - framesBefore
  expect(frames, 'the orbit drew frames').toBeGreaterThan(5)
  expect(orbited.shadowPasses, 'orbit and hover do not redraw the shadow map').toBe(opened.shadowPasses)
  expect(orbited.drawCalls, 'debug draw calls keep the cost of a frame with a shadow pass').toBe(opened.drawCalls)

  await button(page, 'Về đầu').click()
  await expect.poll(() => passesOf(page), { message: 'moving cargo redraws the shadow map' }).toBeGreaterThan(Number(opened.shadowPasses))
  const stepped = await restingMetrics(page)
  await button(page, 'Tiến một bước').click()
  await expect.poll(() => passesOf(page)).toBeGreaterThan(Number(stepped.shadowPasses))

  await attachJson(testInfo, 'shadow-passes', { opened, orbited, framesDuringOrbit: frames, stepped, final: await metrics(page) })
  expect(browserErrors).toStrictEqual([])
})

/**
 * three đẩy dữ liệu instance của một vật lên card một lần cho mỗi số khung, và lượt bóng đã dùng số khung của lần vẽ sau: khung kế
 * không có lượt bóng (trong quãng chờ 83 ms) từng vẽ kiện ở chỗ cũ. Vẽ bằng chính renderer của màn, ba lần liền trong một lượt mã, giờ
 * đứng yên để quãng chờ không trôi trên máy chậm.
 */
test('the frame right after a shadow pass draws the cargo where it is now', async ({ page, login }) => {
  await login(ROUTE, 'dispatcher')
  await restingMetrics(page)
  const drawn = await page.evaluate(async (url) => {
    const { _roots } = (await import(url)) as R3FModule
    const canvas = document.querySelector<HTMLCanvasElement>('canvas:not(.maplibregl-canvas)')!
    const { gl, scene, camera } = _roots.get(canvas)!.store.getState()
    const cargo = scene.getObjectByName('cargo-opaque') as InstancedMesh
    const nowhere = camera.matrixWorld.clone().makeScale(0, 0, 0)
    const hide = (from: number, to: number) => {
      for (let i = from; i < to; i++) cargo.setMatrixAt(i, nowhere)
      cargo.instanceMatrix.needsUpdate = true
    }
    const draw = () => {
      gl.render(scene, camera)
      return { calls: gl.info.render.calls, image: canvas.toDataURL() }
    }
    const later = performance.now() + 1_000
    performance.now = () => later
    try {
      hide(0, 1)
      const shadowed = draw()
      hide(1, cargo.count)
      return [shadowed, draw(), draw()]
    } finally {
      // Hàm gốc nằm ở prototype: bỏ bản ghi đè là đồng hồ chạy lại
      delete (performance as { now?: unknown }).now
    }
  }, R3F_DEPS)
  const [shadowed, next, again] = drawn.map((frame) => frame.calls)
  expect(shadowed, 'only the first of the three frames redraws the shadow map').toBeGreaterThan(next!)
  expect(again).toBe(next)
  expect(drawn[1]!.image === drawn[0]!.image, 'the cargo is gone from the very next frame').toBe(false)
  expect(drawn[1]!.image === drawn[2]!.image, 'and that frame is already the final one').toBe(true)
})
