import type { Page } from '@playwright/test'
import type { WebGLRenderer } from 'three'
import { R3F_DEPS, SCENE_WAIT_MS } from './viewer-helpers'

/** Chi phí của một khung hình, tính như ô đo của Planner: kể cả lượt bóng gần nhất khi khung đó dùng lại bản đồ bóng cũ. */
export type FrameCost = {
  drawCalls: number
  triangles: number
  /** Shader đang dùng, và tổng số shader đã dựng từ lúc mở trang (số thứ tự của shader mới nhất) */
  programs: number
  programsMade: number
  shadowPasses: number
}

/** Một khung vẽ lúc xe chạy, kèm trạng thái mà thanh chạy đang nói ở khung đó. */
export type DriveFrame = FrameCost & { status: string; phase: string; stop: number }

type DriveRecord = { frames: DriveFrame[]; cargoChanges: number[]; cost: () => FrameCost }
/** Phần của `scene/ShadowOnDemand.tsx` cần ở đây; E2E không dịch JSX nên không lấy kiểu thẳng từ tệp đó. */
type ShadowModule = { shadowPassOf: (gl: WebGLRenderer) => { passes: number; calls: number; triangles: number; frame: number } | undefined }

/** Một chặng của cảnh 1.000 kiện cần chừng ba mươi khung; máy CI vẽ bằng phần mềm mất một tới hai giây cho mỗi khung. */
const LEG_WAIT_MS = 4 * SCENE_WAIT_MS

/** Các đoạn xe lăn bánh: hàng đứng yên trong thùng nên bóng không phải vẽ lại. */
export const ROLLING_PHASES: readonly string[] = ['depart', 'cruise', 'corner', 'straight', 'brake']

export const driveBar = (page: Page) => page.locator('[data-drive-bar]')

export const driveStart = (page: Page) => page.getByRole('button', { name: 'Chạy giả định', exact: true })

export const driveButton = (page: Page, name: string) => driveBar(page).getByRole('button', { name, exact: true })

/** Chờ thanh chạy tới đúng trạng thái, hỏi ở từng khung hình: đoạn đường thẳng chỉ dài vài trăm mili giây nên hỏi thưa là lỡ mất. */
export async function waitDrive(page: Page, want: { status?: string; phase?: string; stop?: number }) {
  await page.waitForFunction(({ status, phase, stop }) => {
    const bar = document.querySelector<HTMLElement>('[data-drive-bar]')?.dataset
    return bar !== undefined && (status === undefined || bar.driveStatus === status) && (phase === undefined || bar.drivePhase === phase)
      && (stop === undefined || bar.driveStop === String(stop))
  }, want, { timeout: LEG_WAIT_MS, polling: 'raf' })
}

/**
 * Bắt đầu ghi từng khung vẽ và từng lần số kiện còn trên xe đổi. Đọc thẳng từ renderer sau mỗi khung nên không có nhịp lấy mẫu nào để lỡ, máy
 * chậm vẽ 3 khung mỗi giây cũng đủ số.
 */
export async function recordDrive(page: Page) {
  await page.evaluate(async ([fiber, shadows]) => {
    const { _roots, addAfterEffect } = (await import(fiber!)) as Pick<typeof import('@react-three/fiber'), '_roots' | 'addAfterEffect'>
    const { shadowPassOf } = (await import(shadows!)) as ShadowModule
    const renderer = () => _roots.get(document.querySelector<HTMLCanvasElement>('canvas:not(.maplibregl-canvas)')!)!.store.getState().gl
    const cost = () => {
      const gl = renderer()
      const { calls, triangles, frame } = gl.info.render
      const shadow = shadowPassOf(gl)
      const reused = shadow && shadow.frame !== frame ? shadow : null
      const programs = gl.info.programs ?? []
      return {
        drawCalls: calls + (reused?.calls ?? 0), triangles: triangles + (reused?.triangles ?? 0), shadowPasses: shadow?.passes ?? 0,
        programs: programs.length, programsMade: Math.max(-1, ...programs.map((program) => (program as unknown as { id: number }).id)) + 1,
      }
    }
    const record: DriveRecord = { frames: [], cargoChanges: [], cost }
    ;(window as unknown as { __drive: DriveRecord }).__drive = record
    let drawn = renderer().info.render.frame
    addAfterEffect(() => {
      const bar = document.querySelector<HTMLElement>('[data-drive-bar]')?.dataset
      const { frame } = renderer().info.render
      if (!bar || frame === drawn) return
      drawn = frame
      record.frames.push({ ...cost(), status: bar.driveStatus!, phase: bar.drivePhase!, stop: Number(bar.driveStop) })
    })
    new MutationObserver((changes) => {
      if (changes.some(({ target }) => target.parentElement?.closest('[data-drive-panel-row]'))) record.cargoChanges.push(performance.now())
    }).observe(document.body, { characterData: true, childList: true, subtree: true })
  }, [R3F_DEPS, '/src/features/viewer3d/scene/ShadowOnDemand.tsx'] as const)
}

/** Chi phí của khung đang đứng trên màn. Gọi sau `recordDrive`. */
export const frameCost = (page: Page) => page.evaluate(() => (window as unknown as { __drive: DriveRecord }).__drive.cost())

/** Những gì đã ghi từ lúc `recordDrive`. */
export const readDrive = (page: Page) => page.evaluate(() => {
  const { frames, cargoChanges } = (window as unknown as { __drive: DriveRecord }).__drive
  return { frames, cargoChanges }
})
