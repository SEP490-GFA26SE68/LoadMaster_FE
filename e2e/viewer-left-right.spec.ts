import type { Page } from '@playwright/test'
import type { InstancedMesh, Mesh } from 'three'
import { attachJson, attachScreenshot, expect, PLANNER_ROUTE, test } from './fixtures'
import {
  cameraPreset, R3F_DEPS, renderCameraChange, selectedPlacementId, showWholePlan, SOURCE_MODULES, waitDemandIdle, type R3FModule, type ScreenPoint,
} from './viewer-helpers'

/** Tâm của mọi kiện đang vẽ, theo px của trang, xếp từ mép trái sang mép phải màn. */
function cargoLeftToRight(page: Page): Promise<ScreenPoint[]> {
  return page.evaluate(async (url) => {
    const { _roots } = (await import(url)) as R3FModule
    const canvas = document.querySelector('canvas:not(.maplibregl-canvas)')!
    const s = _roots.get(canvas)!.store.getState(), r = canvas.getBoundingClientRect()
    const mesh = s.scene.getObjectByName('cargo-opaque') as InstancedMesh, matrix = s.camera.matrixWorld.clone()
    return Array.from({ length: mesh.count }, (_, index) => {
      mesh.getMatrixAt(index, matrix)
      const p = s.camera.position.clone().setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld).project(s.camera)
      return { x: r.x + (p.x + 1) * r.width / 2, y: r.y + (1 - p.y) * r.height / 2 }
    }).sort((a, b) => a.x - b.x)
  }, R3F_DEPS)
}

/** Kiện của phương án mẫu: tâm cách vách trái bao nhiêu cm, theo dữ liệu — không theo hình. */
function centreFromLeftWall(page: Page, id: string) {
  return page.evaluate(async ({ url, id }) => {
    const model = await ((await import(url)) as typeof import('@/test/scene')).seedScene()
    const p = model.placements.find((placement) => placement.id === id)!
    return { centreCm: p.position.y + p.widthCm / 2, yCm: p.position.y, innerWidthCm: model.vehicle.innerWidthCm }
  }, { url: SOURCE_MODULES.scene, id })
}

/** Bấm vào một điểm của khung 3D, chờ thẻ kiện đổi, rồi đọc khoảng cách tới vách trái người dùng thấy trên thẻ. */
async function pick(page: Page, point: ScreenPoint) {
  const before = await selectedPlacementId(page)
  await page.mouse.click(point.x, point.y)
  await expect.poll(() => selectedPlacementId(page), 'clicking a package selects it').not.toBe(before)
  const id = await selectedPlacementId(page)
  const label = page.getByRole('complementary', { name: 'Kiện đang chọn' }).getByText('Vị trí (từ vách trước · vách trái · sàn)', { exact: true })
  const position = await label.locator('xpath=following-sibling::dd').innerText()
  return { id, shownLeftWallCm: Number(position.split(' · ')[1]!.replace(',', '.')), ...await centreFromLeftWall(page, id) }
}

test('seen from the rear door the left wall is on the left of the screen, and nothing in the scene is mirrored', async ({ page, login, browserErrors }, testInfo) => {
  await login(`${PLANNER_ROUTE}?debug&quality=high`)
  await showWholePlan(page)
  await renderCameraChange(page, () => cameraPreset(page, 'Cửa sau'))
  await waitDemandIdle(page)
  const points = await cargoLeftToRight(page)
  const left = await pick(page, points[0]!)
  await attachScreenshot(page, testInfo, 'rear-left-package')
  const right = await pick(page, points.at(-1)!)
  await attachJson(testInfo, 'picked', { left, right })

  // Bấm bên trái màn thì trúng kiện ở nửa vách trái, bấm bên phải thì trúng kiện ở nửa vách phải; số trên thẻ nói đúng như vậy
  expect(left.centreCm).toBeLessThan(left.innerWidthCm / 2)
  expect(right.centreCm).toBeGreaterThan(right.innerWidthCm / 2)
  expect([left.shownLeftWallCm, right.shownLeftWallCm]).toStrictEqual([left.yCm, right.yCm])

  const mirror = await page.evaluate(async (url) => {
    const { _roots } = (await import(url)) as R3FModule
    const s = _roots.get(document.querySelector('canvas:not(.maplibregl-canvas)')!)!.store.getState()
    const mirrored: string[] = []
    s.scene.traverse((object) => {
      if ((object as Mesh).isMesh && object.matrixWorld.determinant() < 0) mirrored.push(object.name || object.type)
    })
    const plate = s.scene.getObjectByName('vehicle-plate')!, origin = plate.getWorldPosition(s.camera.position.clone())
    const across = plate.localToWorld(s.camera.position.clone().set(1, 0, 0)).sub(origin)
    return { mirrored, plateReadsTowards: across.toArray().map((value) => Math.round(value) + 0) }
  }, R3F_DEPS)
  // Người đứng sau xe nhìn về −x có tay phải là −z: chữ trên biển số chạy sang phải họ, tức là đọc xuôi
  expect(mirror).toStrictEqual({ mirrored: [], plateReadsTowards: [0, 0, -1] })
  expect(browserErrors).toStrictEqual([])
})
