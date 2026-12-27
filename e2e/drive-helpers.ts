import type { Page } from '@playwright/test'
import { recordFrames, takeFrames, type FrameCost } from './frame-cost'
import { SCENE_WAIT_MS } from './viewer-helpers'

/** Một khung vẽ lúc xe chạy, kèm trạng thái mà thanh chạy đang nói ở khung đó. */
export type DriveFrame = FrameCost & { status: string; phase: string; stop: number }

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

/** Bắt đầu ghi từng khung vẽ và từng lần số kiện còn trên xe đổi. */
export async function recordDrive(page: Page) {
  await recordFrames(page)
  await page.evaluate(() => {
    const changes: number[] = []
    Object.assign(window, { __cargoChanges: changes })
    new MutationObserver((records) => {
      if (records.some(({ target }) => target.parentElement?.closest('[data-drive-panel-row]'))) changes.push(performance.now())
    }).observe(document.body, { characterData: true, childList: true, subtree: true })
  })
}

/** Những khung có thanh chạy và những lần số kiện đổi, từ lúc `recordDrive`. */
export async function readDrive(page: Page) {
  const frames = (await takeFrames(page)).flatMap(({ drive, ...cost }): DriveFrame[] => (drive ? [{ ...cost, ...drive }] : []))
  return { frames, cargoChanges: await page.evaluate(() => (window as unknown as { __cargoChanges: number[] }).__cargoChanges) }
}
