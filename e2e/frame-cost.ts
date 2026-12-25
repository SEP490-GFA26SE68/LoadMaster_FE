import type { Page } from '@playwright/test'
import type { WebGLRenderer } from 'three'
import { R3F_DEPS } from './viewer-helpers'

/** Chi phí của một khung hình, tính như ô đo của Planner: kể cả lượt bóng gần nhất khi khung đó dùng lại bản đồ bóng cũ. */
export type FrameCost = {
  drawCalls: number
  triangles: number
  /** Shader đang dùng, và tổng số shader đã dựng từ lúc mở trang (số thứ tự của shader mới nhất) */
  programs: number
  programsMade: number
  shadowPasses: number
  /** Hình học và ảnh đang nằm trong bộ nhớ của card */
  geometries: number
  textures: number
}

/** Một khung vẽ; `drive` là điều thanh chạy giả định đang nói ở khung đó, `null` khi không có thanh. */
export type LoggedFrame = FrameCost & { drive: { status: string; phase: string; stop: number } | null }

type FrameLog = { frames: LoggedFrame[]; cost: () => FrameCost }
/** Phần của `scene/ShadowOnDemand.tsx` cần ở đây; E2E không dịch JSX nên không lấy kiểu thẳng từ tệp đó. */
type ShadowModule = { shadowPassOf: (gl: WebGLRenderer) => { passes: number; calls: number; triangles: number; frame: number } | undefined }

/**
 * Bắt đầu ghi từng khung vẽ của khung 3D. Đọc thẳng từ renderer sau mỗi khung nên không có nhịp lấy mẫu nào để lỡ, máy chậm vẽ 3 khung mỗi
 * giây cũng đủ số.
 */
export async function recordFrames(page: Page) {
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
        geometries: gl.info.memory.geometries, textures: gl.info.memory.textures,
      }
    }
    const log: FrameLog = { frames: [], cost }
    ;(window as unknown as { __frames: FrameLog }).__frames = log
    let drawn = renderer().info.render.frame
    addAfterEffect(() => {
      const { frame } = renderer().info.render
      if (frame === drawn) return
      drawn = frame
      const bar = document.querySelector<HTMLElement>('[data-drive-bar]')?.dataset
      log.frames.push({ ...cost(), drive: bar ? { status: bar.driveStatus!, phase: bar.drivePhase!, stop: Number(bar.driveStop) } : null })
    })
  }, [R3F_DEPS, '/src/features/viewer3d/scene/ShadowOnDemand.tsx'] as const)
}

/** Chi phí của khung đang đứng trên màn. Gọi sau `recordFrames`. */
export const frameCost = (page: Page) => page.evaluate(() => (window as unknown as { __frames: FrameLog }).__frames.cost())

/** Mọi khung đã vẽ kể từ lần gọi trước (hay từ `recordFrames`). */
export const takeFrames = (page: Page) => page.evaluate(() => (window as unknown as { __frames: FrameLog }).__frames.frames.splice(0))

export const most = (frames: readonly FrameCost[], key: keyof FrameCost) => Math.max(...frames.map((frame) => frame[key]))

/** Trần của cảnh 1.000 kiện lúc đứng yên, xoay, phát lại và dỡ hàng, theo bậc hình. */
export const SCENE_BUDGET = {
  high: { drawCalls: 45, triangles: 160_000, programs: 22 },
  balanced: { drawCalls: 35, triangles: 110_000, programs: 18 },
  low: { drawCalls: 24, triangles: 45_000, programs: 11 },
} as const
