import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TooltipProvider } from '@/components/ui/Tooltip'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { signedInAs } from '@/test/signed-in'
import { ViewerPage } from './ViewerPage'

/**
 * Mở Planner: thấy ngay trọn phương án và đứng yên, dù người xem có chọn giảm chuyển động hay không; bấm Phát thì lượt xếp chạy lại từ
 * bước 1. Khung chờ phủ lên khung 3D tới khung hình đầu tiên. Xe của Planner luôn là bản đủ (`vehicleDetail="full"`), không theo tier;
 * kiện bay vào ở mọi tier (`entryMotion="always"`).
 * Canvas thay bằng một thẻ ghi lại prop (jsdom không dựng WebGL); test tự báo khung hình đầu tiên qua `stage.drawFirstFrame`.
 */
const stage = vi.hoisted(() => ({ drawFirstFrame: undefined as (() => void) | undefined, webgl: true }))

vi.mock('./scene/SceneCanvas', () => ({
  SceneCanvas: ({ step, vehicleDetail, entryMotion, children }: {
    step: number; vehicleDetail?: string; entryMotion?: boolean | string; children?: ReactNode
  }) => (
    <>
      <output aria-label="scene" data-step={step} data-vehicle-detail={vehicleDetail ?? 'tier'} data-entry-motion={String(entryMotion ?? false)} />
      {children}
    </>
  ),
}))
vi.mock('./landing/frame-watch', () => ({
  FirstFrame: ({ onFrame }: { onFrame: () => void }) => { stage.drawFirstFrame = onFrame; return null },
}))
// Đọc camera của khung 3D mỗi khung hình: không có Canvas thật thì không chạy được
vi.mock('./operations/HudKeepOut', () => ({ HudKeepOut: () => null }))
vi.mock('./software-renderer', () => ({
  usesSoftwareRenderer: () => false, usesIntegratedGpu: () => false, canCreateWebGL: () => stage.webgl,
}))

/** Nhịp phát rút còn 50 ms để test khỏi chờ; nhịp thật có test riêng ở `useLoadPlanViewer.dom.test.tsx`. */
vi.mock('./operations/handling-schedule', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./operations/handling-schedule')>()),
  playbackDelayMs: () => 50,
}))

const TRIP = 'TRIP-2026-0914'
const LOAD = { timeout: 8000 }
const SKELETON = 'Đang dựng mô hình 3D'
const REDUCED = '(prefers-reduced-motion: reduce)'
let media: MatchMediaControl | undefined

afterEach(() => {
  media?.restore()
  media = undefined
  stage.drawFirstFrame = undefined
  stage.webgl = true
})

function renderPlanner() {
  signedInAs('dispatcher')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider>
          <TooltipProvider>
            <MemoryRouter initialEntries={[`/chuyen/${TRIP}/phuong-an`]}>
              <Routes>
                <Route path="/chuyen/:tripId/phuong-an" element={<ViewerPage />} />
              </Routes>
            </MemoryRouter>
          </TooltipProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

const PACKAGES = 132
const stepOf = (scene: HTMLElement) => Number(scene.getAttribute('data-step'))
/** Dài gấp nhiều lần nhịp phát 50 ms của test: phiên mà tự phát thì đã sang bước khác. */
const waitSomeBeats = () => act(() => new Promise<void>((resolve) => { setTimeout(resolve, 400) }))

test.each([false, true])('the Planner opens on the whole plan and stands still (reduced motion: %s)', async (reduced) => {
  media = installMatchMedia({ [REDUCED]: reduced })
  renderPlanner()
  const scene = await screen.findByRole('status', { name: 'scene' }, LOAD)
  expect(stepOf(scene)).toBe(PACKAGES)
  expect(scene).toHaveAttribute('data-vehicle-detail', 'full')
  // Kiện bay vào từ cửa sau ở mọi tier của Planner (chỉ giảm chuyển động mới tắt)
  expect(scene).toHaveAttribute('data-entry-motion', 'always')
  // Lúc dịch shader canvas chưa vẽ gì: khung chờ phủ lên tới khung hình đầu tiên
  expect(screen.getByRole('status', { name: SKELETON })).toBeInTheDocument()
  act(() => stage.drawFirstFrame?.())
  expect(screen.queryByRole('status', { name: SKELETON })).not.toBeInTheDocument()
  await waitSomeBeats()
  expect(stepOf(scene)).toBe(PACKAGES)
  expect(screen.getByRole('button', { name: 'Phát' })).toHaveAttribute('aria-pressed', 'false')
}, 20_000)

test('pressing Play runs the loading pass again from step 1', async () => {
  media = installMatchMedia({ [REDUCED]: false })
  renderPlanner()
  const scene = await screen.findByRole('status', { name: 'scene' }, LOAD)
  act(() => stage.drawFirstFrame?.())
  fireEvent.click(screen.getByRole('button', { name: 'Phát' }))
  expect(stepOf(scene)).toBe(1)
  expect(screen.getByRole('button', { name: 'Tạm dừng' })).toHaveAttribute('aria-pressed', 'true')
  await waitFor(() => expect(stepOf(scene)).toBeGreaterThan(1))
  expect(stepOf(scene)).toBeLessThan(PACKAGES)
}, 20_000)

test('without WebGL no frame will ever come, so the skeleton does not wait for one', async () => {
  stage.webgl = false
  media = installMatchMedia({ [REDUCED]: false })
  renderPlanner()
  await screen.findByRole('status', { name: 'scene' }, LOAD)
  await waitFor(() => expect(screen.queryByRole('status', { name: SKELETON })).not.toBeInTheDocument())
}, 20_000)
