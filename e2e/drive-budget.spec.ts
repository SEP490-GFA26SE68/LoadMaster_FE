import { attachJson, expect, PLANNER_ROUTE, test } from './fixtures'
import { driveBar, driveButton, driveStart, readDrive, recordDrive, ROLLING_PHASES, waitDrive, type DriveFrame } from './drive-helpers'
import { frameCost, most, SCENE_BUDGET } from './frame-cost'
import { waitDemandIdle, waitSceneOpen } from './viewer-helpers'

/**
 * Ngân sách của cảnh 1.000 kiện, tám điểm giao: lúc nghỉ và lúc xe đang chạy giả định, ở ba mức chất lượng. Chỉ giữ thứ đếm được (lượt vẽ, tam giác,
 * shader, lượt bóng, số lần danh sách kiện đổi): máy CI vẽ bằng phần mềm nên mili giây ở đó không nói gì về máy người dùng.
 */
const DRIVING = {
  high: { drawCalls: 55, triangles: 170_000 },
  balanced: { drawCalls: 45, triangles: 120_000 },
  low: { drawCalls: 29, triangles: 50_000 },
} as const

/** Shader chuyến chạy được thêm vào, dựng xong trước khi xe lăn bánh */
const EXTRA_PROGRAMS = 5
/** Danh sách kiện đổi nhiều nhất một lần mỗi chừng này mili giây thật, kể cả khi chạy ×4 */
const CARGO_CHANGE_MS = 120

/** Các chuỗi khung liền nhau lúc xe lăn bánh. */
function rollingRuns(frames: readonly DriveFrame[]): DriveFrame[][] {
  const runs: DriveFrame[][] = []
  let open = false
  for (const frame of frames) {
    const rolling = ROLLING_PHASES.includes(frame.phase)
    if (rolling && !open) runs.push([])
    if (rolling) runs.at(-1)!.push(frame)
    open = rolling
  }
  return runs
}

for (const quality of ['high', 'balanced', 'low'] as const) {
  test.describe(quality, () => {
    test.use({ collectConsoleErrors: true })

    test(`a test drive with 1,000 packages stays inside the ${quality} budget`, async ({ page, login, browserErrors }, testInfo) => {
      test.setTimeout(540_000)
      const restCap = SCENE_BUDGET[quality], driving = DRIVING[quality]
      await login(`${PLANNER_ROUTE}?debug&packages=1000&stops=8&quality=${quality}`)
      await waitSceneOpen(page)
      await waitDemandIdle(page)
      await recordDrive(page)
      const rest = await frameCost(page)
      expect.soft(rest.drawCalls, 'draw calls at rest').toBeLessThanOrEqual(restCap.drawCalls)
      expect.soft(rest.triangles, 'triangles at rest').toBeLessThanOrEqual(restCap.triangles)
      expect.soft(rest.programs, 'shaders at rest').toBeLessThanOrEqual(restCap.programs)

      await driveStart(page).click()
      // Mỗi khung tiến nhiều nhất 200 ms ở ×2, đoạn đường ngắn nhất dài 360 ms: máy chậm cũng vẽ đủ mọi đoạn. Lượt dỡ chạy ×4, nơi danh sách kiện đổi dày nhất.
      await driveButton(page, '×2').click()
      await waitDrive(page, { phase: 'open', stop: 0 })
      await driveButton(page, '×4').click()
      await waitDrive(page, { stop: 1 })
      await driveButton(page, 'Dừng').click()
      await waitDrive(page, { status: 'paused' })
      await waitDemandIdle(page)

      const { frames, cargoChanges } = await readDrive(page)
      const moving = frames.filter(({ status }) => status === 'running')
      const phases = [...new Set(moving.map(({ phase }) => phase))]
      await attachJson(testInfo, `drive-budget-${quality}`, {
        rest, cargoChanges: cargoChanges.length,
        phases: Object.fromEntries(phases.map((phase) => {
          const own = moving.filter((frame) => frame.phase === phase)
          return [phase, { frames: own.length, drawCalls: most(own, 'drawCalls'), triangles: most(own, 'triangles'), programs: most(own, 'programs') }]
        })),
      })

      expect(phases, 'every part of the leg was drawn').toEqual(expect.arrayContaining([...ROLLING_PHASES, 'open', 'unload']))
      expect.soft(most(moving, 'drawCalls'), 'draw calls while driving').toBeLessThanOrEqual(driving.drawCalls)
      expect.soft(most(moving, 'triangles'), 'triangles while driving').toBeLessThanOrEqual(driving.triangles)
      expect.soft(most(moving, 'programs'), 'shaders while driving').toBeLessThanOrEqual(rest.programs + EXTRA_PROGRAMS)
      expect.soft(new Set(moving.map(({ programsMade }) => programsMade)).size, 'no shader is built once the truck runs').toBe(1)

      // Trạng thái trên thanh chạy theo sau khung vẽ một nhịp nên khung cuối của mỗi chuỗi có thể đã là lúc mở cửa. Chuỗi cuối — vừa lăn bánh
      // tới điểm kế thì bấm Dừng — có khi chỉ một khung, không có gì để so.
      const runs = rollingRuns(moving)
      for (const run of runs) {
        expect.soft(new Set(run.slice(0, -1).map(({ shadowPasses }) => shadowPasses)).size, 'shadows stay put while the truck rolls').toBeLessThanOrEqual(1)
      }
      const shadowsAdded = moving.at(-1)!.shadowPasses - runs[0]![0]!.shadowPasses
      if (quality === 'high') expect.soft(shadowsAdded, 'shadows follow the unloading').toBeGreaterThanOrEqual(1)
      else expect.soft(shadowsAdded, 'no shadow pass below high').toBe(0)

      expect(cargoChanges.length, 'the panel follows the unloading').toBeGreaterThanOrEqual(2)
      expect.soft(cargoChanges.length, 'cargo changes stay rare').toBeLessThanOrEqual((cargoChanges.at(-1)! - cargoChanges[0]!) / CARGO_CHANGE_MS + 2)

      await driveButton(page, 'Thoát chạy giả định').click()
      await expect(driveBar(page)).toHaveCount(0)
      await waitDemandIdle(page)
      const after = await frameCost(page)
      expect.soft(after.drawCalls, 'leaving takes the road away').toBeLessThanOrEqual(restCap.drawCalls)
      expect.soft(after.triangles, 'leaving takes the road away').toBeLessThanOrEqual(restCap.triangles)
      expect.soft(after.textures, 'leaving frees the textures of the road').toBeLessThanOrEqual(rest.textures)

      // Lượt sau dùng lại shader của lượt đầu và không để lại thêm gì
      await driveStart(page).click()
      await waitDrive(page, { status: 'running', phase: 'depart' })
      await driveButton(page, 'Thoát chạy giả định').click()
      await expect(driveBar(page)).toHaveCount(0)
      await waitDemandIdle(page)
      const again = await frameCost(page)
      expect.soft(again.programsMade, 'a second drive builds no shader').toBe(after.programsMade)
      expect.soft(again.geometries, 'a second drive leaves no geometry behind').toBeLessThanOrEqual(after.geometries)
      expect.soft(again.textures, 'a second drive leaves no texture behind').toBeLessThanOrEqual(after.textures)
      expect(browserErrors).toEqual([])
    })
  })
}
